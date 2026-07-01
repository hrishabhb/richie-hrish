import { createClient } from "@/lib/supabase/server";
import { getPortfolioSummary, getMonthlyCashFlow } from "@/lib/portfolio";
import { ASSET_CLASS_LABELS } from "@/lib/utils";
import { savingsRate, concentration } from "@/lib/finance/metrics";
import { futureValue, sipFutureValue } from "@/lib/finance/metrics";
import type { Goal } from "@/types/database";

export interface FinancialContext {
  generatedAt: string;
  netWorth: number;
  totalInvested: number;
  unrealizedPnl: number;
  allocationByClass: Record<string, number>;
  allocationByMember: Record<string, number>;
  topHoldings: { symbol: string; value: number; weight: number; sector: string | null }[];
  topConcentrationPct: number;
  monthlyCashFlow: { month: string; income: number; expense: number; net: number }[];
  averageMonthlySavingsRatePct: number;
  expenseByCategory: { category: string; total: number }[];
  goals: {
    name: string;
    type: string;
    target: number;
    current: number;
    progressPct: number;
    projected: number;
  }[];
}

/**
 * Builds a compact, accurate snapshot of the user's finances straight from the
 * database. This is injected into every AI request so answers are grounded in
 * real data rather than hallucinated.
 */
export async function buildFinancialContext(): Promise<FinancialContext> {
  const supabase = await createClient();
  const [summary, cashFlow, goalsRes, expenseRes] = await Promise.all([
    getPortfolioSummary(),
    getMonthlyCashFlow(6),
    supabase.from("goals").select("*").order("priority"),
    supabase
      .from("transactions")
      .select("amount, type, categories(name)")
      .eq("type", "expense")
      .gte(
        "txn_date",
        new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString().slice(0, 10),
      ),
  ]);

  const goals = (goalsRes.data ?? []) as Goal[];

  const topHoldings = [...summary.holdings]
    .sort((a, b) => b.market_value - a.market_value)
    .slice(0, 10)
    .map((h) => ({
      symbol: h.symbol,
      value: Math.round(h.market_value),
      weight:
        summary.totalAssets > 0
          ? Number(((h.market_value / summary.totalAssets) * 100).toFixed(1))
          : 0,
      sector: h.sector,
    }));

  const expenseByCategoryMap: Record<string, number> = {};
  for (const row of (expenseRes.data ?? []) as unknown as {
    amount: number;
    categories: { name: string } | null;
  }[]) {
    const name = row.categories?.name ?? "Uncategorized";
    expenseByCategoryMap[name] =
      (expenseByCategoryMap[name] ?? 0) + Math.abs(Number(row.amount));
  }
  const expenseByCategory = Object.entries(expenseByCategoryMap)
    .map(([category, total]) => ({ category, total: Math.round(total) }))
    .sort((a, b) => b.total - a.total);

  const avgSavings =
    cashFlow.length > 0
      ? cashFlow.reduce(
          (acc, m) => acc + savingsRate(m.income, m.expense),
          0,
        ) / cashFlow.length
      : 0;

  const allocationByClass: Record<string, number> = {};
  for (const [k, v] of Object.entries(summary.byAssetClass)) {
    allocationByClass[ASSET_CLASS_LABELS[k] ?? k] = Math.round(v);
  }

  return {
    generatedAt: new Date().toISOString(),
    netWorth: Math.round(summary.netWorth),
    totalInvested: Math.round(summary.totalInvested),
    unrealizedPnl: Math.round(summary.unrealizedPnl),
    allocationByClass,
    allocationByMember: Object.fromEntries(
      Object.entries(summary.byMember).map(([k, v]) => [k, Math.round(v)]),
    ),
    topHoldings,
    topConcentrationPct: Number(
      concentration(summary.holdings.map((h) => h.market_value)).toFixed(1),
    ),
    monthlyCashFlow: cashFlow.map((m) => ({
      month: m.month,
      income: Math.round(m.income),
      expense: Math.round(m.expense),
      net: Math.round(m.net),
    })),
    averageMonthlySavingsRatePct: Number(avgSavings.toFixed(1)),
    expenseByCategory,
    goals: goals.map((g) => {
      const years = g.target_date
        ? Math.max(
            0.1,
            (new Date(g.target_date).getTime() - Date.now()) /
              (1000 * 60 * 60 * 24 * 365),
          )
        : 5;
      const projected =
        futureValue(Number(g.current_amount), Number(g.expected_return), years) +
        sipFutureValue(
          Number(g.monthly_contribution),
          Number(g.expected_return),
          years,
        );
      return {
        name: g.name,
        type: g.type,
        target: Number(g.target_amount),
        current: Number(g.current_amount),
        progressPct: Number(
          ((Number(g.current_amount) / Number(g.target_amount)) * 100).toFixed(1),
        ),
        projected: Math.round(projected),
      };
    }),
  };
}

export const COPILOT_SYSTEM_PROMPT = `You are HrishFin Copilot, a personal financial analyst for a single Indian household.
You will be given a JSON snapshot of the user's real financial data (net worth, allocations, cash flow, expenses, holdings and goals).

Rules:
- Base every answer ONLY on the provided data context. Never invent numbers.
- If the data needed to answer is missing, say so and suggest what to add.
- Use Indian currency formatting (₹, lakh, crore) and a concise, friendly, advisory tone.
- When useful, show short calculations and concrete next steps.
- You can discuss: spending patterns, investment allocation, savings rate, retirement projections, goal planning, portfolio concentration and historical trends.
- You are not a SEBI-registered advisor; add a one-line disclaimer only when giving specific buy/sell guidance.`;
