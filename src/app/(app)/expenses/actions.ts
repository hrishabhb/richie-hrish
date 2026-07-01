"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { categorize, guessCategoryName } from "@/lib/categorize";
import type { CategoryRule, Transaction } from "@/types/database";

/**
 * Re-run categorization across all uncategorized expense transactions using
 * the DB rules first, then the keyword heuristic fallback.
 */
export async function recategorizeExpenses(): Promise<{ updated: number }> {
  const supabase = await createClient();

  const [{ data: txnData }, { data: rulesData }, { data: cats }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select("id, description, merchant")
        .is("category_id", null)
        .eq("type", "expense"),
      supabase.from("category_rules").select("*"),
      supabase.from("categories").select("id, name, kind"),
    ]);

  const txns = (txnData ?? []) as Pick<
    Transaction,
    "id" | "description" | "merchant"
  >[];
  const rules = (rulesData ?? []) as CategoryRule[];
  const catByName = new Map(
    (cats ?? [])
      .filter((c) => c.kind === "expense")
      .map((c) => [c.name, c.id]),
  );

  let updated = 0;
  for (const t of txns) {
    let categoryId = categorize(t, rules);
    if (!categoryId) categoryId = catByName.get(guessCategoryName(t)) ?? null;
    if (categoryId) {
      await supabase
        .from("transactions")
        .update({ category_id: categoryId })
        .eq("id", t.id);
      updated++;
    }
  }

  revalidatePath("/expenses");
  revalidatePath("/transactions");
  return { updated };
}
