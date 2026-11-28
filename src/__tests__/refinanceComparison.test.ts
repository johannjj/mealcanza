import {
  compareRefinancing,
  refinanceExpenseLabels,
  type RefinanceOffer,
} from '@/utils/refinanceComparison';

const current = { rate: 5.07, months: 320, insurance: 0 };
const fees = refinanceExpenseLabels.map((_, i) => ({
  amount: i === 0 ? 1_500_000 / 40_600 : 0,
  financed: false,
}));
const offer = (patch: Partial<RefinanceOffer> = {}): RefinanceOffer => ({
  id: 1,
  rate: 3.99,
  months: 320,
  extra: 0,
  insurance: 0,
  expenses: fees,
  ...patch,
});

describe('comparación de refinanciamiento', () => {
  it.each([
    [320, 13.7204000153, 1690.5280048974, 501.9034447932, 22],
    [300, 14.2366907468, 1571.0072240464, 621.4242256442, 32],
    [360, 12.8746519965, 1934.8747187463, 257.5567309443, 15],
  ])(
    'cuadra el caso de 2.700 UF con plazo nuevo de %i meses',
    (months, payment, interest, savings, recovery) => {
      const result = compareRefinancing({ balance: 2700, current, offers: [offer({ months })] })!;
      const resultOffer = result.offers[0]!;
      expect(result.base.payment).toBeCloseTo(15.4043039453, 8);
      expect(result.base.totalInterest).toBeCloseTo(2229.3772624985, 8);
      expect(resultOffer.loan.payment).toBeCloseTo(payment, 8);
      expect(resultOffer.loan.totalInterest).toBeCloseTo(interest, 8);
      expect(resultOffer.netSavings).toBeCloseTo(savings, 8);
      expect(resultOffer.recovery).toBe(recovery);
      expect(resultOffer.loan.rows.at(-1)?.balance).toBe(0);
    },
  );

  it('cuadra capital, seguros y gastos al contado y financiados sin duplicar', () => {
    const expenses = fees.map((fee, i) => ({
      ...fee,
      amount: i === 0 ? 30 : i === 1 ? 60 : 0,
      financed: i === 1,
    }));
    const result = compareRefinancing({
      balance: 1200,
      current: { rate: 0, months: 12, insurance: 10 },
      offers: [offer({ rate: 0, months: 12, extra: 120, insurance: 4, expenses })],
    })!;
    const item = result.offers[0]!;
    expect(result.base.totalPaid).toBe(1320);
    expect(item.loan.principal).toBe(1380);
    expect(item.loan.payment).toBe(115);
    expect(item.loan.totalPaid).toBe(1428);
    expect(item.upfront).toBe(30);
    expect(item.financed).toBe(60);
    expect(item.cost).toBe(1338);
    expect(item.netSavings).toBe(-18);
    expect(item.recovery).toBeNull();
  });

  it('distingue cuota menor de mayor costo final y recuperación transitoria', () => {
    const result = compareRefinancing({ balance: 2700, current, offers: [offer({ months: 600 })] })!
      .offers[0]!;
    expect(result.monthlyDifference).toBeGreaterThan(0);
    expect(result.netSavings).toBeLessThan(0);
    expect(result.recovery).toBeNull();
  });

  it('distingue tasas iguales, tasas mayores y gastos superiores al ahorro', () => {
    const free = fees.map((fee) => ({ ...fee, amount: 0 }));
    const result = compareRefinancing({
      balance: 2700,
      current,
      offers: [
        offer({ rate: current.rate, expenses: free }),
        offer({ id: 2, rate: 6, expenses: free }),
        offer({ id: 3, expenses: fees.map((fee) => ({ ...fee, amount: fee.amount * 40 })) }),
      ],
    })!;
    expect(result.offers[0]?.netSavings).toBe(0);
    expect(result.offers[0]?.recovery).toBe(0);
    for (const item of result.offers.slice(1)) {
      expect(item.netSavings).toBeLessThan(0);
      expect(item.recovery).toBeNull();
    }
  });

  it('admite un dividendo redondeado y ajusta la cuota final', () => {
    const result = compareRefinancing({
      balance: 2700,
      current: { ...current, payment: 15.404 },
      offers: [offer()],
    })!;
    expect(result.base.rows).toHaveLength(320);
    expect(result.base.rows.at(-1)?.payment).toBeGreaterThan(result.base.payment);
    expect(result.base.rows.at(-1)?.balance).toBe(0);
    expect(result.base.rows.reduce((sum, row) => sum + row.payment, 0)).toBeCloseTo(
      result.base.totalPaid,
      7,
    );
  });

  it('rechaza ofertas vacías, duplicadas y valores incoherentes', () => {
    expect(compareRefinancing({ balance: 2700, current, offers: [] })).toBeNull();
    expect(compareRefinancing({ balance: 2700, current, offers: [offer(), offer()] })).toBeNull();
    expect(
      compareRefinancing({ balance: 2700, current: { ...current, payment: 2 }, offers: [offer()] }),
    ).toBeNull();
    for (const patch of [
      { months: 0 },
      { extra: -1 },
      { rate: NaN },
      { insurance: -1 },
      { expenses: [] },
    ]) {
      expect(compareRefinancing({ balance: 2700, current, offers: [offer(patch)] })).toBeNull();
    }
  });
});
