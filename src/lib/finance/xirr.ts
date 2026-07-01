// XIRR / IRR for irregular cash flows.
// Cash flow convention: investments (outflows) are negative, redemptions and
// the final portfolio value (inflows) are positive.

export interface CashFlow {
  date: Date;
  amount: number;
}

const DAYS_PER_YEAR = 365;

function yearsBetween(start: Date, d: Date): number {
  return (d.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * DAYS_PER_YEAR);
}

function npv(rate: number, flows: CashFlow[], t0: Date): number {
  return flows.reduce((acc, cf) => {
    const t = yearsBetween(t0, cf.date);
    return acc + cf.amount / Math.pow(1 + rate, t);
  }, 0);
}

function dNpv(rate: number, flows: CashFlow[], t0: Date): number {
  return flows.reduce((acc, cf) => {
    const t = yearsBetween(t0, cf.date);
    if (t === 0) return acc;
    return acc - (t * cf.amount) / Math.pow(1 + rate, t + 1);
  }, 0);
}

/**
 * Annualised internal rate of return for dated cash flows.
 * Returns a percentage (e.g. 12.34) or null when it cannot converge
 * (needs at least one positive and one negative flow).
 */
export function xirr(flows: CashFlow[], guess = 0.1): number | null {
  const cleaned = flows
    .filter((f) => Number.isFinite(f.amount) && f.amount !== 0)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (cleaned.length < 2) return null;
  const hasPos = cleaned.some((f) => f.amount > 0);
  const hasNeg = cleaned.some((f) => f.amount < 0);
  if (!hasPos || !hasNeg) return null;

  const t0 = cleaned[0].date;

  // Newton-Raphson with bisection fallback.
  let rate = guess;
  for (let i = 0; i < 100; i++) {
    const value = npv(rate, cleaned, t0);
    const deriv = dNpv(rate, cleaned, t0);
    if (Math.abs(value) < 1e-7) return rate * 100;
    if (deriv === 0) break;
    const next = rate - value / deriv;
    if (!Number.isFinite(next)) break;
    if (Math.abs(next - rate) < 1e-9) return next * 100;
    rate = next;
    if (rate <= -0.9999) rate = -0.9999;
  }

  // Bisection between -99.99% and 1000%.
  let lo = -0.9999;
  let hi = 10;
  let fLo = npv(lo, cleaned, t0);
  let fHi = npv(hi, cleaned, t0);
  if (fLo * fHi > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid, cleaned, t0);
    if (Math.abs(fMid) < 1e-7) return mid * 100;
    if (fLo * fMid < 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return ((lo + hi) / 2) * 100;
}
