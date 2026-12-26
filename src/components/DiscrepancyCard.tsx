"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, GitCompareArrows } from "lucide-react";
import { formatMonthYear, formatTaka } from "@/lib/format";
import type { BudgetEntry, BudgetMonthWithTotals } from "@/types/budget";

interface DiscrepancyCardProps {
  actualMonth: BudgetMonthWithTotals;
  plannedMonth: BudgetMonthWithTotals | null;
}

interface ItemComparison {
  name: string;
  planned: number;
  actual: number;
  diff: number; // actual - planned
}

function compareEntriesByName(
  plannedEntries: BudgetEntry[],
  actualEntries: BudgetEntry[]
): ItemComparison[] {
  const map = new Map<
    string,
    { name: string; plannedCents: number; actualCents: number }
  >();

  for (const e of plannedEntries) {
    const key = e.name.trim().toLowerCase();
    const cents = Math.round(Number(e.amount) * 100);
    const existing = map.get(key);
    if (existing) {
      existing.plannedCents += cents;
    } else {
      map.set(key, { name: e.name.trim(), plannedCents: cents, actualCents: 0 });
    }
  }

  for (const e of actualEntries) {
    const key = e.name.trim().toLowerCase();
    const cents = Math.round(Number(e.amount) * 100);
    const existing = map.get(key);
    if (existing) {
      existing.actualCents += cents;
    } else {
      map.set(key, { name: e.name.trim(), plannedCents: 0, actualCents: cents });
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      name: item.name,
      planned: item.plannedCents / 100,
      actual: item.actualCents / 100,
      diff: (item.actualCents - item.plannedCents) / 100,
    }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
}

function formatSignedTaka(amount: number): string {
  if (amount > 0) return `+${formatTaka(amount)}`;
  if (amount < 0) return formatTaka(amount); // already has leading "-"
  return formatTaka(0);
}

export function DiscrepancyCard({
  actualMonth,
  plannedMonth,
}: DiscrepancyCardProps) {
  const [expanded, setExpanded] = useState(false);

  const incomeItems = useMemo(() => {
    if (!plannedMonth) return [];
    return compareEntriesByName(
      plannedMonth.entries.filter((e) => e.type === "income"),
      actualMonth.entries.filter((e) => e.type === "income")
    );
  }, [plannedMonth, actualMonth]);

  const expenseItems = useMemo(() => {
    if (!plannedMonth) return [];
    return compareEntriesByName(
      plannedMonth.entries.filter((e) => e.type === "expense"),
      actualMonth.entries.filter((e) => e.type === "expense")
    );
  }, [plannedMonth, actualMonth]);

  const label = formatMonthYear(actualMonth.month, actualMonth.year);

  if (!plannedMonth) {
    return (
      <section className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/60 px-4 py-3 text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <GitCompareArrows className="h-4 w-4 shrink-0" />
          <span>
            No Planned budget found for <strong>{label}</strong> yet — create one
            in{" "}
            <Link
              href="/"
              className="font-medium text-[var(--text)] underline underline-offset-4"
            >
              Planned
            </Link>{" "}
            to see discrepancies automatically.
          </span>
        </div>
      </section>
    );
  }

  const incomeDiff =
    Math.round((actualMonth.totalIncome - plannedMonth.totalIncome) * 100) / 100;
  const expenseDiff =
    Math.round((actualMonth.totalExpenses - plannedMonth.totalExpenses) * 100) /
    100;
  const remainingDiff =
    Math.round(
      (actualMonth.remainingBalance - plannedMonth.remainingBalance) * 100
    ) / 100;

  return (
    <section className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <GitCompareArrows className="h-4 w-4 text-[var(--text-secondary)]" />
          <h2 className="text-xs font-semibold tracking-wide text-[var(--text)] uppercase">
            Planned vs Actual Discrepancy
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        >
          {expanded ? "Hide item details" : "Item breakdown"}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Summary Discrepancy Strip */}
      <div className="grid grid-cols-1 divide-y divide-[var(--border)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {/* Income Discrepancy */}
        <div className="px-4 py-3 sm:px-5">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            Income vs Plan
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`tabular-nums text-sm font-semibold ${
                incomeDiff > 0
                  ? "text-[var(--income)]"
                  : incomeDiff < 0
                    ? "text-[var(--expense)]"
                    : "text-[var(--text)]"
              }`}
            >
              {formatSignedTaka(incomeDiff)}
            </span>
            <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
              Plan: {formatTaka(plannedMonth.totalIncome)}
            </span>
          </div>
        </div>

        {/* Expense Discrepancy (spending LESS than planned is good/green; spending MORE is bad/red) */}
        <div className="px-4 py-3 sm:px-5">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            Expenses vs Plan
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`tabular-nums text-sm font-semibold ${
                expenseDiff < 0
                  ? "text-[var(--income)]"
                  : expenseDiff > 0
                    ? "text-[var(--expense)]"
                    : "text-[var(--text)]"
              }`}
            >
              {formatSignedTaka(expenseDiff)}
              {expenseDiff > 0
                ? " over"
                : expenseDiff < 0
                  ? " under"
                  : ""}
            </span>
            <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
              Plan: {formatTaka(plannedMonth.totalExpenses)}
            </span>
          </div>
        </div>

        {/* Remaining Balance Discrepancy */}
        <div className="px-4 py-3 sm:px-5">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            Remaining vs Plan
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`tabular-nums text-sm font-semibold ${
                remainingDiff > 0
                  ? "text-[var(--income)]"
                  : remainingDiff < 0
                    ? "text-[var(--expense)]"
                    : "text-[var(--text)]"
              }`}
            >
              {formatSignedTaka(remainingDiff)}
            </span>
            <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
              Plan: {formatTaka(plannedMonth.remainingBalance)}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Item-by-Item Discrepancy */}
      {expanded && (
        <div className="grid grid-cols-1 divide-y divide-[var(--border)] border-t border-[var(--border)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {/* Income Items */}
          <div className="p-4 sm:px-5">
            <div className="mb-2.5 text-[11px] font-semibold tracking-wide text-[var(--income)] uppercase">
              Income Comparison
            </div>
            {incomeItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No income items to compare.</p>
            ) : (
              <div className="space-y-2">
                {incomeItems.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text)]">
                        {item.name}
                      </div>
                      <div className="tabular-nums text-[11px] text-[var(--text-muted)]">
                        Plan {formatTaka(item.planned)} → Actual{" "}
                        {formatTaka(item.actual)}
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 font-semibold ${
                        item.diff > 0
                          ? "text-[var(--income)]"
                          : item.diff < 0
                            ? "text-[var(--expense)]"
                            : "text-[var(--text-muted)]"
                      }`}
                    >
                      {formatSignedTaka(item.diff)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Expense Items */}
          <div className="p-4 sm:px-5">
            <div className="mb-2.5 text-[11px] font-semibold tracking-wide text-[var(--expense)] uppercase">
              Expense Comparison
            </div>
            {expenseItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No expense items to compare.</p>
            ) : (
              <div className="space-y-2">
                {expenseItems.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text)]">
                        {item.name}
                      </div>
                      <div className="tabular-nums text-[11px] text-[var(--text-muted)]">
                        Plan {formatTaka(item.planned)} → Actual{" "}
                        {formatTaka(item.actual)}
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 font-semibold ${
                        item.diff < 0
                          ? "text-[var(--income)]"
                          : item.diff > 0
                            ? "text-[var(--expense)]"
                            : "text-[var(--text-muted)]"
                      }`}
                    >
                      {formatSignedTaka(item.diff)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
