// Hand-written database types mirroring supabase/migrations.
// Regenerate with `supabase gen types typescript` if you prefer.

export type AssetClass =
  | "equity_in"
  | "equity_us"
  | "mutual_fund"
  | "etf"
  | "fixed_deposit"
  | "epf"
  | "gold"
  | "crypto"
  | "bond"
  | "cash"
  | "real_estate"
  | "other";

export type AccountType =
  | "bank"
  | "brokerage"
  | "demat"
  | "wallet"
  | "credit_card"
  | "cash"
  | "retirement"
  | "other";

export type TxnType =
  | "income"
  | "expense"
  | "transfer"
  | "buy"
  | "sell"
  | "dividend"
  | "interest"
  | "fee";

export type TxnSource =
  | "manual"
  | "csv"
  | "bank_statement"
  | "credit_card"
  | "broker"
  | "api";

export type CategoryKind = "expense" | "income";

export type GoalType =
  | "emergency"
  | "education"
  | "vehicle"
  | "retirement"
  | "custom";

export interface Member {
  id: string;
  name: string;
  relation: string | null;
  color: string | null;
  created_at: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  institution: string | null;
  member_id: string | null;
  currency: string;
  account_number_mask: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  parent_id: string | null;
  color: string | null;
  icon: string | null;
  is_system: boolean;
  created_at: string;
}

export interface CategoryRule {
  id: string;
  pattern: string;
  is_regex: boolean;
  category_id: string;
  priority: number;
  created_at: string;
}

export interface Holding {
  id: string;
  member_id: string | null;
  account_id: string | null;
  asset_class: AssetClass;
  symbol: string;
  name: string | null;
  exchange: string | null;
  currency: string;
  quantity: number;
  avg_cost: number;
  current_price: number | null;
  sector: string | null;
  last_priced_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface FixedDeposit {
  id: string;
  member_id: string | null;
  bank: string;
  principal: number;
  interest_rate: number;
  start_date: string;
  maturity_date: string;
  compounding: string;
  payout: string;
  currency: string;
  notes: string | null;
  created_at: string;
}

export interface EpfAccount {
  id: string;
  member_id: string | null;
  uan: string | null;
  employer: string | null;
  employee_balance: number;
  employer_balance: number;
  pension_balance: number;
  interest_rate: number;
  monthly_contribution: number;
  as_of_date: string;
  currency: string;
  created_at: string;
}

export interface GoldHolding {
  id: string;
  member_id: string | null;
  form: string;
  grams: number;
  purity: string | null;
  purchase_price: number;
  purchase_date: string | null;
  current_price_per_gram: number | null;
  currency: string;
  notes: string | null;
  created_at: string;
}

export interface Transaction {
  id: string;
  account_id: string | null;
  member_id: string | null;
  holding_id: string | null;
  txn_date: string;
  type: TxnType;
  amount: number;
  currency: string;
  category_id: string | null;
  description: string | null;
  merchant: string | null;
  counterparty: string | null;
  quantity: number | null;
  price: number | null;
  source: TxnSource;
  external_id: string | null;
  raw: Record<string, unknown> | null;
  created_at: string;
}

export interface Goal {
  id: string;
  name: string;
  type: GoalType;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  monthly_contribution: number;
  expected_return: number;
  priority: number;
  currency: string;
  notes: string | null;
  created_at: string;
}

export interface NetworthSnapshot {
  id: string;
  as_of_date: string;
  total_assets: number;
  total_liabilities: number;
  net_worth: number;
  breakdown: Record<string, number>;
  created_at: string;
}

export interface AiConversation {
  id: string;
  title: string;
  created_at: string;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  context: Record<string, unknown> | null;
  created_at: string;
}

export interface HoldingValue {
  id: string;
  member_id: string | null;
  account_id: string | null;
  asset_class: AssetClass;
  symbol: string;
  name: string | null;
  sector: string | null;
  currency: string;
  quantity: number;
  avg_cost: number;
  current_price: number | null;
  market_value: number;
  invested_value: number;
  unrealized_pnl: number;
}
