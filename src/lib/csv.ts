import Papa from "papaparse";
import type { TxnSource } from "@/types/database";

export interface ParsedRow {
  txn_date: string; // ISO yyyy-mm-dd
  amount: number; // signed: debit negative, credit positive
  description: string;
  merchant?: string;
  external_id?: string;
  raw: Record<string, string>;
}

export type StatementFormat = "generic" | "bank_statement" | "credit_card";

const DATE_KEYS = ["date", "txn date", "transaction date", "value date", "posting date"];
const DESC_KEYS = ["description", "narration", "particulars", "details", "remarks", "transaction details"];
const DEBIT_KEYS = ["debit", "withdrawal", "withdrawal amt", "dr", "debit amount", "amount debited"];
const CREDIT_KEYS = ["credit", "deposit", "deposit amt", "cr", "credit amount", "amount credited"];
const AMOUNT_KEYS = ["amount", "amt", "transaction amount"];
const REF_KEYS = ["ref no", "reference", "cheque no", "ref", "transaction id", "utr"];

function pick(row: Record<string, string>, keys: string[]): string | undefined {
  const lowerMap = new Map(
    Object.entries(row).map(([k, v]) => [k.toLowerCase().trim(), v]),
  );
  for (const k of keys) {
    const v = lowerMap.get(k);
    if (v !== undefined && v !== "") return v;
  }
  return undefined;
}

function parseNumber(value?: string): number {
  if (!value) return 0;
  const cleaned = value.replace(/[^0-9.\-]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/** Best-effort date parser for common Indian bank statement formats. */
export function parseDate(value?: string): string {
  if (!value) return "";
  const v = value.trim();
  // dd/mm/yyyy or dd-mm-yyyy or dd.mm.yyyy
  const dmy = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (dmy) {
    let [, d, m, y] = dmy;
    if (y.length === 2) y = `20${y}`;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const parsed = new Date(v);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return "";
}

/**
 * Parse CSV text into normalized transaction rows.
 * - bank_statement / generic: positive = credit, negative = debit
 * - credit_card: charges are expenses (negative), payments/refunds positive
 */
export function parseStatementCsv(
  csv: string,
  format: StatementFormat = "generic",
): { rows: ParsedRow[]; errors: string[] } {
  const result = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const errors = result.errors.map((e) => `${e.row}: ${e.message}`);
  const rows: ParsedRow[] = [];

  for (const raw of result.data) {
    const dateStr = parseDate(pick(raw, DATE_KEYS));
    if (!dateStr) continue;

    const description =
      pick(raw, DESC_KEYS) ?? pick(raw, ["merchant", "payee", "name"]) ?? "";

    let amount = 0;
    const debit = parseNumber(pick(raw, DEBIT_KEYS));
    const credit = parseNumber(pick(raw, CREDIT_KEYS));

    if (debit || credit) {
      amount = credit - debit;
    } else {
      // Single signed/unsigned amount column.
      const single = parseNumber(pick(raw, AMOUNT_KEYS));
      amount = single;
      const lower = (pick(raw, ["type", "dr/cr", "transaction type"]) ?? "").toLowerCase();
      if (lower.includes("dr") || lower.includes("debit") || lower.includes("withdraw")) {
        amount = -Math.abs(single);
      } else if (lower.includes("cr") || lower.includes("credit") || lower.includes("deposit")) {
        amount = Math.abs(single);
      }
    }

    if (format === "credit_card") {
      // On a card statement, a positive "amount" is normally a charge (spend).
      // Flip so that spends are negative cash-flow.
      if (!debit && !credit && amount > 0) amount = -amount;
    }

    if (amount === 0 && !description) continue;

    rows.push({
      txn_date: dateStr,
      amount,
      description: description.trim(),
      merchant: extractMerchant(description),
      external_id: pick(raw, REF_KEYS),
      raw,
    });
  }

  return { rows, errors };
}

/** Pull a clean merchant token out of a noisy bank narration. */
export function extractMerchant(description: string): string {
  if (!description) return "";
  // UPI narrations: UPI/merchant/ref/bank...
  const upi = description.match(/UPI[\/-]([A-Za-z0-9 &.]+)/i);
  if (upi) return upi[1].trim().split(/[\/-]/)[0].trim();
  // POS/Card narrations
  const pos = description.match(/(?:POS|CARD)[\/ ]?\d*\s*([A-Za-z0-9 &.]+)/i);
  if (pos) return pos[1].trim();
  return description.split(/[\/\-*]/)[0].trim().slice(0, 60);
}

export const SOURCE_BY_FORMAT: Record<StatementFormat, TxnSource> = {
  generic: "csv",
  bank_statement: "bank_statement",
  credit_card: "credit_card",
};
