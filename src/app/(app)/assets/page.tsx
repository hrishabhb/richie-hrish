import { createClient } from "@/lib/supabase/server";
import { fdCurrentValue } from "@/lib/finance/metrics";
import { goldValue, epfValue } from "@/lib/portfolio";
import {
  ASSET_CLASS_LABELS,
  formatCurrency,
  formatDate,
  formatPercent,
} from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  AddHoldingDialog,
  AddFdDialog,
  AddEpfDialog,
  AddGoldDialog,
  DeleteButton,
} from "@/components/assets/asset-forms";
import { RefreshPricesButton } from "@/components/assets/refresh-prices-button";
import {
  deleteHolding,
  deleteFixedDeposit,
  deleteEpf,
  deleteGold,
} from "./actions";
import type {
  EpfAccount,
  FixedDeposit,
  GoldHolding,
  HoldingValue,
  Member,
} from "@/types/database";

export const dynamic = "force-dynamic";

const SECURITY_CLASSES = new Set(["equity_in", "equity_us", "mutual_fund", "etf", "crypto", "bond"]);

export default async function AssetsPage() {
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
  const fds = (fdRes.data ?? []) as FixedDeposit[];
  const epf = (epfRes.data ?? []) as EpfAccount[];
  const gold = (goldRes.data ?? []) as GoldHolding[];

  const memberName = new Map(members.map((m) => [m.id, m.name]));
  const equities = holdings.filter((h) =>
    ["equity_in", "equity_us", "etf"].includes(h.asset_class),
  );
  const funds = holdings.filter((h) => h.asset_class === "mutual_fund");
  const others = holdings.filter(
    (h) => !SECURITY_CLASSES.has(h.asset_class),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assets</h1>
          <p className="text-sm text-muted-foreground">
            Holdings across stocks, mutual funds, FDs, EPF and gold —
            bifurcated by household member.
          </p>
        </div>
        <RefreshPricesButton />
      </div>

      <Tabs defaultValue="stocks">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="stocks">Stocks & ETFs</TabsTrigger>
          <TabsTrigger value="funds">Mutual Funds</TabsTrigger>
          <TabsTrigger value="fd">Fixed Deposits</TabsTrigger>
          <TabsTrigger value="epf">EPF</TabsTrigger>
          <TabsTrigger value="gold">Gold</TabsTrigger>
        </TabsList>

        {/* Stocks & ETFs ---------------------------------------------------- */}
        <TabsContent value="stocks">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Stocks & ETFs</CardTitle>
                <CardDescription>
                  Indian stocks, US stocks and ETFs
                </CardDescription>
              </div>
              <AddHoldingDialog members={members} defaultClass="equity_in" />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Symbol</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Avg</TableHead>
                    <TableHead className="text-right">LTP</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead className="text-right">P&L</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {equities.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center text-muted-foreground">
                        No stocks yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    equities.map((h) => {
                      const pnlPct =
                        h.invested_value > 0
                          ? (h.unrealized_pnl / h.invested_value) * 100
                          : 0;
                      return (
                        <TableRow key={h.id}>
                          <TableCell>
                            <div className="font-medium">{h.symbol}</div>
                            <div className="text-xs text-muted-foreground">
                              {h.name ?? h.sector ?? ""}
                            </div>
                          </TableCell>
                          <TableCell>
                            {h.member_id ? memberName.get(h.member_id) : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {ASSET_CLASS_LABELS[h.asset_class]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">{h.quantity}</TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(h.avg_cost, h.currency, { maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right">
                            {h.current_price
                              ? formatCurrency(h.current_price, h.currency, { maximumFractionDigits: 2 })
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(h.market_value, h.currency)}
                          </TableCell>
                          <TableCell
                            className={`text-right ${h.unrealized_pnl >= 0 ? "text-emerald-600" : "text-destructive"}`}
                          >
                            {formatPercent(pnlPct)}
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton id={h.id} action={deleteHolding} />
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Mutual Funds ----------------------------------------------------- */}
        <TabsContent value="funds">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Mutual Funds</CardTitle>
                <CardDescription>SIP and lump-sum fund units</CardDescription>
              </div>
              <AddHoldingDialog members={members} defaultClass="mutual_fund" />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fund</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">Avg NAV</TableHead>
                    <TableHead className="text-right">NAV</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead className="text-right">P&L</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {funds.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground">
                        No mutual funds yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    funds.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell>
                          <div className="font-medium">{h.name ?? h.symbol}</div>
                          <div className="text-xs text-muted-foreground">{h.symbol}</div>
                        </TableCell>
                        <TableCell>
                          {h.member_id ? memberName.get(h.member_id) : "—"}
                        </TableCell>
                        <TableCell className="text-right">{h.quantity}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(h.avg_cost, h.currency, { maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-right">
                          {h.current_price
                            ? formatCurrency(h.current_price, h.currency, { maximumFractionDigits: 2 })
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(h.market_value, h.currency)}
                        </TableCell>
                        <TableCell
                          className={`text-right ${h.unrealized_pnl >= 0 ? "text-emerald-600" : "text-destructive"}`}
                        >
                          {formatCurrency(h.unrealized_pnl, h.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DeleteButton id={h.id} action={deleteHolding} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Fixed Deposits --------------------------------------------------- */}
        <TabsContent value="fd">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Fixed Deposits</CardTitle>
                <CardDescription>Accrued value computed to today</CardDescription>
              </div>
              <AddFdDialog members={members} />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bank</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead className="text-right">Principal</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                    <TableHead>Maturity</TableHead>
                    <TableHead className="text-right">Current value</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fds.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No fixed deposits yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    fds.map((fd) => {
                      const value = fdCurrentValue(
                        Number(fd.principal),
                        Number(fd.interest_rate),
                        new Date(fd.start_date),
                        new Date(),
                        fd.compounding,
                      );
                      return (
                        <TableRow key={fd.id}>
                          <TableCell className="font-medium">{fd.bank}</TableCell>
                          <TableCell>
                            {fd.member_id ? memberName.get(fd.member_id) : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(fd.principal)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPercent(Number(fd.interest_rate))}
                          </TableCell>
                          <TableCell>{formatDate(fd.maturity_date)}</TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(value)}
                          </TableCell>
                          <TableCell className="text-right">
                            <DeleteButton id={fd.id} action={deleteFixedDeposit} />
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* EPF -------------------------------------------------------------- */}
        <TabsContent value="epf">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>EPF</CardTitle>
                <CardDescription>
                  Employees&apos; Provident Fund balances
                </CardDescription>
              </div>
              <AddEpfDialog members={members} />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employer</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead className="text-right">Employee</TableHead>
                    <TableHead className="text-right">Employer</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>As of</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {epf.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No EPF accounts yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    epf.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.employer ?? "—"}</TableCell>
                        <TableCell>
                          {e.member_id ? memberName.get(e.member_id) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(e.employee_balance)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(e.employer_balance)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(epfValue(e))}
                        </TableCell>
                        <TableCell>{formatDate(e.as_of_date)}</TableCell>
                        <TableCell className="text-right">
                          <DeleteButton id={e.id} action={deleteEpf} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Gold ------------------------------------------------------------- */}
        <TabsContent value="gold">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Gold</CardTitle>
                <CardDescription>Physical, SGB, digital and ETF gold</CardDescription>
              </div>
              <AddGoldDialog members={members} />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Form</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead className="text-right">Grams</TableHead>
                    <TableHead className="text-right">Invested</TableHead>
                    <TableHead className="text-right">Current value</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gold.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No gold yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    gold.map((g) => (
                      <TableRow key={g.id}>
                        <TableCell className="font-medium capitalize">
                          {g.form}{" "}
                          <span className="text-xs text-muted-foreground">
                            ({g.purity})
                          </span>
                        </TableCell>
                        <TableCell>
                          {g.member_id ? memberName.get(g.member_id) : "—"}
                        </TableCell>
                        <TableCell className="text-right">{g.grams}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(g.purchase_price)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(goldValue(g))}
                        </TableCell>
                        <TableCell className="text-right">
                          <DeleteButton id={g.id} action={deleteGold} />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
