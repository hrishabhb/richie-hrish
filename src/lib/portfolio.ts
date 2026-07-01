import { createClient } from "@/lib/supabase/server";
import { fdCurrentValue } from "@/lib/finance/metrics";
import type {
  AssetClass,
  FixedDeposit,
  EpfAccount,
  GoldHolding,
  HoldingValue,
  Member,
  Transaction,
} from "@/types/database";

export interface PortfolioSummary {
  netWorth: number;
  totalAssets: number;
  totalInvested: number;
  unrealizedPnl: number;
  byAssetClass: Record<string, number>;
  byMember: Record<string, number>;
  members: Member[];
  holdings: HoldingValue[];
  fixedDeposits: FixedDeposit[];
  epf: EpfAccount[];
  gold: GoldHolding[];
}

/** Current market value of a gold holding. */
export function goldValue(g: GoldHolding): number {
  if (g.current_price_per_gram) return g.grams * g.current_price_per_gram;
  return g.purchase_price;
}

/** Current value of an EPF account (balances only; no projection). */
export function epfValue(e: EpfAccount): number {
  return e.employee_balance + e.employer_balance + e.pension_balance;
}

/**
 * Loads every asset from the database and aggregates a full portfolio summary.
 * Used by the dashboard, analytics page and AI copilot grounding context.
 */
export async function getPortfolioSummary(): Promise<PortfolioSummary> {
  const supabase = await createClient();

  const [membersRes, holdingsRes, fdRes, epfRes, goldRes] = await Promise.all([
    supabase.from("members").select("*").order("created_at"),
    supabase.from("v_holding_values").select("*"),
    supabase.from("fixed_deposits").select("*"),
    supabase.from("epf_accounts").select("*"),
    supabase.from("gold_holdings").select("*"),
  ]);

  const members = (membersRes.data ?? []) as Member[];
  const holdings = (holdingsRes.data ?? []) as HoldingValue[];
  const fixedDeposits = (fdRes.data ?? []) as FixedDeposit[];
  const epf = (epfRes.data ?? []) as EpfAccount[];
  const gold = (goldRes.data ?? []) as GoldHolding[];

  const memberName = new Map(members.map((m) => [m.id, m.name]));

  const byAssetClass: Record<string, number> = {};
  const byMember: Record<string, number> = {};
  let totalAssets = 0;
  let totalInvested = 0;
  let unrealizedPnl = 0;

  const add = (cls: AssetClass, memberId: string | null, value: number) => {
    byAssetClass[cls] = (byAssetClass[cls] ?? 0) + value;
    const key = memberId ? memberName.get(memberId) ?? "Unassigned" : "Unassigned";
    byMember[key] = (byMember[key] ?? 0) + value;
    totalAssets += value;
  };

  for (const h of holdings) {
    add(h.asset_class, h.member_id, h.market_value);
    totalInvested += h.invested_value;
    unrealizedPnl += h.unrealized_pnl;
  }

  for (const fd of fixedDeposits) {
    const v = fdCurrentValue(
      Number(fd.principal),
      Number(fd.interest_rate),
      new Date(fd.start_date),
      new Date(),
      fd.compounding,
    );
    add("fixed_deposit", fd.member_id, v);
    totalInvested += Number(fd.principal);
  }

  for (const e of epf) {
    const v = epfValue(e);
    add("epf", e.member_id, v);
    totalInvested += v;
  }

  for (const g of gold) {
    const v = goldValue(g);
    add("gold", g.member_id, v);
    totalInvested += Number(g.purchase_price);
  }

  return {
    netWorth: totalAssets,
    totalAssets,
    totalInvested,
    unrealizedPnl,
    byAssetClass,
    byMember,
    members,
    holdings,
    fixedDeposits,
    epf,
    gold,
  };
}

export interface CashFlowMonth {
  month: string; // yyyy-mm
  income: number;
  expense: number;
  net: number;
}

/** Aggregate income vs expense by month for the last `months` months. */
export async function getMonthlyCashFlow(months = 6): Promise<CashFlowMonth[]> {
  const supabase = await createClient();
  const since = new Date();
  since.setMonth(since.getMonth() - months);
  const sinceISO = since.toISOString().slice(0, 10);

  const { data } = await supabase
    .from("transactions")
    .select("txn_date, amount, type")
    .gte("txn_date", sinceISO)
    .in("type", ["income", "expense"]);

  const txns = (data ?? []) as Pick<Transaction, "txn_date" | "amount" | "type">[];
  const buckets = new Map<string, CashFlowMonth>();

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    buckets.set(key, { month: key, income: 0, expense: 0, net: 0 });
  }

  for (const t of txns) {
    const key = t.txn_date.slice(0, 7);
    const b = buckets.get(key);
    if (!b) continue;
    if (t.type === "income") b.income += Number(t.amount);
    else b.expense += Math.abs(Number(t.amount));
    b.net = b.income - b.expense;
  }

  return Array.from(buckets.values());
}
