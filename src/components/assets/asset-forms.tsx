"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  addHolding,
  addFixedDeposit,
  addEpf,
  addGold,
} from "@/app/(app)/assets/actions";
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
import { MemberSelect } from "@/components/assets/member-select";
import { todayISO } from "@/lib/utils";
import type { AssetClass, Member } from "@/types/database";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function SubmitDialog({
  title,
  action,
  children,
  triggerLabel,
}: {
  title: string;
  action: (fd: FormData) => Promise<void>;
  children: React.ReactNode;
  triggerLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          action={(fd) =>
            start(async () => {
              await action(fd);
              setOpen(false);
            })
          }
          className="grid grid-cols-2 gap-3"
        >
          {children}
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

const ASSET_CLASS_OPTIONS: { value: AssetClass; label: string }[] = [
  { value: "equity_in", label: "Indian Stock" },
  { value: "equity_us", label: "US Stock" },
  { value: "mutual_fund", label: "Mutual Fund" },
  { value: "etf", label: "ETF" },
  { value: "crypto", label: "Crypto" },
  { value: "bond", label: "Bond" },
];

export function AddHoldingDialog({
  members,
  defaultClass = "equity_in",
}: {
  members: Member[];
  defaultClass?: AssetClass;
}) {
  return (
    <SubmitDialog
      title="Add holding"
      action={addHolding}
      triggerLabel="Add holding"
    >
      <Field label="Asset class">
        <Select name="asset_class" defaultValue={defaultClass}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ASSET_CLASS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Member">
        <MemberSelect members={members} />
      </Field>
      <Field label="Symbol / Code">
        <Input name="symbol" placeholder="INFY / AAPL / 120503" required />
      </Field>
      <Field label="Name">
        <Input name="name" placeholder="Infosys Ltd" />
      </Field>
      <Field label="Quantity / Units">
        <Input name="quantity" type="number" step="any" required />
      </Field>
      <Field label="Avg cost / unit">
        <Input name="avg_cost" type="number" step="any" required />
      </Field>
      <Field label="Current price (optional)">
        <Input name="current_price" type="number" step="any" />
      </Field>
      <Field label="Sector">
        <Input name="sector" placeholder="IT / Banking" />
      </Field>
      <Field label="Exchange">
        <Input name="exchange" placeholder="NSE / NASDAQ / AMFI" />
      </Field>
      <Field label="Currency">
        <Input name="currency" defaultValue="INR" />
      </Field>
    </SubmitDialog>
  );
}

export function AddFdDialog({ members }: { members: Member[] }) {
  return (
    <SubmitDialog
      title="Add fixed deposit"
      action={addFixedDeposit}
      triggerLabel="Add FD"
    >
      <Field label="Bank">
        <Input name="bank" placeholder="HDFC Bank" required />
      </Field>
      <Field label="Member">
        <MemberSelect members={members} />
      </Field>
      <Field label="Principal">
        <Input name="principal" type="number" step="any" required />
      </Field>
      <Field label="Interest rate (%)">
        <Input name="interest_rate" type="number" step="any" required />
      </Field>
      <Field label="Start date">
        <Input name="start_date" type="date" defaultValue={todayISO()} required />
      </Field>
      <Field label="Maturity date">
        <Input name="maturity_date" type="date" required />
      </Field>
      <Field label="Compounding">
        <Select name="compounding" defaultValue="quarterly">
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="monthly">Monthly</SelectItem>
            <SelectItem value="quarterly">Quarterly</SelectItem>
            <SelectItem value="half_yearly">Half-yearly</SelectItem>
            <SelectItem value="yearly">Yearly</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field label="Payout">
        <Select name="payout" defaultValue="cumulative">
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cumulative">Cumulative</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
            <SelectItem value="quarterly">Quarterly</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </SubmitDialog>
  );
}

export function AddEpfDialog({ members }: { members: Member[] }) {
  return (
    <SubmitDialog title="Add EPF account" action={addEpf} triggerLabel="Add EPF">
      <Field label="Member">
        <MemberSelect members={members} />
      </Field>
      <Field label="Employer">
        <Input name="employer" placeholder="Acme Corp" />
      </Field>
      <Field label="UAN">
        <Input name="uan" placeholder="1001xxxx" />
      </Field>
      <Field label="Interest rate (%)">
        <Input name="interest_rate" type="number" step="any" defaultValue="8.25" />
      </Field>
      <Field label="Employee balance">
        <Input name="employee_balance" type="number" step="any" required />
      </Field>
      <Field label="Employer balance">
        <Input name="employer_balance" type="number" step="any" />
      </Field>
      <Field label="Pension balance">
        <Input name="pension_balance" type="number" step="any" />
      </Field>
      <Field label="Monthly contribution">
        <Input name="monthly_contribution" type="number" step="any" />
      </Field>
    </SubmitDialog>
  );
}

export function AddGoldDialog({ members }: { members: Member[] }) {
  return (
    <SubmitDialog title="Add gold" action={addGold} triggerLabel="Add gold">
      <Field label="Member">
        <MemberSelect members={members} />
      </Field>
      <Field label="Form">
        <Select name="form" defaultValue="physical">
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="physical">Physical</SelectItem>
            <SelectItem value="sgb">Sovereign Gold Bond</SelectItem>
            <SelectItem value="digital">Digital Gold</SelectItem>
            <SelectItem value="etf">Gold ETF</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Field label="Grams">
        <Input name="grams" type="number" step="any" required />
      </Field>
      <Field label="Purity">
        <Input name="purity" defaultValue="24K" />
      </Field>
      <Field label="Total purchase price">
        <Input name="purchase_price" type="number" step="any" required />
      </Field>
      <Field label="Purchase date">
        <Input name="purchase_date" type="date" />
      </Field>
      <Field label="Current price / gram">
        <Input name="current_price_per_gram" type="number" step="any" />
      </Field>
    </SubmitDialog>
  );
}

export function DeleteButton({
  id,
  action,
}: {
  id: string;
  action: (id: string) => Promise<void>;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
      disabled={pending}
      onClick={() => start(() => action(id))}
      title="Delete"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
