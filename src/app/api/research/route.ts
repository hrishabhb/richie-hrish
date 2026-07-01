import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getQuote,
  getHistorical,
  getFundamentals,
  getNews,
  type Quote,
  type Fundamentals,
  type NewsItem,
  type PricePoint,
} from "@/lib/openbb";
import { generateText, isGeminiConfigured } from "@/lib/gemini";
import { cagr } from "@/lib/finance/metrics";

export const runtime = "nodejs";

export interface ResearchResponse {
  symbol: string;
  quote: Quote | null;
  history: PricePoint[];
  fundamentals: Fundamentals | null;
  news: NewsItem[];
  performance: { period: string; changePct: number | null }[];
  ai: {
    summary: string;
    risks: string[];
    opportunities: string[];
  } | null;
}

/** Map a UI asset type + raw symbol to a yfinance-friendly ticker. */
function normalizeSymbol(symbol: string, assetType: string): string {
  const s = symbol.trim().toUpperCase();
  if (assetType === "in_stock" && !s.includes(".")) return `${s}.NS`;
  if (assetType === "crypto" && !s.includes("-")) return `${s}-USD`;
  return s;
}

function pctChange(history: PricePoint[], daysAgo: number): number | null {
  if (history.length < 2) return null;
  const last = history[history.length - 1].close;
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() - daysAgo);
  // Find the closest point on/after the target date.
  const past = history.find((p) => new Date(p.date) >= targetDate);
  if (!past || past.close <= 0) return null;
  return ((last - past.close) / past.close) * 100;
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { symbol?: string; assetType?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawSymbol = (body.symbol ?? "").trim();
  if (!rawSymbol) {
    return NextResponse.json({ error: "Symbol is required" }, { status: 400 });
  }
  const assetType = body.assetType ?? "us_stock";
  const symbol = normalizeSymbol(rawSymbol, assetType);

  const start = new Date();
  start.setFullYear(start.getFullYear() - 5);

  const [quote, history, fundamentals, news] = await Promise.all([
    getQuote(symbol),
    getHistorical(symbol, { start: start.toISOString().slice(0, 10) }),
    getFundamentals(symbol),
    getNews(symbol),
  ]);

  const performance = [
    { period: "1M", changePct: pctChange(history, 30) },
    { period: "3M", changePct: pctChange(history, 90) },
    { period: "6M", changePct: pctChange(history, 180) },
    { period: "1Y", changePct: pctChange(history, 365) },
    {
      period: "5Y CAGR",
      changePct:
        history.length > 2
          ? cagr(history[0].close, history[history.length - 1].close, 5)
          : null,
    },
  ];

  let ai: ResearchResponse["ai"] = null;
  if (isGeminiConfigured() && (quote || fundamentals || news.length)) {
    try {
      const prompt = `Analyze the following security and respond in strict JSON.
Symbol: ${symbol}
Quote: ${JSON.stringify(quote)}
Fundamentals: ${JSON.stringify(fundamentals)}
Recent performance: ${JSON.stringify(performance)}
Recent news headlines: ${JSON.stringify(news.map((n) => n.title).slice(0, 8))}

Return JSON exactly in this shape:
{"summary": "2-3 sentence neutral overview", "risks": ["risk1","risk2","risk3"], "opportunities": ["opp1","opp2","opp3"]}`;

      const raw = await generateText(prompt, {
        json: true,
        temperature: 0.4,
        system:
          "You are an equity research assistant. Be factual, balanced, concise. Output valid JSON only.",
      });
      const parsed = JSON.parse(raw);
      ai = {
        summary: String(parsed.summary ?? ""),
        risks: Array.isArray(parsed.risks) ? parsed.risks.map(String) : [],
        opportunities: Array.isArray(parsed.opportunities)
          ? parsed.opportunities.map(String)
          : [],
      };
    } catch {
      ai = null;
    }
  }

  const response: ResearchResponse = {
    symbol,
    quote,
    history,
    fundamentals,
    news,
    performance,
    ai,
  };
  return NextResponse.json(response);
}
