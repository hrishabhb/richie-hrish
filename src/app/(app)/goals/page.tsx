import { createClient } from "@/lib/supabase/server";
import {
  futureValue,
  sipFutureValue,
  requiredMonthlySip,
} from "@/lib/finance/metrics";
import { formatCompactINR, formatCurrency, formatDate } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { AddGoalDialog, DeleteGoalButton } from "@/components/goals/goal-forms";
import type { Goal } from "@/types/database";

export const dynamic = "force-dynamic";

function yearsUntil(dateStr: string | null): number {
  if (!dateStr) return 5;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.max(0.0833, diff / (1000 * 60 * 60 * 24 * 365));
}

export default async function GoalsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("goals").select("*").order("priority");
  const goals = (data ?? []) as Goal[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Goals</h1>
          <p className="text-sm text-muted-foreground">
            Emergency fund, education, vehicle and retirement planning with
            projections.
          </p>
        </div>
        <AddGoalDialog />
      </div>

      {goals.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground">
            No goals yet. Create your first goal to see projections.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const target = Number(g.target_amount);
            const current = Number(g.current_amount);
            const rate = Number(g.expected_return);
            const monthly = Number(g.monthly_contribution);
            const years = yearsUntil(g.target_date);
            const pct = Math.min(100, (current / target) * 100);

            const projected =
              futureValue(current, rate, years) +
              sipFutureValue(monthly, rate, years);
            const onTrack = projected >= target;
            const requiredSip = requiredMonthlySip(target, current, rate, years);
            const shortfall = Math.max(0, target - projected);

            return (
              <Card key={g.id}>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {g.name}
                      <Badge variant="secondary" className="capitalize">
                        {g.type}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      Target {formatCurrency(target)} ·{" "}
                      {g.target_date ? `by ${formatDate(g.target_date)}` : "no date"}
                    </CardDescription>
                  </div>
                  <DeleteGoalButton id={g.id} />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">
                        {formatCompactINR(current)} / {formatCompactINR(target)}
                      </span>
                    </div>
                    <Progress value={pct} />
                    <p className="text-right text-xs text-muted-foreground">
                      {pct.toFixed(1)}%
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <Stat label="Horizon" value={`${years.toFixed(1)} yrs`} />
                    <Stat label="Exp. return" value={`${rate}%`} />
                    <Stat
                      label="Current SIP"
                      value={formatCompactINR(monthly) + "/mo"}
                    />
                    <Stat
                      label="Projected"
                      value={formatCompactINR(projected)}
                    />
                  </div>

                  <div
                    className={`rounded-md border p-3 text-sm ${
                      onTrack
                        ? "border-emerald-500/30 bg-emerald-500/10"
                        : "border-amber-500/30 bg-amber-500/10"
                    }`}
                  >
                    {onTrack ? (
                      <p className="text-emerald-700 dark:text-emerald-300">
                        On track — projected to reach{" "}
                        {formatCompactINR(projected)}.
                      </p>
                    ) : (
                      <p className="text-amber-700 dark:text-amber-300">
                        Shortfall of {formatCompactINR(shortfall)}. Increase SIP
                        to <b>{formatCompactINR(requiredSip)}/mo</b> to stay on
                        track.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/50 p-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}
