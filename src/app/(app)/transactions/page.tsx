import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Card,
  CardContent,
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
import { Badge } from "@/components/ui/badge";
import {
  AddTransactionDialog,
  ImportDialog,
  DeleteTxnButton,
} from "@/components/transactions/transaction-forms";
import type { Account, Category, Member, Transaction } from "@/types/database";

export const dynamic = "force-dynamic";

type TxnRow = Transaction & {
  categories: { name: string; color: string | null } | null;
  accounts: { name: string } | null;
};

export default async function TransactionsPage() {
  const supabase = await createClient();
  const [txnRes, accRes, memRes, catRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("*, categories(name,color), accounts(name)")
      .order("txn_date", { ascending: false })
      .limit(200),
    supabase.from("accounts").select("*").order("name"),
    supabase.from("members").select("*").order("created_at"),
    supabase.from("categories").select("*").order("name"),
  ]);

  const txns = (txnRes.data ?? []) as unknown as TxnRow[];
  const accounts = (accRes.data ?? []) as Account[];
  const members = (memRes.data ?? []) as Member[];
  const categories = (catRes.data ?? []) as Category[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          <p className="text-sm text-muted-foreground">
            Manual entry plus CSV, bank and credit-card statement imports.
          </p>
        </div>
        <div className="flex gap-2">
          <ImportDialog accounts={accounts} />
          <AddTransactionDialog
            members={members}
            accounts={accounts}
            categories={categories}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {txns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    No transactions yet. Add one or import a statement.
                  </TableCell>
                </TableRow>
              ) : (
                txns.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(t.txn_date)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {t.merchant || t.description || "—"}
                      </div>
                      {t.merchant && t.description ? (
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {t.description}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {t.categories ? (
                        <Badge variant="secondary">{t.categories.name}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {t.accounts?.name ?? "—"}
                    </TableCell>
                    <TableCell className="capitalize text-xs">{t.type}</TableCell>
                    <TableCell
                      className={`text-right font-medium ${Number(t.amount) >= 0 ? "text-emerald-600" : "text-foreground"}`}
                    >
                      {formatCurrency(t.amount, t.currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      <DeleteTxnButton id={t.id} />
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
