import { amortize, frenchPayment, MAX_AMORTIZATION_MONTHS } from './amortization';

export const refinanceExpenseLabels = [
  'Tasación',
  'Notaría',
  'Conservador de Bienes Raíces',
  'Estudio de títulos',
  'Comisión de prepago',
  'Otros gastos operacionales',
] as const;

export type LoanTerms = { rate: number; months: number; insurance: number };
export type RefinanceExpense = { amount: number; financed: boolean };
export type RefinanceOffer = LoanTerms & {
  id: number;
  extra: number;
  expenses: RefinanceExpense[];
};
type ComparisonInput = {
  balance: number;
  current: LoanTerms & { payment?: number };
  offers: RefinanceOffer[];
};

function calculateLoan(principal: number, terms: LoanTerms, statedPayment?: number) {
  if (
    !Number.isFinite(terms.insurance) ||
    terms.insurance < 0 ||
    !Number.isInteger(terms.months) ||
    terms.months < 1 ||
    terms.months > MAX_AMORTIZATION_MONTHS ||
    !Number.isFinite(terms.rate) ||
    terms.rate < 0 ||
    terms.rate > 100
  )
    return null;
  const rate = terms.rate / 1200;
  const modeledPayment = frenchPayment(principal, rate, terms.months);
  if (modeledPayment === null) return null;
  if (
    statedPayment !== undefined &&
    (!Number.isFinite(statedPayment) ||
      !(statedPayment > rate * principal) ||
      Math.abs(statedPayment - modeledPayment) > modeledPayment * 0.001)
  )
    return null;
  const schedule = amortize(
    principal,
    rate,
    statedPayment ?? modeledPayment,
    terms.months,
    statedPayment === undefined ? undefined : modeledPayment * 0.001 * terms.months,
  );
  if (!schedule) return null;
  const insuranceTotal = terms.insurance * schedule.rows.length;
  const totalPaid = principal + schedule.totalInterest + insuranceTotal;
  if (!Number.isFinite(totalPaid)) return null;
  return {
    ...schedule,
    principal,
    payment: statedPayment ?? modeledPayment,
    insurance: terms.insurance,
    insuranceTotal,
    totalPaid,
  };
}

export function compareRefinancing({ balance, current, offers }: ComparisonInput) {
  if (
    !Number.isFinite(balance) ||
    balance <= 0 ||
    offers.length < 1 ||
    offers.length > 3 ||
    new Set(offers.map(({ id }) => id)).size !== offers.length
  )
    return null;
  const base = calculateLoan(balance, current, current.payment);
  if (!base) return null;

  const results = [];
  for (const offer of offers) {
    if (
      !Number.isFinite(offer.extra) ||
      offer.extra < 0 ||
      offer.expenses.length !== refinanceExpenseLabels.length ||
      offer.expenses.some(({ amount }) => !Number.isFinite(amount) || amount < 0)
    )
      return null;

    let upfront = 0;
    let financed = 0;
    for (const expense of offer.expenses) {
      if (expense.financed) financed += expense.amount;
      else upfront += expense.amount;
    }
    const loan = calculateLoan(balance + financed + offer.extra, offer);
    if (!loan) return null;

    const cost = loan.totalPaid + upfront - offer.extra;
    if (!Number.isFinite(cost)) return null;
    const netSavings = base.totalPaid - cost;
    const tolerance = Math.max(base.totalPaid, cost) * Number.EPSILON * 100;
    let cumulative = -upfront - financed;
    let recovery: number | null = cumulative < -tolerance ? null : 0;
    const addedPrincipalShare = (financed + offer.extra) / loan.principal;
    const horizon = Math.max(base.rows.length, loan.rows.length);

    for (let index = 0; index < horizon; index++) {
      const before = base.rows[index];
      const after = loan.rows[index];
      cumulative +=
        (before ? before.payment + base.insurance : 0) -
        (after ? after.payment + loan.insurance - after.principal * addedPrincipalShare : 0);
      if (cumulative < -tolerance) recovery = null;
      else if (recovery === null) recovery = index + 1;
    }
    results.push({
      id: offer.id,
      loan,
      extra: offer.extra,
      cost,
      netSavings,
      upfront,
      financed,
      expenses: offer.expenses,
      installmentDifference: base.payment - loan.payment,
      monthlyDifference: base.payment + base.insurance - loan.payment - loan.insurance,
      termDifference: loan.rows.length - base.rows.length,
      recovery: netSavings < -tolerance ? null : recovery,
    });
  }
  return { base, offers: results };
}

export type RefinanceComparison = NonNullable<ReturnType<typeof compareRefinancing>>;
