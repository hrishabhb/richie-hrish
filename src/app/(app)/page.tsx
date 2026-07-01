import {
  Wallet,
  TrendingUp,
  PiggyBank,
  Target as TargetIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPortfolioSummary, getMonthlyCashFlow } from "@/lib/portfolio";
import { buildAllocation } from "@/lib/finance/metrics";
import {
  ASSET_CLASS_LABELS,
  formatCompactINR,
  formatCurrency,
  formatPercent,
} from "@/lib/utils";
import { StatCard } from "@/components/dashboard/stat-card";
import { AllocationPie } from "@/components/charts/allocation-pie";
import { CashFlowBar } from "@/components/charts/cashflow-bar";
import { PerformanceLine } from "@/components/charts/performance-line";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import type { Goal, NetworthSnapshot } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const [summary, cashFlow, goalsRes, snapshotsRes] = await Promise.all([
    getPortfolioSummary(),
    getMonthlyCashFlow(6),
    supabase.from("goals").select("*").order("priority"),
    supabase
      .from("networth_snapshots")
      .select("*")
      .order("as_of_date", { ascending: true }),
  ]);

  const goals = (goalsRes.data ?? []) as Goal[];
  const snapshots = (snapshotsRes.data ?? []) as NetworthSnapshot[];

  const assetAllocation = buildAllocation(
    summary.byAssetClass,
    ASSET_CLASS_LABELS,
  ).map((s) => ({ label: s.label, value: s.value }));

  const memberAllocation = buildAllocation(summary.byMember).map((s) => ({
    label: s.label,
    value: s.value,
  }));

  const thisMonth = cashFlow[cashFlow.length - 1];
  const monthlyNet = thisMonth?.net ?? 0;

  const perfSeries =
    snapshots.length > 0
      ? snapshots.map((s) => ({ date: s.as_of_date, value: Number(s.net_worth) }))
      : [{ date: new Date().toISOString().slice(0, 10), value: summary.netWorth }];

  const pnlPct =
    summary.totalInvested > 0
      ? (summary.unrealizedPnl / summary.totalInvested) * 100
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          A complete snapshot of your household wealth.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net Worth"
          value={formatCompactINR(summary.netWorth)}
          sub={formatCurrency(summary.netWorth)}
          icon={Wallet}
        />
        <StatCard
          label="Total Invested"
          value={formatCompactINR(summary.totalInvested)}
          sub={`Cost basis`}
          icon={PiggyBank}
        />
        <StatCard
          label="Unrealized P&L"
          value={formatCompactINR(summary.unrealizedPnl)}
          sub={`${formatPercent(pnlPct)} return`}
          icon={TrendingUp}
          trend={summary.unrealizedPnl}
        />
        <StatCard
          label="This Month Net"
          value={formatCompactINR(monthlyNet)}
          sub={
            thisMonth
              ? `Income ${formatCompactINR(thisMonth.income)} · Spend ${formatCompactINR(thisMonth.expense)}`
              : "No transactions"
          }
          icon={TargetIcon}
          trend={monthlyNet}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Portfolio Performance</CardTitle>
            <CardDescription>Net worth over time</CardDescription>
          </CardHeader>
          <CardContent>
            <PerformanceLine data={perfSeries} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Asset Allocation</CardTitle>
            <CardDescription>By asset class</CardDescription>
          </CardHeader>
          <CardContent>
            <AllocationPie data={assetAllocation} />
            <div className="mt-4 space-y-1.5">
              {assetAllocation.slice(0, 5).map((a) => (
                <div
                  key={a.label}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-muted-foreground">{a.label}</span>
                  <span className="font-medium">{formatCompactINR(a.value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Cash Flow</CardTitle>
            <CardDescription>Income vs expense, last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <CashFlowBar data={cashFlow} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By Member</CardTitle>
            <CardDescription>Wealth distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <AllocationPie data={memberAllocation} height={200} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Goal Progress</CardTitle>
          <CardDescription>How close you are to each target</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {goals.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No goals yet. Add one on the Goals page.
            </p>
          ) : (
            goals.map((g) => {
              const pct = Math.min(
                100,
                (Number(g.current_amount) / Number(g.target_amount)) * 100,
              );
              return (
                <div key={g.id} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{g.name}</span>
                      <Badge variant="secondary" className="capitalize">
                        {g.type}
                      </Badge>
                    </div>
                    <span className="text-muted-foreground">
                      {formatCompactINR(g.current_amount)} /{" "}
                      {formatCompactINR(g.target_amount)}
                    </span>
                  </div>
                  <Progress value={pct} />
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
