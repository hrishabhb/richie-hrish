// Thin client over a running OpenBB Platform REST API.
// Start one locally with:  pip install "openbb[all]" && openbb-api
// Default endpoint: http://127.0.0.1:6900  (see README for hosted setup)

const BASE = (process.env.OPENBB_API_URL || "http://127.0.0.1:6900").replace(/\/$/, "");
const PAT = process.env.OPENBB_PAT;

export interface Quote {
  symbol: string;
  name?: string;
  price?: number;
  currency?: string;
  change?: number;
  changePercent?: number;
  previousClose?: number;
  dayHigh?: number;
  dayLow?: number;
  yearHigh?: number;
  yearLow?: number;
  marketCap?: number;
  volume?: number;
  exchange?: string;
}

export interface PricePoint {
  date: string;
  close: number;
}

export interface Fundamentals {
  peRatio?: number;
  pbRatio?: number;
  eps?: number;
  dividendYield?: number;
  beta?: number;
  marketCap?: number;
  roe?: number;
  debtToEquity?: number;
  profitMargin?: number;
  sector?: string;
  industry?: string;
}

export interface NewsItem {
  title: string;
  url?: string;
  date?: string;
  source?: string;
  summary?: string;
}

interface OpenBBResponse<T> {
  results?: T;
}

async function obb<T>(
  path: string,
  params: Record<string, string | number | undefined>,
): Promise<T | null> {
  const url = new URL(`${BASE}/api/v1/${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  try {
    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        ...(PAT ? { Authorization: `Bearer ${PAT}` } : {}),
      },
      // Cache market data briefly to avoid hammering the API.
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as OpenBBResponse<T>;
    return (json.results ?? null) as T | null;
  } catch {
    return null;
  }
}

export function isOpenBBConfigured(): boolean {
  return Boolean(process.env.OPENBB_API_URL);
}

export async function getQuote(
  symbol: string,
  provider = "yfinance",
): Promise<Quote | null> {
  const rows = await obb<Record<string, unknown>[]>("equity/price/quote", {
    symbol,
    provider,
  });
  const r = rows?.[0];
  if (!r) return null;
  return {
    symbol,
    name: (r.name as string) ?? undefined,
    price: num(r.last_price ?? r.close ?? r.price),
    currency: (r.currency as string) ?? undefined,
    change: num(r.change),
    changePercent: num(r.change_percent),
    previousClose: num(r.prev_close ?? r.previous_close),
    dayHigh: num(r.high),
    dayLow: num(r.low),
    yearHigh: num(r.year_high),
    yearLow: num(r.year_low),
    marketCap: num(r.market_cap),
    volume: num(r.volume),
    exchange: (r.exchange as string) ?? undefined,
  };
}

export async function getHistorical(
  symbol: string,
  opts: { start?: string; interval?: string; provider?: string } = {},
): Promise<PricePoint[]> {
  const rows = await obb<Record<string, unknown>[]>("equity/price/historical", {
    symbol,
    start_date: opts.start,
    interval: opts.interval ?? "1d",
    provider: opts.provider ?? "yfinance",
  });
  if (!rows) return [];
  return rows
    .map((r) => ({
      date: String(r.date ?? "").slice(0, 10),
      close: num(r.close) ?? 0,
    }))
    .filter((p) => p.date && p.close > 0);
}

export async function getFundamentals(
  symbol: string,
  provider = "yfinance",
): Promise<Fundamentals | null> {
  const metrics = await obb<Record<string, unknown>[]>(
    "equity/fundamental/metrics",
    { symbol, provider },
  );
  const overview = await obb<Record<string, unknown>[]>(
    "equity/profile",
    { symbol, provider },
  );
  const m = metrics?.[0] ?? {};
  const o = overview?.[0] ?? {};
  if (!metrics && !overview) return null;
  return {
    peRatio: num(m.pe_ratio ?? m.pe),
    pbRatio: num(m.pb_ratio ?? m.price_to_book),
    eps: num(m.eps),
    dividendYield: num(m.dividend_yield),
    beta: num(o.beta ?? m.beta),
    marketCap: num(o.market_cap ?? m.market_cap),
    roe: num(m.return_on_equity ?? m.roe),
    debtToEquity: num(m.debt_to_equity),
    profitMargin: num(m.profit_margin ?? m.net_margin),
    sector: (o.sector as string) ?? undefined,
    industry: (o.industry as string) ?? undefined,
  };
}

export async function getNews(
  symbol: string,
  limit = 8,
  provider = "yfinance",
): Promise<NewsItem[]> {
  const rows = await obb<Record<string, unknown>[]>("news/company", {
    symbol,
    limit,
    provider,
  });
  if (!rows) return [];
  return rows.slice(0, limit).map((r) => ({
    title: String(r.title ?? ""),
    url: (r.url as string) ?? undefined,
    date: r.date ? String(r.date).slice(0, 10) : undefined,
    source: (r.source as string) ?? undefined,
    summary: (r.text as string) ?? (r.summary as string) ?? undefined,
  }));
}

function num(v: unknown): number | undefined {
  const n = typeof v === "string" ? parseFloat(v) : (v as number);
  return Number.isFinite(n) ? n : undefined;
}
