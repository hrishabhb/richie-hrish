"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { addGoal, deleteGoal } from "@/app/(app)/goals/actions";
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

const PRESETS: Record<string, { name: string; return: string }> = {
  emergency: { name: "Emergency Fund", return: "6" },
  education: { name: "Masters Education Fund", return: "10" },
  vehicle: { name: "Vehicle Purchase", return: "7" },
  retirement: { name: "Retirement", return: "11" },
  custom: { name: "", return: "10" },
};

export function AddGoalDialog() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("emergency");
  const [pending, start] = useTransition();
  const preset = PRESETS[type];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          Add goal
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add financial goal</DialogTitle>
        </DialogHeader>
        <form
          action={(fd) =>
            start(async () => {
              await addGoal(fd);
              setOpen(false);
            })
          }
          className="grid grid-cols-2 gap-3"
        >
          <Field label="Type">
            <Select name="type" value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="emergency">Emergency fund</SelectItem>
                <SelectItem value="education">Masters education</SelectItem>
                <SelectItem value="vehicle">Vehicle purchase</SelectItem>
                <SelectItem value="retirement">Retirement</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Name">
            <Input name="name" defaultValue={preset.name} key={type} required />
          </Field>
          <Field label="Target amount">
            <Input name="target_amount" type="number" step="any" required />
          </Field>
          <Field label="Current amount">
            <Input name="current_amount" type="number" step="any" defaultValue="0" />
          </Field>
          <Field label="Target date">
            <Input name="target_date" type="date" />
          </Field>
          <Field label="Monthly contribution">
            <Input name="monthly_contribution" type="number" step="any" defaultValue="0" />
          </Field>
          <Field label="Expected return (%)">
            <Input
              name="expected_return"
              type="number"
              step="any"
              defaultValue={preset.return}
              key={`${type}-ret`}
            />
          </Field>
          <Field label="Priority">
            <Input name="priority" type="number" defaultValue="1" />
          </Field>
          <div className="col-span-2 mt-2 flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save goal"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteGoalButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
      disabled={pending}
      onClick={() => start(() => deleteGoal(id))}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
