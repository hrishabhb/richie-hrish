"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  parseStatementCsv,
  SOURCE_BY_FORMAT,
  type StatementFormat,
} from "@/lib/csv";
import { categorize, guessCategoryName } from "@/lib/categorize";
import type { CategoryRule, TxnType } from "@/types/database";

function n(v: FormDataEntryValue | null, fallback = 0): number {
  const parsed = parseFloat(String(v ?? ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}
function s(v: FormDataEntryValue | null): string | null {
  const val = String(v ?? "").trim();
  return val.length ? val : null;
}

export async function addTransaction(formData: FormData) {
  const supabase = await createClient();
  const type = String(formData.get("type") || "expense") as TxnType;
  let amount = n(formData.get("amount"));
  // Normalize sign: expenses/fees are stored negative, income positive.
  if (type === "expense" || type === "fee") amount = -Math.abs(amount);
  if (type === "income" || type === "dividend" || type === "interest")
    amount = Math.abs(amount);

  const { error } = await supabase.from("transactions").insert({
    account_id: s(formData.get("account_id")),
    member_id: s(formData.get("member_id")),
    txn_date: String(formData.get("txn_date")),
    type,
    amount,
    category_id: s(formData.get("category_id")),
    description: s(formData.get("description")),
    merchant: s(formData.get("merchant")),
    source: "manual",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/transactions");
  revalidatePath("/expenses");
  revalidatePath("/");
}

export async function deleteTransaction(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/transactions");
  revalidatePath("/expenses");
}

export interface ImportResult {
  inserted: number;
  skipped: number;
  parsed: number;
  errors: string[];
}

/**
 * Import a CSV statement (generic / bank / credit card). Auto-categorizes each
 * row, dedupes against existing external_ids and inserts the rest.
 */
export async function importStatement(
  csvText: string,
  accountId: string | null,
  format: StatementFormat,
): Promise<ImportResult> {
  const supabase = await createClient();
  const { rows, errors } = parseStatementCsv(csvText, format);

  if (rows.length === 0) {
    return { inserted: 0, skipped: 0, parsed: 0, errors };
  }

  // Load categorization rules + category name map.
  const [{ data: rulesData }, { data: cats }] = await Promise.all([
    supabase.from("category_rules").select("*"),
    supabase.from("categories").select("id, name, kind"),
  ]);
  const rules = (rulesData ?? []) as CategoryRule[];
  const catByName = new Map(
    (cats ?? []).map((c) => [`${c.name}::${c.kind}`, c.id]),
  );

  const records = rows.map((r) => {
    const type: TxnType = r.amount >= 0 ? "income" : "expense";
    const kind = type === "income" ? "income" : "expense";
    let categoryId = categorize(r, rules);
    if (!categoryId) {
      const name = guessCategoryName(r);
      categoryId = catByName.get(`${name}::${kind}`) ?? null;
    }
    return {
      account_id: accountId,
      txn_date: r.txn_date,
      type,
      amount: r.amount,
      description: r.description,
      merchant: r.merchant ?? null,
      category_id: categoryId,
      source: SOURCE_BY_FORMAT[format],
      external_id: r.external_id ?? null,
      raw: r.raw,
    };
  });

  // Upsert with conflict on (account_id, external_id) so re-imports dedupe.
  const withExternal = records.filter((r) => r.external_id);
  const withoutExternal = records.filter((r) => !r.external_id);

  let inserted = 0;
  let skipped = 0;

  if (withExternal.length) {
    const { data, error } = await supabase
      .from("transactions")
      .upsert(withExternal, {
        onConflict: "account_id,external_id",
        ignoreDuplicates: true,
      })
      .select("id");
    if (error) errors.push(error.message);
    const ins = data?.length ?? 0;
    inserted += ins;
    skipped += withExternal.length - ins;
  }

  if (withoutExternal.length) {
    const { data, error } = await supabase
      .from("transactions")
      .insert(withoutExternal)
      .select("id");
    if (error) errors.push(error.message);
    inserted += data?.length ?? 0;
  }

  revalidatePath("/transactions");
  revalidatePath("/expenses");
  revalidatePath("/");

  return { inserted, skipped, parsed: rows.length, errors };
}
