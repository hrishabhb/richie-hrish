"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getQuote } from "@/lib/openbb";
import type { AssetClass } from "@/types/database";

function n(v: FormDataEntryValue | null, fallback = 0): number {
  const parsed = parseFloat(String(v ?? ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function s(v: FormDataEntryValue | null): string | null {
  const val = String(v ?? "").trim();
  return val.length ? val : null;
}

export async function addHolding(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("holdings").insert({
    member_id: s(formData.get("member_id")),
    account_id: s(formData.get("account_id")),
    asset_class: String(formData.get("asset_class")) as AssetClass,
    symbol: String(formData.get("symbol")).trim().toUpperCase(),
    name: s(formData.get("name")),
    exchange: s(formData.get("exchange")),
    currency: s(formData.get("currency")) ?? "INR",
    quantity: n(formData.get("quantity")),
    avg_cost: n(formData.get("avg_cost")),
    current_price: formData.get("current_price")
      ? n(formData.get("current_price"))
      : null,
    sector: s(formData.get("sector")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
  revalidatePath("/");
}

export async function deleteHolding(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("holdings").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
}

export async function addFixedDeposit(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("fixed_deposits").insert({
    member_id: s(formData.get("member_id")),
    bank: String(formData.get("bank")).trim(),
    principal: n(formData.get("principal")),
    interest_rate: n(formData.get("interest_rate")),
    start_date: String(formData.get("start_date")),
    maturity_date: String(formData.get("maturity_date")),
    compounding: String(formData.get("compounding") || "quarterly"),
    payout: String(formData.get("payout") || "cumulative"),
    notes: s(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
  revalidatePath("/");
}

export async function deleteFixedDeposit(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("fixed_deposits").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
}

export async function addEpf(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("epf_accounts").insert({
    member_id: s(formData.get("member_id")),
    uan: s(formData.get("uan")),
    employer: s(formData.get("employer")),
    employee_balance: n(formData.get("employee_balance")),
    employer_balance: n(formData.get("employer_balance")),
    pension_balance: n(formData.get("pension_balance")),
    interest_rate: n(formData.get("interest_rate"), 8.25),
    monthly_contribution: n(formData.get("monthly_contribution")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
  revalidatePath("/");
}

export async function deleteEpf(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("epf_accounts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
}

export async function addGold(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("gold_holdings").insert({
    member_id: s(formData.get("member_id")),
    form: String(formData.get("form") || "physical"),
    grams: n(formData.get("grams")),
    purity: s(formData.get("purity")) ?? "24K",
    purchase_price: n(formData.get("purchase_price")),
    purchase_date: s(formData.get("purchase_date")),
    current_price_per_gram: formData.get("current_price_per_gram")
      ? n(formData.get("current_price_per_gram"))
      : null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
  revalidatePath("/");
}

export async function deleteGold(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("gold_holdings").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/assets");
}

/**
 * Refresh current prices for all market-traded holdings using OpenBB.
 * Mutual funds/EPF/FD/gold are skipped (no live equity quote).
 */
export async function refreshPrices() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("holdings")
    .select("id, symbol, asset_class")
    .in("asset_class", ["equity_in", "equity_us", "etf", "crypto"]);

  const holdings = data ?? [];
  let updated = 0;

  for (const h of holdings) {
    const symbol =
      h.asset_class === "equity_in" && !h.symbol.includes(".")
        ? `${h.symbol}.NS` // default Indian equities to NSE on yfinance
        : h.symbol;
    const quote = await getQuote(symbol);
    if (quote?.price) {
      await supabase
        .from("holdings")
        .update({
          current_price: quote.price,
          last_priced_at: new Date().toISOString(),
          ...(quote.name ? { name: quote.name } : {}),
        })
        .eq("id", h.id);
      updated++;
    }
  }

  revalidatePath("/assets");
  revalidatePath("/");
  return { updated, total: holdings.length };
}
