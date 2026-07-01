import { createClient } from "@/lib/supabase/server";
import { getPortfolioSummary } from "@/lib/portfolio";
import { xirr, type CashFlow } from "@/lib/finance/xirr";
import { cagr, buildAllocation, concentration } from "@/lib/finance/metrics";
import {
  ASSET_CLASS_LABELS,
  formatCompactINR,
  formatCurrency,
  formatPercent,
} from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AllocationPie } from "@/components/charts/allocation-pie";
import { PerformanceLine } from "@/components/charts/performance-line";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { NetworthSnapshot, Transaction } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const [summary, txnRes, snapRes] = await Promise.all([
    getPortfolioSummary(),
    supabase
      .from("transactions")
      .select("txn_date, amount, type")
      .in("type", ["buy", "sell", "dividend"]),
    supabase
      .from("networth_snapshots")
      .select("*")
      .order("as_of_date", { ascending: true }),
  ]);

  const invTxns = (txnRes.data ?? []) as Pick<
    Transaction,
    "txn_date" | "amount" | "type"
  >[];
  const snapshots = (snapRes.data ?? []) as NetworthSnapshot[];

  // --- XIRR ----------------------------------------------------------------
  // Buys are outflows, sells/dividends are inflows, terminal value today is an
  // inflow equal to the current market value of all holdings.
  const flows: CashFlow[] = invTxns.map((t) => ({
    date: new Date(t.txn_date),
    amount:
      t.type === "buy" ? -Math.abs(Number(t.amount)) : Math.abs(Number(t.amount)),
  }));
  flows.push({ date: new Date(), amount: summary.totalAssets });
  const portfolioXirr = xirr(flows);

  // --- CAGR ----------------------------------------------------------------
  let portfolioCagr: number | null = null;
  if (snapshots.length >= 2) {
    const first = snapshots[0];
    const last = snapshots[snapshots.length - 1];
    const years =
      (new Date(last.as_of_date).getTime() -
        new Date(first.as_of_date).getTime()) /
      (1000 * 60 * 60 * 24 * 365);
    portfolioCagr = cagr(Number(first.net_worth), Number(last.net_worth), years);
  } else if (summary.totalInvested > 0) {
    // Approximate from invested vs current value over ~3y default horizon.
    portfolioCagr = cagr(summary.totalInvested, summary.totalAssets, 3);
  }

  // --- Allocations ---------------------------------------------------------
  const assetAllocation = buildAllocation(summary.byAssetClass, ASSET_CLASS_LABELS);

  const sectorMap: Record<string, number> = {};
  for (const h of summary.holdings) {
    const key = h.sector || "Unclassified";
    sectorMap[key] = (sectorMap[key] ?? 0) + h.market_value;
  }
  const sectorAllocation = buildAllocation(sectorMap);

  const topConcentration = concentration(
    summary.holdings.map((h) => h.market_value),
  );

  const perfSeries =
    snapshots.length > 0
      ? snapshots.map((s) => ({ date: s.as_of_date, value: Number(s.net_worth) }))
      : [];

  const overallReturn =
    summary.totalInvested > 0
      ? ((summary.totalAssets - summary.totalInvested) / summary.totalInvested) *
        100
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Portfolio Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Returns, allocation and concentration across your whole portfolio.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="XIRR"
          value={portfolioXirr !== null ? formatPercent(portfolioXirr) : "—"}
          hint="Money-weighted annualised return"
        />
        <Metric
          label="CAGR"
          value={portfolioCagr !== null ? formatPercent(portfolioCagr) : "—"}
          hint={snapshots.length >= 2 ? "From snapshots" : "Approx (3y)"}
        />
        <Metric
          label="Absolute return"
          value={formatPercent(overallReturn)}
          hint={`Gain ${formatCompactINR(summary.unrealizedPnl)}`}
        />
        <Metric
          label="Top concentration"
          value={formatPercent(topConcentration)}
          hint="Largest single position"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Asset Allocation</CardTitle>
            <CardDescription>By asset class</CardDescription>
          </CardHeader>
          <CardContent>
            <AllocationPie
              data={assetAllocation.map((a) => ({ label: a.label, value: a.value }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sector Allocation</CardTitle>
            <CardDescription>Equity & fund holdings by sector</CardDescription>
          </CardHeader>
          <CardContent>
            <AllocationPie
              data={sectorAllocation.map((a) => ({ label: a.label, value: a.value }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historical Performance</CardTitle>
          <CardDescription>Net worth snapshots over time</CardDescription>
        </CardHeader>
        <CardContent>
          <PerformanceLine data={perfSeries} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Holdings Breakdown</CardTitle>
          <CardDescription>Per-position value and weight</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Symbol</TableHead>
                <TableHead>Sector</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead className="text-right">Weight</TableHead>
                <TableHead className="text-right">P&L</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.holdings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No holdings to analyze.
                  </TableCell>
                </TableRow>
              ) : (
                [...summary.holdings]
                  .sort((a, b) => b.market_value - a.market_value)
                  .map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-medium">{h.symbol}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {h.sector ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(h.market_value, h.currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPercent(
                          summary.totalAssets > 0
                            ? (h.market_value / summary.totalAssets) * 100
                            : 0,
                        )}
                      </TableCell>
                      <TableCell
                        className={`text-right ${h.unrealized_pnl >= 0 ? "text-emerald-600" : "text-destructive"}`}
                      >
                        {formatCurrency(h.unrealized_pnl, h.currency)}
                      </TableCell>
                    </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
