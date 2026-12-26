import type { BudgetEntry } from "@/types/budget";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function formatMonthYear(month: number, year: number): string {
  const name = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  return `${name} ${year}`;
}

export function isCurrentMonth(month: number, year: number): boolean {
  const now = new Date();
  return now.getMonth() + 1 === month && now.getFullYear() === year;
}

/**
 * Formats a number in Bangladeshi Taka (৳) with thousands separators.
 * Examples:
 *  12500   -> "৳12,500"
 *  0       -> "৳0"
 *  -1200   -> "-৳1,200"
 *  815.5   -> "৳815.50"
 */
export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const isNegative = rounded < 0;
  const abs = Math.abs(rounded);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);

  return `${isNegative ? "-" : ""}৳${formatted}`;
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateMonthTotals(entries: BudgetEntry[]): {
  totalIncome: number;
  totalExpenses: number;
  remainingBalance: number;
} {
  let incomeCents = 0;
  let expenseCents = 0;

  for (const entry of entries) {
    const cents = Math.round(Number(entry.amount) * 100);
    if (!Number.isFinite(cents)) continue;
    if (entry.type === "income") {
      incomeCents += cents;
    } else if (entry.type === "expense") {
      expenseCents += cents;
    }
  }

  return {
    totalIncome: incomeCents / 100,
    totalExpenses: expenseCents / 100,
    remainingBalance: (incomeCents - expenseCents) / 100,
  };
}

/**
 * Safely evaluates simple addition/subtraction amount expressions like:
 *  "100 + 200" -> 300
 *  "500 - 50 + 25" -> 475
 *  "12,500" -> 12500
 * Returns null if the input is not a valid numeric expression.
 */
export function evaluateAmountExpression(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").replace(/\s+/g, "");
  if (!cleaned) return null;

  // Only allow digits, decimal points, + and -
  if (!/^[0-9.+-]+$/.test(cleaned)) return null;

  const tokens = cleaned.match(/[+-]?[0-9]*\.?[0-9]+/g);
  if (!tokens || tokens.join("") !== cleaned) return null;

  let totalCents = 0;
  for (const token of tokens) {
    const val = Number(token);
    if (!Number.isFinite(val)) return null;
    totalCents += Math.round(val * 100);
  }

  return totalCents / 100;
}

export function hasMathOperator(raw: string): boolean {
  const trimmed = raw.trim();
  // Contains + or - after the first character
  return trimmed.length > 1 && /[+-]/.test(trimmed.slice(1));
}

export function validateEntryInput(
  rawName: string,
  rawAmount: string
):
  | { valid: true; name: string; amount: number }
  | { valid: false; error: string } {
  const name = rawName.trim();
  if (!name) {
    return { valid: false, error: "Please enter a name." };
  }
  if (name.length > 80) {
    return { valid: false, error: "Name must be 80 characters or fewer." };
  }

  if (!rawAmount.trim()) {
    return { valid: false, error: "Please enter an amount." };
  }

  const parsed = evaluateAmountExpression(rawAmount);
  if (parsed === null || !Number.isFinite(parsed) || parsed <= 0) {
    return { valid: false, error: "Amount must be a positive number (e.g. 300 or 100 + 200)." };
  }

  const amount = roundCurrency(parsed);
  if (amount <= 0) {
    return { valid: false, error: "Amount must be greater than zero." };
  }

  if (amount > 999_999_999_999) {
    return { valid: false, error: "Amount is too large." };
  }

  return { valid: true, name, amount };
}
