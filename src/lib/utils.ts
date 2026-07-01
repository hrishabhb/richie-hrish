import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DEFAULT_CURRENCY =
  process.env.NEXT_PUBLIC_DEFAULT_CURRENCY?.trim() || "INR";

const LOCALE_BY_CURRENCY: Record<string, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "en-IE",
  GBP: "en-GB",
};

export function formatCurrency(
  value: number | null | undefined,
  currency: string = DEFAULT_CURRENCY,
  opts: Intl.NumberFormatOptions = {},
): string {
  const v = Number.isFinite(value as number) ? (value as number) : 0;
  const locale = LOCALE_BY_CURRENCY[currency] ?? "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    ...opts,
  }).format(v);
}

/** Compact Indian-style formatting (₹1.2L, ₹3.4Cr) for big dashboard numbers. */
export function formatCompactINR(value: number | null | undefined): string {
  const v = Number.isFinite(value as number) ? (value as number) : 0;
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1.0e7) return `${sign}₹${(abs / 1.0e7).toFixed(2)}Cr`;
  if (abs >= 1.0e5) return `${sign}₹${(abs / 1.0e5).toFixed(2)}L`;
  if (abs >= 1.0e3) return `${sign}₹${(abs / 1.0e3).toFixed(1)}K`;
  return `${sign}₹${abs.toFixed(0)}`;
}

export function formatPercent(
  value: number | null | undefined,
  digits = 2,
): string {
  const v = Number.isFinite(value as number) ? (value as number) : 0;
  return `${v >= 0 ? "" : ""}${v.toFixed(digits)}%`;
}

export function formatDate(
  date: string | Date | null | undefined,
  opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" },
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", opts).format(d);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export const ASSET_CLASS_LABELS: Record<string, string> = {
  equity_in: "Indian Stocks",
  equity_us: "US Stocks",
  mutual_fund: "Mutual Funds",
  etf: "ETFs",
  fixed_deposit: "Fixed Deposits",
  epf: "EPF",
  gold: "Gold",
  crypto: "Crypto",
  bond: "Bonds",
  cash: "Cash",
  real_estate: "Real Estate",
  other: "Other",
};

export const CHART_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#84cc16",
];
