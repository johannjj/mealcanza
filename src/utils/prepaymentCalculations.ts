import { amortize, frenchPayment, MAX_AMORTIZATION_MONTHS } from './amortization';

export type PrepaymentInput = {
  balance: number;
  rate: number;
  months: number;
  abono: number;
  fee: number;
  costs: number;
};

export type PrepaymentScenarioId = 'base' | 'lower_payment' | 'shorter_term' | 'payoff';

export function simulatePrepayment({ balance, rate, months, abono, fee, costs }: PrepaymentInput) {
  if (
    ![balance, rate, abono, fee, costs].every(Number.isFinite) ||
    balance <= 0 ||
    rate < 0 ||
    abono < 0 ||
    abono > balance ||
    fee < 0 ||
    costs < 0 ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > MAX_AMORTIZATION_MONTHS ||
    !Number.isFinite(abono + fee + costs)
  )
    return null;

  const monthlyRate = rate / 1200;
  const calculatedPayment = frenchPayment(balance, monthlyRate, months);
  if (calculatedPayment === null) return null;
  const payment = calculatedPayment;
  const base = amortize(balance, monthlyRate, payment, months);
  if (!base) return null;
  const remaining = balance - abono;

  const baseInterest = base.totalInterest;
  function scenario(
    id: PrepaymentScenarioId,
    monthlyPayment: number,
    schedule: NonNullable<typeof base>,
  ) {
    const hasPrepayment = id !== 'base' && abono > 0;
    return {
      id,
      ...schedule,
      monthlyPayment,
      balance: hasPrepayment ? remaining : balance,
      monthlySavings: payment - monthlyPayment,
      monthsSaved: months - schedule.rows.length,
      netSavings: baseInterest - schedule.totalInterest - (hasPrepayment ? fee + costs : 0),
    };
  }

  const baseline = scenario('base', payment, base);
  type Scenario = typeof baseline;
  let scenarios: [Scenario, Scenario] | [Scenario, Scenario, Scenario];
  if (abono === balance) {
    scenarios = [baseline, scenario('payoff', 0, { rows: [], totalInterest: 0 })];
  } else {
    const lowerPayment = frenchPayment(remaining, monthlyRate, months);
    if (lowerPayment === null) return null;
    const lower = amortize(remaining, monthlyRate, lowerPayment, months);
    const shorter = amortize(remaining, monthlyRate, payment, months);
    if (!lower || !shorter) return null;
    scenarios = [
      baseline,
      scenario('lower_payment', lowerPayment, lower),
      scenario('shorter_term', payment, shorter),
    ];
  }

  return {
    scenarios,
    balanceBefore: balance,
    fee: abono > 0 ? fee : 0,
    costs: abono > 0 ? costs : 0,
    abono,
    upfront: abono > 0 ? abono + fee + costs : 0,
  };
}

export type PrepaymentResult = NonNullable<ReturnType<typeof simulatePrepayment>>;
