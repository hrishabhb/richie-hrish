"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { GoalType } from "@/types/database";

function n(v: FormDataEntryValue | null, fallback = 0): number {
  const parsed = parseFloat(String(v ?? ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}
function s(v: FormDataEntryValue | null): string | null {
  const val = String(v ?? "").trim();
  return val.length ? val : null;
}

export async function addGoal(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("goals").insert({
    name: String(formData.get("name")).trim(),
    type: String(formData.get("type") || "custom") as GoalType,
    target_amount: n(formData.get("target_amount")),
    current_amount: n(formData.get("current_amount")),
    target_date: s(formData.get("target_date")),
    monthly_contribution: n(formData.get("monthly_contribution")),
    expected_return: n(formData.get("expected_return"), 10),
    priority: n(formData.get("priority"), 1),
    notes: s(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/goals");
  revalidatePath("/");
}

export async function updateGoalProgress(id: string, currentAmount: number) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("goals")
    .update({ current_amount: currentAmount })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/goals");
  revalidatePath("/");
}

export async function deleteGoal(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("goals").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/goals");
}
