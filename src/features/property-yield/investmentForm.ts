import {
  investmentScenarios,
  simulatePropertyYield,
  type InvestmentHorizon,
  type InvestmentInput,
  type InvestmentScenario,
  type InvestmentScenarioId,
} from '@/utils/propertyYield';
import type { InvestmentQuote, InvestmentRun } from './PropertyYieldResults';

export type Currency = 'UF' | 'CLP';
export type InvestmentMode = 'purchase' | 'existing' | 'cash';
export type DownPayment = 'percent' | 'amount' | 'financed';
export type Expense = { amount: string; owner: boolean; includedInMortgage?: boolean };
export type ScenarioOverrides = Partial<
  Record<InvestmentScenarioId, Partial<Record<keyof InvestmentScenario, string>>>
>;

export const purchaseExample = {
  price: '3000',
  value: '',
  purchaseCosts: '1500000',
  setupCosts: '0',
  pastCapital: '',
  down: '20',
  balance: '',
  payment: '',
  rate: '3,99',
  years: '25',
  months: '0',
  mortgageInsurance: '0',
  rent: '500000',
  vacancy: '5',
  otherIncome: '0',
  rentGrowth: '0',
  expenseGrowth: '0',
  appreciation: '0',
  ufGrowth: '0',
  quote: '40600',
  quoteDate: '',
};
export type Fields = typeof purchaseExample;

export function parseDecimal(raw: string, optional = false, signed = false) {
  const value = raw.trim();
  if (!value && optional) return 0;
  const pattern = signed ? /^-?\d+(?:[,.]\d+)?$/ : /^\d+(?:[,.]\d+)?$/;
  return pattern.test(value) ? Number(value.replace(',', '.')) : NaN;
}

export function parseMoney(raw: string, currency: Currency, optional = false) {
  if (currency === 'UF') return parseDecimal(raw, optional);
  const value = raw.trim();
  if (!value && optional) return 0;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(value)) return NaN;
  const amount = Number(value.replace(/\./g, ''));
  return Number.isSafeInteger(amount) ? amount : NaN;
}

function parseMonths(years: string, months: string) {
  const y = parseDecimal(years, true);
  const m = parseDecimal(months, true);
  return Number.isInteger(y) && Number.isInteger(m) && m <= 11 ? 12 * y + m : NaN;
}

type FormData = {
  fields: Fields;
  mode: InvestmentMode;
  currency: Currency;
  cashInPesos: boolean;
  downPayment: DownPayment;
  vacancyInMonths: boolean;
  horizon: InvestmentHorizon;
  expenses: Expense[];
  overrides: ScenarioOverrides;
  providerQuote: InvestmentQuote | null;
};

export function parseInvestment(data: FormData) {
  const {
    fields: f,
    mode,
    currency,
    cashInPesos,
    downPayment,
    vacancyInMonths,
    horizon,
    expenses,
    overrides,
    providerQuote,
  } = data;
  const quoteValue = currency === 'UF' && f.quote.trim() ? parseDecimal(f.quote) : undefined;
  const date = f.quoteDate.trim();
  const parsedDate = new Date(date + 'T12:00:00Z');
  if (
    (currency === 'UF' && cashInPesos && quoteValue === undefined) ||
    (quoteValue !== undefined &&
      (!Number.isFinite(quoteValue) ||
        quoteValue <= 0 ||
        (date &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !Number.isFinite(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== date))))
  ) {
    return {
      error: 'Ingresa una UF positiva sin puntos de miles y, si indicas su fecha, usa AAAA-MM-DD.',
    } as const;
  }
  const quote =
    quoteValue === undefined
      ? undefined
      : providerQuote?.value === quoteValue && providerQuote.date === date
        ? providerQuote
        : {
            value: quoteValue,
            date: date || 'fecha no indicada',
            source: 'valor ingresado',
          };
  const mixed = currency === 'UF' && cashInPesos;
  const parseCash = (raw: string, optional = false) =>
    mixed ? parseMoney(raw, 'CLP', optional) / quoteValue! : parseMoney(raw, currency, optional);
  const price = parseMoney(f.price, currency);
  const existing = mode === 'existing';
  const value = existing && f.value.trim() ? parseMoney(f.value, currency) : price;
  const down = downPayment === 'percent' ? parseDecimal(f.down) : parseMoney(f.down, currency);
  const balance =
    mode === 'cash'
      ? 0
      : existing
        ? parseMoney(f.balance, currency, true)
        : downPayment === 'percent'
          ? (price * (100 - down)) / 100
          : downPayment === 'amount'
            ? price - down
            : down;
  const ownerExpenses = expenses.map(({ amount, owner, includedInMortgage }) =>
    owner && !(includedInMortgage && balance > 0) ? parseCash(amount, true) : 0,
  );
  const maintenance = ownerExpenses[3] ?? 0;
  const debtInfo = balance > 0 && (!existing || f.rate.trim() || f.years.trim() || f.months.trim());
  const terms: Omit<InvestmentInput, 'scenario'> = {
    price,
    value,
    balance,
    existing,
    horizon,
    purchaseCosts: parseCash(f.purchaseCosts, true),
    setupCosts: parseCash(f.setupCosts, true),
    pastCapital: existing && f.pastCapital.trim() ? parseMoney(f.pastCapital, currency) : undefined,
    mortgageRate: debtInfo ? parseDecimal(f.rate) : undefined,
    mortgageMonths: debtInfo ? parseMonths(f.years, f.months) : undefined,
    payment: balance > 0 && f.payment.trim() ? parseCash(f.payment) : undefined,
    mortgageInsurance: balance > 0 ? parseCash(f.mortgageInsurance, true) : 0,
    otherIncome: parseCash(f.otherIncome, true),
    fixedExpenses: ownerExpenses.reduce((sum, amount, i) => (i === 3 ? sum : sum + amount), 0),
    rentGrowth: parseDecimal(f.rentGrowth, true, true),
    expenseGrowth: parseDecimal(f.expenseGrowth, true, true),
    uf: quote
      ? { value: quote.value, annualGrowth: parseDecimal(f.ufGrowth, true, true) }
      : undefined,
  };

  const base: InvestmentScenario = {
    rent: parseCash(f.rent),
    vacancy: parseDecimal(f.vacancy) * (vacancyInMonths ? 100 / 12 : 1),
    maintenance,
    appreciation: parseDecimal(f.appreciation, true, true),
  };
  const assumptions: Record<InvestmentScenarioId, InvestmentScenario> = {
    base,
    conservative: {
      rent: base.rent * 0.95,
      vacancy: Math.min(100, base.vacancy + 5),
      maintenance: base.maintenance * 1.2,
      appreciation: Math.max(-100, base.appreciation - 2),
    },
    optimistic: {
      rent: base.rent * 1.05,
      vacancy: Math.max(0, base.vacancy - 3),
      maintenance: base.maintenance * 0.8,
      appreciation: Math.min(100, base.appreciation + 2),
    },
  };
  const runs: InvestmentRun[] = [];
  for (const id of investmentScenarios) {
    const changes = overrides[id];
    const current = assumptions[id];
    const scenario = {
      rent:
        changes?.rent === undefined || changes.rent === '' ? current.rent : parseCash(changes.rent),
      maintenance:
        changes?.maintenance === undefined || changes.maintenance === ''
          ? current.maintenance
          : parseCash(changes.maintenance),
      vacancy:
        changes?.vacancy === undefined || changes.vacancy === ''
          ? current.vacancy
          : parseDecimal(changes.vacancy),
      appreciation:
        changes?.appreciation === undefined || changes.appreciation === ''
          ? current.appreciation
          : parseDecimal(changes.appreciation, false, true),
    };
    const result = simulatePropertyYield({ ...terms, scenario });
    if (!result) {
      return {
        error:
          'Revisa el valor, los montos, la vacancia de 0 a 100% y las tasas de variación. Para una deuda, ingresa tasa y plazo compatibles con el dividendo o deja la cuota vacía para estimarla.',
      } as const;
    }
    runs.push({ id, scenario, result });
  }
  return {
    runs,
    quote,
    key: JSON.stringify([terms, runs.map(({ scenario }) => scenario), quote, currency]),
  };
}
