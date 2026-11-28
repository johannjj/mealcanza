export const MAX_AMORTIZATION_MONTHS = 600;

export function frenchPayment(
  principal: number,
  monthlyRate: number,
  months: number,
): number | null {
  const divisor =
    monthlyRate === 0 ? months : -Math.expm1(-months * Math.log1p(monthlyRate)) / monthlyRate;
  const payment = principal / divisor;
  return Number.isFinite(payment) && payment > 0 ? payment : null;
}

export type AmortizationRow = {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
};

export function amortize(
  principal: number,
  monthlyRate: number,
  payment: number,
  limit: number,
  finalPaymentTolerance = 0,
) {
  if (
    ![principal, monthlyRate, payment].every(Number.isFinite) ||
    principal < 0 ||
    monthlyRate < 0 ||
    payment < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_AMORTIZATION_MONTHS
  )
    return null;

  const rows: AmortizationRow[] = [];
  let balance = principal;
  let totalInterest = 0;
  const tolerance = principal * Number.EPSILON * (limit + 1) * 8;

  for (let month = 1; balance > 0 && month <= limit; month++) {
    const interest = balance * monthlyRate;
    if (!Number.isFinite(interest) || payment <= interest) return null;
    const due = balance + interest;
    const adjustment = month === limit ? Math.max(tolerance, finalPaymentTolerance) : tolerance;
    const paid = due - payment <= adjustment ? due : payment;
    const capital = Math.min(balance, paid - interest);
    balance -= capital;
    if (paid === due) balance = 0;
    totalInterest += interest;
    rows.push({ month, payment: paid, interest, principal: capital, balance });
  }

  return balance === 0 && Number.isFinite(totalInterest) ? { rows, totalInterest } : null;
}
