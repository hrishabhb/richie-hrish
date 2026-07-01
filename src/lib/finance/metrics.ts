// General portfolio / planning maths used across analytics, goals and copilot.

/** Compound Annual Growth Rate as a percentage. */
export function cagr(begin: number, end: number, years: number): number | null {
  if (begin <= 0 || years <= 0) return null;
  return (Math.pow(end / begin, 1 / years) - 1) * 100;
}

/** Future value of a one-time amount compounded annually. */
export function futureValue(present: number, annualRatePct: number, years: number): number {
  return present * Math.pow(1 + annualRatePct / 100, years);
}

/** Future value of a recurring monthly contribution (SIP) at month-end. */
export function sipFutureValue(
  monthly: number,
  annualRatePct: number,
  years: number,
): number {
  const r = annualRatePct / 100 / 12;
  const n = Math.round(years * 12);
  if (r === 0) return monthly * n;
  return monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
}

/** Monthly SIP required to reach a target, given an existing corpus. */
export function requiredMonthlySip(
  target: number,
  current: number,
  annualRatePct: number,
  years: number,
): number {
  const r = annualRatePct / 100 / 12;
  const n = Math.round(years * 12);
  const fvOfCurrent = current * Math.pow(1 + r, n);
  const gap = target - fvOfCurrent;
  if (gap <= 0) return 0;
  if (r === 0) return gap / n;
  const factor = ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  return gap / factor;
}

/** Maturity value of a fixed deposit with periodic compounding. */
export function fdMaturity(
  principal: number,
  annualRatePct: number,
  startDate: Date,
  maturityDate: Date,
  compounding: "monthly" | "quarterly" | "half_yearly" | "yearly" | string = "quarterly",
): number {
  const periodsPerYear: Record<string, number> = {
    monthly: 12,
    quarterly: 4,
    half_yearly: 2,
    yearly: 1,
  };
  const n = periodsPerYear[compounding] ?? 4;
  const years =
    (maturityDate.getTime() - startDate.getTime()) /
    (1000 * 60 * 60 * 24 * 365);
  const r = annualRatePct / 100;
  return principal * Math.pow(1 + r / n, n * years);
}

/** Current accrued value of an FD as of `asOf`. */
export function fdCurrentValue(
  principal: number,
  annualRatePct: number,
  startDate: Date,
  asOf: Date = new Date(),
  compounding = "quarterly",
): number {
  const end = asOf < startDate ? startDate : asOf;
  return fdMaturity(principal, annualRatePct, startDate, end, compounding);
}

export interface AllocationSlice {
  key: string;
  label: string;
  value: number;
  pct: number;
}

/** Build allocation slices (with percentages) from a value map. */
export function buildAllocation(
  values: Record<string, number>,
  labels: Record<string, string> = {},
): AllocationSlice[] {
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  return Object.entries(values)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({
      key,
      label: labels[key] ?? key,
      value,
      pct: total > 0 ? (value / total) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);
}

/** Largest single-position concentration as a % of a portfolio. */
export function concentration(positions: number[]): number {
  const total = positions.reduce((a, b) => a + Math.abs(b), 0);
  if (total <= 0) return 0;
  return (Math.max(...positions, 0) / total) * 100;
}

/** Savings rate = (income - expense) / income, as a percentage. */
export function savingsRate(income: number, expense: number): number {
  if (income <= 0) return 0;
  return ((income - expense) / income) * 100;
}
