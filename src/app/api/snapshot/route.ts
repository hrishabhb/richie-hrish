import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fdCurrentValue } from "@/lib/finance/metrics";
import { goldValue, epfValue } from "@/lib/portfolio";
import type {
  EpfAccount,
  FixedDeposit,
  GoldHolding,
  HoldingValue,
} from "@/types/database";

export const runtime = "nodejs";

/**
 * Records a net-worth snapshot for today. Intended to be called daily by a
 * scheduler (Vercel Cron). Authorize via:
 *   - a signed-in owner session, OR
 *   - header `Authorization: Bearer <CRON_SECRET>` for unattended cron jobs.
 */
async function authorize(req: Request): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth === `Bearer ${secret}`) return true;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return Boolean(user);
}

async function takeSnapshot() {
  const admin = createAdminClient();
  const [holdingsRes, fdRes, epfRes, goldRes] = await Promise.all([
    admin.from("v_holding_values").select("*"),
    admin.from("fixed_deposits").select("*"),
    admin.from("epf_accounts").select("*"),
    admin.from("gold_holdings").select("*"),
  ]);

  const holdings = (holdingsRes.data ?? []) as HoldingValue[];
  const fds = (fdRes.data ?? []) as FixedDeposit[];
  const epf = (epfRes.data ?? []) as EpfAccount[];
  const gold = (goldRes.data ?? []) as GoldHolding[];

  const breakdown: Record<string, number> = {};
  let total = 0;
  const add = (cls: string, v: number) => {
    breakdown[cls] = (breakdown[cls] ?? 0) + v;
    total += v;
  };

  for (const h of holdings) add(h.asset_class, h.market_value);
  for (const fd of fds)
    add(
      "fixed_deposit",
      fdCurrentValue(
        Number(fd.principal),
        Number(fd.interest_rate),
        new Date(fd.start_date),
        new Date(),
        fd.compounding,
      ),
    );
  for (const e of epf) add("epf", epfValue(e));
  for (const g of gold) add("gold", goldValue(g));

  const today = new Date().toISOString().slice(0, 10);
  const { error } = await admin.from("networth_snapshots").upsert(
    {
      as_of_date: today,
      total_assets: total,
      total_liabilities: 0,
      net_worth: total,
      breakdown,
    },
    { onConflict: "as_of_date" },
  );
  if (error) throw new Error(error.message);

  return { date: today, netWorth: total };
}

export async function POST(req: Request) {
  if (!(await authorize(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await takeSnapshot();
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Snapshot failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// Allow GET for Vercel Cron (which issues GET requests).
export async function GET(req: Request) {
  return POST(req);
}
