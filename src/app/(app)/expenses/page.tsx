import { createClient } from "@/lib/supabase/server";
import { buildAllocation } from "@/lib/finance/metrics";
import { formatCompactINR, formatCurrency, formatPercent } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AllocationPie } from "@/components/charts/allocation-pie";
import { CashFlowBar } from "@/components/charts/cashflow-bar";
import { RecategorizeButton } from "@/components/expenses/recategorize-button";

export const dynamic = "force-dynamic";

type ExpenseRow = {
  amount: number;
  txn_date: string;
  merchant: string | null;
  description: string | null;
  categories: { name: string; color: string | null } | null;
};

export default async function ExpensesPage() {
  const supabase = await createClient();
  const since = new Date();
  since.setMonth(since.getMonth() - 6);

  const { data } = await supabase
    .from("transactions")
    .select("amount, txn_date, merchant, description, categories(name,color)")
    .eq("type", "expense")
    .gte("txn_date", since.toISOString().slice(0, 10))
    .order("txn_date", { ascending: false });

  const rows = (data ?? []) as unknown as ExpenseRow[];

  // Category totals
  const byCategory: Record<string, number> = {};
  const merchantTotals: Record<string, number> = {};
  const byMonth = new Map<string, { month: string; income: number; expense: number }>();

  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    byMonth.set(key, { month: key, income: 0, expense: 0 });
  }

  let total = 0;
  for (const r of rows) {
    const amt = Math.abs(Number(r.amount));
    total += amt;
    const cat = r.categories?.name ?? "Uncategorized";
    byCategory[cat] = (byCategory[cat] ?? 0) + amt;
    const merchant = r.merchant || r.description || "Unknown";
    merchantTotals[merchant] = (merchantTotals[merchant] ?? 0) + amt;
    const mKey = r.txn_date.slice(0, 7);
    const bucket = byMonth.get(mKey);
    if (bucket) bucket.expense += amt;
  }

  const categoryAllocation = buildAllocation(byCategory);
  const monthlyTrend = Array.from(byMonth.values());
  const topMerchants = Object.entries(merchantTotals)
    .map(([merchant, amount]) => ({ merchant, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  const months = Math.max(1, monthlyTrend.filter((m) => m.expense > 0).length);
  const avgMonthly = total / months;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Expense Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Auto-categorized spending across food, rent, travel, shopping,
            subscriptions, utilities and healthcare.
          </p>
        </div>
        <RecategorizeButton />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total (6 months)</p>
            <p className="text-2xl font-bold">{formatCompactINR(total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Avg / month</p>
            <p className="text-2xl font-bold">{formatCompactINR(avgMonthly)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Top category</p>
            <p className="text-2xl font-bold">
              {categoryAllocation[0]?.label ?? "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>By Category</CardTitle>
            <CardDescription>Last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <AllocationPie
              data={categoryAllocation.map((a) => ({ label: a.label, value: a.value }))}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Spend Trend</CardTitle>
            <CardDescription>Total expense per month</CardDescription>
          </CardHeader>
          <CardContent>
            <CashFlowBar
              data={monthlyTrend.map((m) => ({
                month: m.month,
                income: 0,
                expense: m.expense,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categoryAllocation.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                      No expenses yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  categoryAllocation.map((c) => (
                    <TableRow key={c.label}>
                      <TableCell className="font-medium">{c.label}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(c.value)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatPercent(c.pct)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Merchants</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Merchant</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topMerchants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground">
                      No data yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  topMerchants.map((m) => (
                    <TableRow key={m.merchant}>
                      <TableCell className="font-medium line-clamp-1">
                        {m.merchant}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(m.amount)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
