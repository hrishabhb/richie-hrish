"use client";

import { useRef, useState, useTransition } from "react";
import { Plus, Upload, Trash2 } from "lucide-react";
import {
  addTransaction,
  importStatement,
  deleteTransaction,
  type ImportResult,
} from "@/app/(app)/transactions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayISO } from "@/lib/utils";
import type { Account, Category, Member } from "@/types/database";
import type { StatementFormat } from "@/lib/csv";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

export function AddTransactionDialog({
  members,
  accounts,
  categories,
}: {
  members: Member[];
  accounts: Account[];
  categories: Category[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          Add transaction
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add transaction</DialogTitle>
        </DialogHeader>
        <form
          action={(fd) =>
            start(async () => {
              await addTransaction(fd);
              setOpen(false);
            })
          }
          className="grid grid-cols-2 gap-3"
        >
          <Field label="Date">
            <Input name="txn_date" type="date" defaultValue={todayISO()} required />
          </Field>
          <Field label="Type">
            <Select name="type" defaultValue="expense">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="expense">Expense</SelectItem>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="transfer">Transfer</SelectItem>
                <SelectItem value="dividend">Dividend</SelectItem>
                <SelectItem value="interest">Interest</SelectItem>
                <SelectItem value="fee">Fee</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Amount">
            <Input name="amount" type="number" step="any" required />
          </Field>
          <Field label="Category">
            <Select name="category_id">
              <SelectTrigger>
                <SelectValue placeholder="Auto / none" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Account">
            <Select name="account_id">
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Member">
            <Select name="member_id">
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="col-span-2">
            <Field label="Description">
              <Input name="description" placeholder="Swiggy order, rent, salary…" />
            </Field>
          </div>
          <div className="col-span-2">
            <Field label="Merchant">
              <Input name="merchant" placeholder="Swiggy" />
            </Field>
          </div>
          <div className="col-span-2 mt-2 flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ImportDialog({ accounts }: { accounts: Account[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [format, setFormat] = useState<StatementFormat>("bank_statement");
  const [accountId, setAccountId] = useState<string>("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleImport() {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    const text = await file.text();
    start(async () => {
      const r = await importStatement(text, accountId || null, format);
      setResult(r);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Upload className="h-4 w-4" />
          Import statement
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import CSV statement</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Statement type">
            <Select
              value={format}
              onValueChange={(v) => setFormat(v as StatementFormat)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank_statement">Bank statement</SelectItem>
                <SelectItem value="credit_card">Credit card statement</SelectItem>
                <SelectItem value="generic">Generic CSV</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Account (optional)">
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="CSV file">
            <Input ref={fileRef} type="file" accept=".csv,text/csv" />
          </Field>

          <p className="text-xs text-muted-foreground">
            Auto-detects Date, Description/Narration, Debit/Credit (or Amount)
            and Reference columns. Transactions are auto-categorized and
            de-duplicated by reference number.
          </p>

          {result ? (
            <div className="rounded-md border bg-muted/40 p-3 text-sm">
              <p>
                Parsed <b>{result.parsed}</b> · Inserted{" "}
                <b className="text-emerald-600">{result.inserted}</b> · Skipped{" "}
                <b>{result.skipped}</b>
              </p>
              {result.errors.length > 0 ? (
                <p className="mt-1 text-xs text-destructive">
                  {result.errors.slice(0, 3).join("; ")}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button onClick={handleImport} disabled={pending}>
              {pending ? "Importing…" : "Import"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteTxnButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
      disabled={pending}
      onClick={() => start(() => deleteTransaction(id))}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
