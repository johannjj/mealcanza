import { amortize } from '@/utils/amortization';
import { simulatePrepayment } from '@/utils/prepaymentCalculations';
import { ufToClp } from '@/utils/uf';

const example = { balance: 2000, rate: 4.8, months: 120, abono: 400, fee: 6, costs: 0 };

describe('prepago hipotecario', () => {
  it('coincide con el ejemplo de referencia en UF', () => {
    const result = simulatePrepayment(example)!;
    const [base, lower, shorter] = result.scenarios;
    if (!shorter) throw new Error('Falta el escenario de plazo');
    expect(result.upfront).toBe(406);
    expect(base.monthlyPayment).toBeCloseTo(21.0181, 4);
    expect(base.totalInterest).toBeCloseTo(522.175, 4);
    expect(lower.monthlyPayment).toBeCloseTo(16.8145, 4);
    expect(lower.netSavings).toBeCloseTo(98.435, 4);
    expect(shorter.netSavings).toBeCloseTo(204.3189, 4);
    expect(shorter.monthsSaved).toBe(29);
    expect(shorter.rows.at(-1)?.payment).toBeCloseTo(20.2248, 4);
    expect(shorter.rows.at(-1)?.balance).toBe(0);
    expect(ufToClp(result.upfront, 40_000)).toBe(16_240_000);
  });

  it('cuadra el caso auditado de 2.700 UF con abono de 30 millones de pesos', () => {
    const result = simulatePrepayment({
      balance: 2700,
      rate: 3.99,
      months: 300,
      abono: 30_000_000 / 40_600,
      fee: 0,
      costs: 0,
    })!;
    const expected = [
      {
        length: 300,
        payment: 14.236690746821385,
        interest: 1571.007224046415,
        last: 14.236690746821385,
        savings: 0,
      },
      {
        length: 300,
        payment: 10.340497329519419,
        interest: 1141.065455013461,
        last: 10.340497329519419,
        savings: 429.941769032954,
      },
      {
        length: 185,
        payment: 14.236690746821385,
        interest: 665.8926923568492,
        last: 7.4253387840790195,
        savings: 905.1145316895658,
      },
    ];
    result.scenarios.forEach((scenario, index) => {
      const target = expected[index]!;
      expect(scenario.rows).toHaveLength(target.length);
      expect(scenario.monthlyPayment).toBeCloseTo(target.payment, 8);
      expect(scenario.totalInterest).toBeCloseTo(target.interest, 8);
      expect(scenario.netSavings).toBeCloseTo(target.savings, 8);
      expect(scenario.rows.at(-1)?.payment).toBeCloseTo(target.last, 8);
      expect(scenario.rows.at(-1)?.balance).toBe(0);
      expect(scenario.rows.reduce((total, row) => total + row.principal, 0)).toBeCloseTo(
        scenario.balance,
        8,
      );
      expect(scenario.rows.reduce((total, row) => total + row.payment, 0)).toBeCloseTo(
        scenario.balance + scenario.totalInterest,
        8,
      );
    });
    expect(ufToClp(result.upfront, 40_600)).toBeCloseTo(30_000_000, 6);
  });

  it('amortiza a tasa cero con una última cuota parcial', () => {
    const result = simulatePrepayment({
      balance: 1200,
      rate: 0,
      months: 12,
      abono: 250,
      fee: 0,
      costs: 0,
    })!;
    const shorter = result.scenarios[2];
    if (!shorter) throw new Error('Falta el escenario de plazo');
    expect(shorter.totalInterest).toBe(0);
    expect(shorter.rows).toHaveLength(10);
    expect(shorter.rows.at(-1)).toEqual({
      month: 10,
      payment: 50,
      principal: 50,
      interest: 0,
      balance: 0,
    });
  });

  it('no imputa costos con abono cero', () => {
    const result = simulatePrepayment({ ...example, abono: 0 })!;
    expect(result.upfront).toBe(0);
    expect(result.scenarios.map((scenario) => scenario.netSavings)).toEqual([0, 0, 0]);
  });

  it('liquida el crédito y conserva un ahorro negativo por costos altos', () => {
    const result = simulatePrepayment({ ...example, abono: 2000, fee: 600, costs: 10 })!;
    expect(result.scenarios).toHaveLength(2);
    expect(result.scenarios[1]).toMatchObject({
      id: 'payoff',
      rows: [],
      totalInterest: 0,
      balance: 0,
      monthsSaved: 120,
    });
    expect(result.scenarios[1].netSavings).toBeCloseTo(-87.825, 3);
  });

  it.each([
    { balance: -1 },
    { abono: -1 },
    { abono: 2001 },
    { months: 0 },
    { months: 2.5 },
    { months: 601 },
    { fee: -1 },
    { costs: -1 },
    { rate: -1 },
    { rate: Infinity },
    { balance: NaN },
  ])('rechaza entradas inválidas %o', (invalid) =>
    expect(simulatePrepayment({ ...example, ...invalid })).toBeNull(),
  );

  it('rechaza una cuota que no amortiza o no liquida en el plazo', () => {
    expect(amortize(1000, 0.01, 10, 12)).toBeNull();
    expect(amortize(1000, 0, 50, 12)).toBeNull();
  });
});
