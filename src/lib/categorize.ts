import type { CategoryRule } from "@/types/database";

export interface Categorizable {
  description?: string | null;
  merchant?: string | null;
}

/**
 * Rule-based expense categorizer. Rules are evaluated by ascending priority
 * (lower number wins). Returns the matching category_id or null.
 */
export function categorize(
  txn: Categorizable,
  rules: CategoryRule[],
): string | null {
  const haystack = `${txn.merchant ?? ""} ${txn.description ?? ""}`
    .toLowerCase()
    .trim();
  if (!haystack) return null;

  const ordered = [...rules].sort((a, b) => a.priority - b.priority);
  for (const rule of ordered) {
    try {
      if (rule.is_regex) {
        if (new RegExp(rule.pattern, "i").test(haystack)) return rule.category_id;
      } else if (haystack.includes(rule.pattern.toLowerCase())) {
        return rule.category_id;
      }
    } catch {
      // Ignore malformed regex rules.
    }
  }
  return null;
}

/**
 * Heuristic fallback when no DB rule matches. Maps obvious keywords to the
 * canonical expense category names defined in the seed migration.
 */
const KEYWORD_TO_CATEGORY: Array<[RegExp, string]> = [
  [/swiggy|zomato|restaurant|cafe|food|dine|eat|grocer|bigbasket|blinkit|zepto/i, "Food"],
  [/rent|landlord|lease/i, "Rent"],
  [/uber|ola|rapido|fuel|petrol|diesel|metro|cab|taxi/i, "Transport"],
  [/flight|hotel|irctc|makemytrip|trip|airbnb|indigo|vistara/i, "Travel"],
  [/amazon|flipkart|myntra|ajio|shop|store|mall/i, "Shopping"],
  [/netflix|spotify|prime|hotstar|youtube|subscription|membership/i, "Subscriptions"],
  [/electricity|water|gas|broadband|wifi|jio|airtel|vi |vodafone|bill/i, "Utilities"],
  [/pharmacy|hospital|clinic|doctor|medical|apollo|1mg|pharmeasy/i, "Healthcare"],
  [/insurance|premium|lic|policy/i, "Insurance"],
  [/sip|mutual fund|zerodha|groww|invest|stock/i, "Investments"],
  [/salary|payroll|stipend/i, "Salary"],
  [/dividend/i, "Dividend"],
  [/interest|fd matured/i, "Interest"],
];

export function guessCategoryName(txn: Categorizable): string {
  const haystack = `${txn.merchant ?? ""} ${txn.description ?? ""}`;
  for (const [re, name] of KEYWORD_TO_CATEGORY) {
    if (re.test(haystack)) return name;
  }
  return "Uncategorized";
}
