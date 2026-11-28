import { amortize, frenchPayment, MAX_AMORTIZATION_MONTHS } from './amortization';

export const investmentScenarios = ['base', 'conservative', 'optimistic'] as const;
export type InvestmentScenarioId = (typeof investmentScenarios)[number];

export const investmentHorizons = [5, 10, 15, 20, 30] as const;
export type InvestmentHorizon = (typeof investmentHorizons)[number];
export const propertyExpenseLabels = [
  'Gastos comunes',
  'Contribuciones',
  'Seguros fuera del dividendo',
  'Mantenciones y reparaciones',
  'Administración inmobiliaria',
  'Corretaje',
  'Otros gastos recurrentes',
] as const;

export type InvestmentScenario = {
  rent: number;
  vacancy: number;
  maintenance: number;
  appreciation: number;
};
export type InvestmentInput = {
  price: number;
  value: number;
  purchaseCosts: number;
  setupCosts: number;
  existing: boolean;
  pastCapital?: number;
  balance: number;
  payment?: number;
  mortgageRate?: number;
  mortgageMonths?: number;
  mortgageInsurance: number;
  otherIncome: number;
  fixedExpenses: number;
  horizon: InvestmentHorizon;
  rentGrowth: number;
  expenseGrowth: number;
  scenario: InvestmentScenario;
  uf?: { value: number; annualGrowth: number };
};

function nonnegative(value: number) {
  return Number.isFinite(value) && value >= 0;
}

function growth(value: number) {
  return Number.isFinite(value) && value >= -100 && value <= 100;
}

function calculateDebt(input: InvestmentInput) {
  const { balance, payment, mortgageRate, mortgageMonths } = input;
  if (balance === 0) return { payment: 0, rows: [] };
  if (
    mortgageRate === undefined &&
    mortgageMonths === undefined &&
    input.existing &&
    payment &&
    nonnegative(payment)
  ) {
    return { payment, rows: null };
  }
  if (
    mortgageRate === undefined ||
    !nonnegative(mortgageRate) ||
    mortgageRate > 100 ||
    mortgageMonths === undefined ||
    !Number.isInteger(mortgageMonths) ||
    mortgageMonths < 1 ||
    mortgageMonths > MAX_AMORTIZATION_MONTHS
  )
    return null;
  const monthlyRate = mortgageRate / 1200;
  const modeled = frenchPayment(balance, monthlyRate, mortgageMonths);
  if (!modeled) return null;
  if (
    payment !== undefined &&
    (!nonnegative(payment) || Math.abs(payment - modeled) > modeled * 0.001)
  )
    return null;
  const installment = payment ?? modeled;
  const schedule = amortize(
    balance,
    monthlyRate,
    installment,
    mortgageMonths,
    payment === undefined ? 0 : modeled * 0.001 * mortgageMonths,
  );
  return schedule ? { payment: installment, rows: schedule.rows } : null;
}

export function simulatePropertyYield(input: InvestmentInput) {
  const {
    price,
    value,
    purchaseCosts,
    setupCosts,
    existing,
    pastCapital,
    balance,
    mortgageInsurance,
    otherIncome,
    fixedExpenses,
    horizon,
    rentGrowth,
    expenseGrowth,
    scenario,
    uf,
  } = input;
  const { rent, vacancy, maintenance, appreciation } = scenario;
  if (
    ![
      price,
      value,
      purchaseCosts,
      setupCosts,
      balance,
      mortgageInsurance,
      rent,
      vacancy,
      maintenance,
      fixedExpenses,
      otherIncome,
    ].every(nonnegative) ||
    price <= 0 ||
    value <= 0 ||
    (!existing && balance > price) ||
    vacancy > 100 ||
    (pastCapital !== undefined && !nonnegative(pastCapital)) ||
    !investmentHorizons.includes(horizon) ||
    ![appreciation, rentGrowth, expenseGrowth].every(growth) ||
    (uf &&
      (!Number.isFinite(uf.value) ||
        uf.value <= 0 ||
        !growth(uf.annualGrowth) ||
        uf.annualGrowth === -100))
  )
    return null;
  const debt = calculateDebt(input);
  if (!debt) return null;

  const initialInvestment = price + purchaseCosts + setupCosts;
  const cashInvested = existing ? (pastCapital ?? null) : initialInvestment - balance;
  const occupancy = 1 - vacancy / 100;
  let cumulative = 0;
  let cumulativeClp = 0;
  const projected = Array.from({ length: horizon }, (_, index) => {
    const year = index + 1;
    const gross = (rent + otherIncome) * 12 * (1 + rentGrowth / 100) ** index;
    const income = gross * occupancy;
    const expenses = (fixedExpenses + maintenance) * 12 * (1 + expenseGrowth / 100) ** index;
    const noi = income - expenses;
    const loanRows = debt.rows?.slice(index * 12, year * 12);
    const activeMonths = loanRows?.length ?? 12;
    const debtPayment = loanRows?.reduce((sum, row) => sum + row.payment, 0) ?? debt.payment * 12;
    const debtInsurance = mortgageInsurance * activeMonths;
    const amortized = loanRows?.reduce((sum, row) => sum + row.principal, 0) ?? null;
    const cash = noi - debtPayment - debtInsurance;
    const outstanding = debt.rows === null ? null : (debt.rows[year * 12 - 1]?.balance ?? 0);
    const propertyValue = value * (1 + appreciation / 100) ** year;
    const estimatedUf = uf ? uf.value * (1 + uf.annualGrowth / 100) ** year : null;
    cumulative += cash;
    if (estimatedUf !== null) cumulativeClp += cash * estimatedUf;
    return {
      year,
      gross,
      income,
      expenses,
      noi,
      debtPayment,
      debtInsurance,
      amortized,
      cash,
      cumulative,
      outstanding,
      propertyValue,
      equity: outstanding === null ? null : propertyValue - outstanding,
      clp:
        estimatedUf === null
          ? null
          : {
              uf: estimatedUf,
              cash: cash * estimatedUf,
              cumulative: cumulativeClp,
              income: income * estimatedUf,
              expenses: expenses * estimatedUf,
              propertyValue: propertyValue * estimatedUf,
              outstanding: outstanding === null ? null : outstanding * estimatedUf,
              equity: outstanding === null ? null : (propertyValue - outstanding) * estimatedUf,
            },
    };
  });
  const first = projected[0]!;
  if (
    !Number.isFinite(initialInvestment) ||
    projected.some(
      (row) =>
        !Number.isFinite(row.cumulative) ||
        !Number.isFinite(row.propertyValue) ||
        (row.clp &&
          (!Number.isFinite(row.clp.cumulative) || !Number.isFinite(row.clp.propertyValue))),
    )
  )
    return null;

  return {
    initialInvestment,
    cashInvested,
    value,
    originalPrice: price,
    balance,
    payment: debt.payment,
    first,
    projected,
    manualDebt: debt.rows === null,
    grossYield: (first.gross / value) * 100,
    netYield: (first.noi / value) * 100,
    cashOnCash: cashInvested && cashInvested > 0 ? (first.cash / cashInvested) * 100 : null,
    breakEvenRent:
      occupancy === 0
        ? null
        : Math.max(
            0,
            (first.expenses + first.debtPayment + first.debtInsurance) / (12 * occupancy) -
              otherIncome,
          ),
    equity: value - balance,
    ltv: (balance / value) * 100,
    payback: cashInvested && cashInvested > 0 && first.cash > 0 ? cashInvested / first.cash : null,
  };
}

export type PropertyYieldResult = NonNullable<ReturnType<typeof simulatePropertyYield>>;
