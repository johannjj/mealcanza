import { parseInvestment, purchaseExample } from '@/features/property-yield/investmentForm';
import {
  propertyExpenseLabels,
  simulatePropertyYield,
  type InvestmentInput,
} from '@/utils/propertyYield';

const quote = 40_600;
const cashPurchase: InvestmentInput = {
  price: 100_000_000,
  value: 100_000_000,
  purchaseCosts: 0,
  setupCosts: 0,
  existing: false,
  balance: 0,
  mortgageInsurance: 0,
  otherIncome: 0,
  fixedExpenses: 50_000,
  horizon: 10,
  rentGrowth: 0,
  expenseGrowth: 0,
  scenario: { rent: 500_000, vacancy: 5, maintenance: 0, appreciation: 0 },
};

describe('rentabilidad inmobiliaria', () => {
  it('cuadra con la anualidad y el saldo cerrado del caso A', () => {
    const result = simulatePropertyYield({
      ...cashPurchase,
      price: 3000,
      value: 3000,
      balance: 2400,
      purchaseCosts: 1_500_000 / quote,
      fixedExpenses: 30_000 / quote,
      mortgageRate: 3.99,
      mortgageMonths: 300,
      scenario: { ...cashPurchase.scenario, rent: 500_000 / quote },
      uf: { value: quote, annualGrowth: 0 },
    })!;
    expect(result.initialInvestment * quote).toBeCloseTo(123_300_000, 4);
    expect(result.cashInvested! * quote).toBeCloseTo(25_860_000, 4);
    expect(result.payment * quote).toBeCloseTo(513786.35050751, 5);
    expect(result.first.noi * quote).toBeCloseTo(5_340_000, 4);
    expect(result.first.cash * quote).toBeCloseTo(-825436.206090115, 4);
    expect(result.grossYield).toBeCloseTo(4.926108374384237, 8);
    expect(result.netYield).toBeCloseTo(4.384236453201971, 8);
    expect(result.cashOnCash).toBeCloseTo(-3.191942018909957, 8);
    expect(result.breakEvenRent! * quote).toBeCloseTo(572406.6847447469, 5);
    expect(result.first.amortized! * quote).toBeCloseTo(2319696.5608235425, 4);
    expect(result.equity).toBe(600);
    expect(result.ltv).toBe(80);
    expect(result.payback).toBeNull();
  });

  it('muestra el flujo y patrimonio actual del caso B sin inferir amortización', () => {
    const result = simulatePropertyYield({
      ...cashPurchase,
      existing: true,
      price: 2960,
      value: 3200,
      balance: 2700,
      payment: 510_000 / quote,
      fixedExpenses: 0,
      scenario: { ...cashPurchase.scenario, rent: 450_000 / quote, maintenance: 25_000 / quote },
    })!;
    expect(result.first.noi * quote).toBeCloseTo(4_830_000, 4);
    expect((result.first.cash / 12) * quote).toBeCloseTo(-107_500, 6);
    expect(result.equity).toBe(500);
    expect(result.first.amortized).toBeNull();
    expect(result.projected[0]?.equity).toBeNull();
    expect(result.cashOnCash).toBeNull();
    expect(result.payback).toBeNull();
  });

  it('cuadra el caso C al contado', () => {
    const result = simulatePropertyYield(cashPurchase)!;
    expect(result.first.income).toBe(5_700_000);
    expect(result.first.noi).toBe(5_100_000);
    expect(result.first.cash / 12).toBe(425_000);
    expect(result.grossYield).toBe(6);
    expect(result.netYield).toBeCloseTo(5.1);
    expect(result.cashOnCash).toBeCloseTo(5.1);
    expect(result.breakEvenRent).toBeCloseTo(52631.57894736842, 6);
    expect(result.payback).toBeCloseTo(19.607843137254903, 8);
  });

  it('deja de sumar cuotas y seguros después de un crédito a tasa cero', () => {
    const result = simulatePropertyYield({
      ...cashPurchase,
      balance: 1_300_000,
      mortgageRate: 0,
      mortgageMonths: 13,
      mortgageInsurance: 10_000,
    })!;
    expect(result.first.amortized).toBe(1_200_000);
    expect(result.projected[1]).toMatchObject({
      debtPayment: 100000,
      debtInsurance: 10000,
      outstanding: 0,
      amortized: 100000,
    });
    expect(result.projected[2]).toMatchObject({
      debtPayment: 0,
      debtInsurance: 0,
      outstanding: 0,
      amortized: 0,
    });
  });

  it('permite vacancia total, arriendo cero, pérdida de valor y flujo negativo', () => {
    const scenario = { rent: 0, vacancy: 100, maintenance: 10, appreciation: -10 };
    const result = simulatePropertyYield({ ...cashPurchase, existing: true, scenario })!;
    expect(result.first.noi).toBe(-600120);
    expect(result.breakEvenRent).toBeNull();
    expect(result.payback).toBeNull();
    expect(result.projected[1]?.propertyValue).toBeCloseTo(81_000_000);
    expect(result.first.outstanding).toBe(0);
  });

  it('acumula cada flujo en CLP con su propia UF proyectada', () => {
    const result = simulatePropertyYield({
      ...cashPurchase,
      price: 100,
      value: 100,
      fixedExpenses: 0,
      scenario: { rent: 1, vacancy: 0, maintenance: 0, appreciation: 0 },
      uf: { value: quote, annualGrowth: 10 },
    })!;
    expect(result.projected[1]?.cumulative).toBe(24);
    expect(result.projected[1]?.clp?.cumulative).toBeCloseTo(
      12 * quote * 1.1 + 12 * quote * 1.21,
      6,
    );
  });

  it.each([
    { price: 0 },
    { fixedExpenses: -1 },
    { balance: Infinity },
    { mortgageMonths: 0, balance: 5000 },
    { rentGrowth: 101 },
  ])('rechaza valores inválidos: %o', (patch) =>
    expect(simulatePropertyYield({ ...cashPurchase, ...patch })).toBeNull(),
  );

  it('calcula sin UF de servicio y excluye arriendo garantía, gastos del arrendatario y seguro repetido', () => {
    const fields = {
      ...purchaseExample,
      price: '3000',
      rent: '10',
      quote: '',
      purchaseCosts: '0',
      mortgageInsurance: '1',
      setupCosts: '0',
    };
    const expenses = propertyExpenseLabels.map((_, i) => ({
      amount: i === 0 ? '99' : i === 2 ? '1' : '0',
      owner: i !== 0,
      includedInMortgage: i === 2,
    }));
    const parsed = parseInvestment({
      fields,
      expenses,
      horizon: 5,
      mode: 'purchase',
      currency: 'UF',
      cashInPesos: false,
      downPayment: 'percent',
      vacancyInMonths: false,
      overrides: {},
      providerQuote: null,
    });
    expect(parsed.runs?.[0]?.result.first).toMatchObject({
      gross: 120,
      expenses: 0,
      debtInsurance: 12,
      clp: null,
    });
    expect(parsed.quote).toBeUndefined();
  });
});
