export type EntryType = "income" | "expense";
export type BudgetKind = "planned" | "actual";

export interface BudgetEntry {
  id: string;
  month_id: string;
  user_id: string;
  type: EntryType;
  name: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetMonth {
  id: string;
  user_id: string;
  kind: BudgetKind;
  year: number;
  month: number; // 1-12
  created_at: string;
  updated_at: string;
}

export interface BudgetMonthWithTotals extends BudgetMonth {
  entries: BudgetEntry[];
  totalIncome: number;
  totalExpenses: number;
  remainingBalance: number;
}

export interface BigExpense {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export type StorageMode = "supabase" | "local-preview";
