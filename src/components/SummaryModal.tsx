"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Minus,
  Package,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  MONTH_NAMES,
  formatMonthYear,
  formatTaka,
} from "@/lib/format";
import type { BigExpense, BudgetMonthWithTotals } from "@/types/budget";

interface SummaryModalProps {
  open: boolean;
  months: BudgetMonthWithTotals[];
  bigExpenses: BigExpense[];
  onClose: () => void;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function periodKey(year: number, month: number): string {
  return `${year}-${month}`;
}

export function SummaryModal({
  open,
  months,
  bigExpenses,
  onClose,
}: SummaryModalProps) {
  const now = new Date();
  const currentYear = now.getFullYear();

  const [viewYear, setViewYear] = useState<number>(currentYear);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [subtractedBigIds, setSubtractedBigIds] = useState<Set<string>>(
    new Set()
  );
  const [breakdownTab, setBreakdownTab] = useState<"months" | "items">("months");
  const [copied, setCopied] = useState(false);

  const monthByPeriod = useMemo(() => {
    const map = new Map<string, BudgetMonthWithTotals>();
    for (const m of months) {
      map.set(periodKey(m.year, m.month), m);
    }
    return map;
  }, [months]);

  const sortedChronological = useMemo(() => {
    return [...months].sort((a, b) =>
      a.year !== b.year ? a.year - b.year : a.month - b.month
    );
  }, [months]);

  useEffect(() => {
    if (!open) return;
    // Default year to most recent saved month's year (or current year)
    const defaultYear = months[0]?.year ?? currentYear;
    setViewYear(defaultYear);

    // Pre-select all saved months in that year
    const inDefaultYear = months.filter((m) => m.year === defaultYear);
    const initial = new Set<string>(
      (inDefaultYear.length > 0 ? inDefaultYear : months).map((m) => m.id)
    );
    setSelectedIds(initial);
    setSubtractedBigIds(new Set());
    setBreakdownTab("months");
    setCopied(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const selectedMonths = useMemo(() => {
    return sortedChronological.filter((m) => selectedIds.has(m.id));
  }, [sortedChronological, selectedIds]);

  const subtractedBigExpenses = useMemo(() => {
    return bigExpenses.filter((b) => subtractedBigIds.has(b.id));
  }, [bigExpenses, subtractedBigIds]);

  const allBigExpensesTotal = useMemo(() => {
    let cents = 0;
    for (const b of bigExpenses) {
      cents += Math.round(Number(b.amount) * 100);
    }
    return cents / 100;
  }, [bigExpenses]);

  const summary = useMemo(() => {
    let incomeCents = 0;
    let expenseCents = 0;

    for (const m of selectedMonths) {
      incomeCents += Math.round(m.totalIncome * 100);
      expenseCents += Math.round(m.totalExpenses * 100);
    }

    let bigExpenseCents = 0;
    for (const b of subtractedBigExpenses) {
      bigExpenseCents += Math.round(Number(b.amount) * 100);
    }

    const totalIncome = incomeCents / 100;
    const totalExpenses = expenseCents / 100;
    const remainingBalance = (incomeCents - expenseCents) / 100;
    const subtractedBigTotal = bigExpenseCents / 100;
    const adjustedExpenses = (expenseCents + bigExpenseCents) / 100;
    const adjustedRemaining = (incomeCents - expenseCents - bigExpenseCents) / 100;
    const count = selectedMonths.length;

    const avgIncome = count > 0 ? totalIncome / count : 0;
    const avgExpenses = count > 0 ? totalExpenses / count : 0;
    const avgRemaining = count > 0 ? remainingBalance / count : 0;
    const savingsRate =
      incomeCents > 0
        ? Math.round(
            ((incomeCents - expenseCents - bigExpenseCents) / incomeCents) *
              1000
          ) / 10
        : null;

    let bestSavingsMonth: BudgetMonthWithTotals | null = null;
    let highestExpenseMonth: BudgetMonthWithTotals | null = null;

    if (count >= 2) {
      bestSavingsMonth = selectedMonths[0];
      highestExpenseMonth = selectedMonths[0];
      for (const m of selectedMonths) {
        if (m.remainingBalance > bestSavingsMonth.remainingBalance) {
          bestSavingsMonth = m;
        }
        if (m.totalExpenses > highestExpenseMonth.totalExpenses) {
          highestExpenseMonth = m;
        }
      }
    }

    return {
      totalIncome,
      totalExpenses,
      remainingBalance,
      subtractedBigTotal,
      adjustedExpenses,
      adjustedRemaining,
      avgIncome,
      avgExpenses,
      avgRemaining,
      savingsRate,
      bestSavingsMonth,
      highestExpenseMonth,
    };
  }, [selectedMonths, subtractedBigExpenses]);

  const groupedItems = useMemo(() => {
    const incomeMap = new Map<string, { name: string; cents: number; count: number }>();
    const expenseMap = new Map<string, { name: string; cents: number; count: number }>();

    for (const m of selectedMonths) {
      for (const e of m.entries) {
        const key = e.name.trim().toLowerCase();
        const map = e.type === "income" ? incomeMap : expenseMap;
        const cents = Math.round(Number(e.amount) * 100);
        const existing = map.get(key);
        if (existing) {
          existing.cents += cents;
          existing.count += 1;
        } else {
          map.set(key, { name: e.name.trim(), cents, count: 1 });
        }
      }
    }

    const sortByAmountDesc = (
      a: { cents: number },
      b: { cents: number }
    ) => b.cents - a.cents;

    return {
      income: Array.from(incomeMap.values())
        .sort(sortByAmountDesc)
        .map((x) => ({ name: x.name, total: x.cents / 100, count: x.count })),
      expenses: Array.from(expenseMap.values())
        .sort(sortByAmountDesc)
        .map((x) => ({ name: x.name, total: x.cents / 100, count: x.count })),
    };
  }, [selectedMonths]);

  if (!open) return null;

  const toggleMonthId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAllSaved = () => {
    setSelectedIds(new Set(months.map((m) => m.id)));
  };

  const selectAllInViewYear = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const m of months) {
        if (m.year === viewYear) next.add(m.id);
      }
      return next;
    });
  };

  const selectRecent = (n: number) => {
    // months is already sorted newest first
    setSelectedIds(new Set(months.slice(0, n).map((m) => m.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const toggleBigExpense = (id: string) => {
    setSubtractedBigIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const subtractAllBigExpenses = () => {
    setSubtractedBigIds(new Set(bigExpenses.map((b) => b.id)));
  };

  const undoAllBigExpenses = () => {
    setSubtractedBigIds(new Set());
  };

  const handleCopySummary = async () => {
    if (selectedMonths.length === 0) return;

    const rangeLabel =
      selectedMonths.length === 1
        ? formatMonthYear(selectedMonths[0].month, selectedMonths[0].year)
        : `${formatMonthYear(selectedMonths[0].month, selectedMonths[0].year)} – ${formatMonthYear(
            selectedMonths[selectedMonths.length - 1].month,
            selectedMonths[selectedMonths.length - 1].year
          )} (${selectedMonths.length} months)`;

    const hasBigSubtracted = summary.subtractedBigTotal > 0;

    const lines: string[] = [
      `Ledger Budget Summary — ${rangeLabel}`,
      "----------------------------------------",
      `Total Income:      ${formatTaka(summary.totalIncome)}`,
      `Monthly Expenses:  ${formatTaka(summary.totalExpenses)}`,
    ];

    if (hasBigSubtracted) {
      lines.push(
        `Big Expenses:      −${formatTaka(summary.subtractedBigTotal)}`,
        `Total Expenses:    ${formatTaka(summary.adjustedExpenses)}`,
        `Remaining Balance: ${formatTaka(summary.adjustedRemaining)} (Before big expenses: ${formatTaka(summary.remainingBalance)})`
      );
    } else {
      lines.push(
        `Remaining Balance: ${formatTaka(summary.remainingBalance)}${
          summary.savingsRate !== null ? ` (${summary.savingsRate}% saved)` : ""
        }`
      );
    }

    if (selectedMonths.length > 1) {
      lines.push(
        `Monthly Avg:       Income ${formatTaka(summary.avgIncome)} | Expenses ${formatTaka(summary.avgExpenses)} | Remaining ${formatTaka(summary.avgRemaining)}`
      );
    }

    if (summary.bestSavingsMonth && summary.highestExpenseMonth) {
      lines.push(
        `Best Savings:      ${formatMonthYear(summary.bestSavingsMonth.month, summary.bestSavingsMonth.year)} (${formatTaka(summary.bestSavingsMonth.remainingBalance)})`,
        `Highest Expenses:  ${formatMonthYear(summary.highestExpenseMonth.month, summary.highestExpenseMonth.year)} (${formatTaka(summary.highestExpenseMonth.totalExpenses)})`
      );
    }

    if (hasBigSubtracted) {
      lines.push("", "Subtracted Big Expenses:");
      for (const b of subtractedBigExpenses) {
        lines.push(`- ${b.name}: −${formatTaka(b.amount)}`);
      }
    }

    lines.push("", "Monthly Breakdown:");
    for (const m of selectedMonths) {
      lines.push(
        `- ${formatMonthYear(m.month, m.year)}: Income ${formatTaka(m.totalIncome)} | Expenses ${formatTaka(m.totalExpenses)} | Remaining ${formatTaka(m.remainingBalance)}`
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleExportCsv = () => {
    if (selectedMonths.length === 0) return;

    const escapeCsv = (value: string | number) => {
      const str = String(value);
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const rows: string[] = [
      ["Month", "Income (BDT)", "Expenses (BDT)", "Remaining Balance (BDT)"]
        .map(escapeCsv)
        .join(","),
      ...selectedMonths.map((m) =>
        [
          formatMonthYear(m.month, m.year),
          m.totalIncome,
          m.totalExpenses,
          m.remainingBalance,
        ]
          .map(escapeCsv)
          .join(",")
      ),
      [
        "MONTHS SUBTOTAL",
        summary.totalIncome,
        summary.totalExpenses,
        summary.remainingBalance,
      ]
        .map(escapeCsv)
        .join(","),
    ];

    if (summary.subtractedBigTotal > 0) {
      for (const b of subtractedBigExpenses) {
        rows.push(
          [`Big Expense: ${b.name}`, 0, b.amount, -b.amount]
            .map(escapeCsv)
            .join(",")
        );
      }
      rows.push(
        [
          "FINAL TOTAL (AFTER BIG EXPENSES)",
          summary.totalIncome,
          summary.adjustedExpenses,
          summary.adjustedRemaining,
        ]
          .map(escapeCsv)
          .join(",")
      );
    }

    // Add UTF-8 BOM so Excel opens cleanly
    const csvContent = "\uFEFF" + rows.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const first = selectedMonths[0];
    const last = selectedMonths[selectedMonths.length - 1];
    link.download =
      selectedMonths.length === 1
        ? `ledger-summary-${first.year}-${String(first.month).padStart(2, "0")}.csv`
        : `ledger-summary-${first.year}-${String(first.month).padStart(2, "0")}-to-${last.year}-${String(last.month).padStart(2, "0")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const savedInViewYear = months.filter((m) => m.year === viewYear).length;
  const hasBigSubtracted = summary.subtractedBigTotal > 0;
  const displayedRemaining = hasBigSubtracted
    ? summary.adjustedRemaining
    : summary.remainingBalance;
  const isNegative = displayedRemaining < 0;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-black/20 dark:shadow-black/60">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[var(--text)]">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="summary-modal-title"
                className="text-base font-semibold text-[var(--text)]"
              >
                Budget Summary
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Select months to calculate combined totals, averages, and item breakdowns.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary"
            className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Month Selector */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                Select Months ({selectedMonths.length} of {months.length} selected)
              </span>

              <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => setViewYear((y) => Math.max(2000, y - 1))}
                  aria-label="Previous year"
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-nums min-w-[44px] text-center text-xs font-semibold text-[var(--text)]">
                  {viewYear}
                </span>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => Math.min(2100, y + 1))}
                  aria-label="Next year"
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Quick select controls */}
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={selectAllSaved}
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
              >
                All Saved ({months.length})
              </button>
              {savedInViewYear > 0 && (
                <button
                  type="button"
                  onClick={selectAllInViewYear}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  All in {viewYear} ({savedInViewYear})
                </button>
              )}
              {months.length >= 3 && (
                <button
                  type="button"
                  onClick={() => selectRecent(3)}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  Last 3 Months
                </button>
              )}
              {months.length >= 6 && (
                <button
                  type="button"
                  onClick={() => selectRecent(6)}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  Last 6 Months
                </button>
              )}
              {selectedMonths.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                >
                  Clear
                </button>
              )}
            </div>

            {/* 12-Month Grid */}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {SHORT_MONTHS.map((label, idx) => {
                const mNum = idx + 1;
                const found = monthByPeriod.get(periodKey(viewYear, mNum));
                const isSelected = Boolean(found && selectedIds.has(found.id));

                return (
                  <button
                    key={`${viewYear}-${mNum}`}
                    type="button"
                    disabled={!found}
                    onClick={() => found && toggleMonthId(found.id)}
                    aria-pressed={isSelected}
                    title={
                      found
                        ? `${MONTH_NAMES[idx]} ${viewYear}`
                        : `No budget created for ${MONTH_NAMES[idx]} ${viewYear}`
                    }
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
                      !found
                        ? "cursor-not-allowed border-[var(--border)]/50 bg-[var(--bg)]/30 text-[var(--text-muted)]/40"
                        : isSelected
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)] shadow-xs"
                          : "border-[var(--border)] bg-[var(--bg)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                    }`}
                  >
                    <span>{label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary Totals */}
          {selectedMonths.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
              Select at least one saved month above to view its summary.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 p-4">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Total Income
                  </div>
                  <div className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-[var(--income)]">
                    {formatTaka(summary.totalIncome)}
                  </div>
                  {selectedMonths.length > 1 && (
                    <div className="tabular-nums mt-1 text-[11px] text-[var(--text-muted)]">
                      Avg {formatTaka(summary.avgIncome)} / mo
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 p-4">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Total Expenses
                  </div>
                  <div className="tabular-nums mt-1 text-xl font-semibold tracking-tight text-[var(--expense)]">
                    {formatTaka(
                      hasBigSubtracted
                        ? summary.adjustedExpenses
                        : summary.totalExpenses
                    )}
                  </div>
                  {hasBigSubtracted ? (
                    <div className="tabular-nums mt-1 text-[11px] text-[var(--text-muted)]">
                      Months {formatTaka(summary.totalExpenses)} + Big{" "}
                      {formatTaka(summary.subtractedBigTotal)}
                    </div>
                  ) : (
                    selectedMonths.length > 1 && (
                      <div className="tabular-nums mt-1 text-[11px] text-[var(--text-muted)]">
                        Avg {formatTaka(summary.avgExpenses)} / mo
                      </div>
                    )
                  )}
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    isNegative
                      ? "border-[var(--expense-border)] bg-[var(--expense-bg)]"
                      : "border-[var(--border-strong)] bg-[var(--bg)]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {hasBigSubtracted
                        ? "Remaining (Adjusted)"
                        : "Remaining Balance"}
                    </span>
                    {summary.savingsRate !== null && (
                      <span
                        className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          isNegative
                            ? "bg-[var(--surface)] text-[var(--expense)]"
                            : "bg-[var(--income-bg)] text-[var(--income)]"
                        }`}
                      >
                        {summary.savingsRate > 0 ? "+" : ""}
                        {summary.savingsRate}% saved
                      </span>
                    )}
                  </div>
                  <div
                    className={`tabular-nums mt-1 text-xl font-semibold tracking-tight ${
                      isNegative
                        ? "text-[var(--expense)]"
                        : "text-[var(--text)]"
                    }`}
                  >
                    {formatTaka(displayedRemaining)}
                  </div>
                  {hasBigSubtracted ? (
                    <div className="tabular-nums mt-1 text-[11px] text-[var(--text-muted)]">
                      Before big: {formatTaka(summary.remainingBalance)} (−
                      {formatTaka(summary.subtractedBigTotal)})
                    </div>
                  ) : (
                    selectedMonths.length > 1 && (
                      <div className="tabular-nums mt-1 text-[11px] text-[var(--text-muted)]">
                        Avg {formatTaka(summary.avgRemaining)} / mo
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Optional Big Expenses Subtraction Panel */}
              {bigExpenses.length > 0 && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/40">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <Package className="h-3.5 w-3.5 text-[var(--expense)]" />
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Big Expenses
                      </span>
                      <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                        {hasBigSubtracted
                          ? `−${formatTaka(summary.subtractedBigTotal)} subtracted`
                          : `${formatTaka(allBigExpensesTotal)} not subtracted`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {subtractedBigExpenses.length < bigExpenses.length && (
                        <button
                          type="button"
                          onClick={subtractAllBigExpenses}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                        >
                          <Minus className="h-3 w-3" />
                          Subtract All
                        </button>
                      )}
                      {hasBigSubtracted && (
                        <button
                          type="button"
                          onClick={undoAllBigExpenses}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--expense-border)] bg-[var(--expense-bg)] px-2 py-1 text-[11px] font-medium text-[var(--expense)] transition-colors hover:opacity-85"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Undo All
                        </button>
                      )}
                    </div>
                  </div>

                  <ul className="divide-y divide-[var(--border)]">
                    {bigExpenses.map((item) => {
                      const isSubtracted = subtractedBigIds.has(item.id);
                      return (
                        <li
                          key={item.id}
                          className={`flex items-center justify-between gap-3 px-4 py-2 text-xs transition-colors ${
                            isSubtracted ? "bg-[var(--expense-bg)]/50" : ""
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium text-[var(--text)]">
                              {item.name}
                            </span>
                            {isSubtracted && (
                              <span className="shrink-0 rounded-full bg-[var(--expense-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--expense)]">
                                Subtracted
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <span className="tabular-nums font-semibold text-[var(--expense)]">
                              {formatTaka(item.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleBigExpense(item.id)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                isSubtracted
                                  ? "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--expense-border)] hover:bg-[var(--expense-bg)] hover:text-[var(--expense)]"
                              }`}
                            >
                              {isSubtracted ? (
                                <>
                                  <RotateCcw className="h-3 w-3" />
                                  Undo
                                </>
                              ) : (
                                <>
                                  <Minus className="h-3 w-3" />
                                  Subtract
                                </>
                              )}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Highlights (when 2+ months selected) */}
              {summary.bestSavingsMonth && summary.highestExpenseMonth && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)]/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--income-bg)] text-[var(--income)]">
                        <TrendingUp className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Best Savings Month
                        </div>
                        <div className="truncate text-xs font-semibold text-[var(--text)]">
                          {formatMonthYear(
                            summary.bestSavingsMonth.month,
                            summary.bestSavingsMonth.year
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 text-xs font-semibold ${
                        summary.bestSavingsMonth.remainingBalance < 0
                          ? "text-[var(--expense)]"
                          : "text-[var(--income)]"
                      }`}
                    >
                      {formatTaka(summary.bestSavingsMonth.remainingBalance)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)]/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--expense-bg)] text-[var(--expense)]">
                        <TrendingDown className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Highest Expense Month
                        </div>
                        <div className="truncate text-xs font-semibold text-[var(--text)]">
                          {formatMonthYear(
                            summary.highestExpenseMonth.month,
                            summary.highestExpenseMonth.year
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-xs font-semibold text-[var(--expense)]">
                      {formatTaka(summary.highestExpenseMonth.totalExpenses)}
                    </span>
                  </div>
                </div>
              )}

              {/* Breakdown Section */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/40">
                <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Breakdown
                  </span>
                  <div className="flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setBreakdownTab("months")}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        breakdownTab === "months"
                          ? "bg-[var(--surface-subtle)] text-[var(--text)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      By Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setBreakdownTab("items")}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        breakdownTab === "items"
                          ? "bg-[var(--surface-subtle)] text-[var(--text)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      By Item
                    </button>
                  </div>
                </div>

                {breakdownTab === "months" ? (
                  <div className="divide-y divide-[var(--border)]">
                    {selectedMonths.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                      >
                        <span className="font-medium text-[var(--text)]">
                          {formatMonthYear(m.month, m.year)}
                        </span>
                        <div className="tabular-nums flex items-center gap-3 sm:gap-5">
                          <span className="text-[var(--income)]">
                            +{formatTaka(m.totalIncome)}
                          </span>
                          <span className="text-[var(--expense)]">
                            −{formatTaka(m.totalExpenses)}
                          </span>
                          <span
                            className={`min-w-[80px] text-right font-semibold ${
                              m.remainingBalance < 0
                                ? "text-[var(--expense)]"
                                : "text-[var(--text)]"
                            }`}
                          >
                            {formatTaka(m.remainingBalance)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 divide-y divide-[var(--border)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                    {/* Grouped Income */}
                    <div className="p-3.5">
                      <div className="mb-2 text-[11px] font-semibold tracking-wide text-[var(--income)] uppercase">
                        Income Sources
                      </div>
                      {groupedItems.income.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          No income entries in selected months.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {groupedItems.income.map((item) => (
                            <li
                              key={item.name}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="truncate text-[var(--text)]">
                                {item.name}
                                {item.count > 1 && (
                                  <span className="ml-1 text-[var(--text-muted)]">
                                    ×{item.count}
                                  </span>
                                )}
                              </span>
                              <span className="tabular-nums shrink-0 font-medium text-[var(--income)]">
                                {formatTaka(item.total)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Grouped Expenses */}
                    <div className="p-3.5">
                      <div className="mb-2 text-[11px] font-semibold tracking-wide text-[var(--expense)] uppercase">
                        Expenses
                      </div>
                      {groupedItems.expenses.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          No expense entries in selected months.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {groupedItems.expenses.map((item) => (
                            <li
                              key={item.name}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="truncate text-[var(--text)]">
                                {item.name}
                                {item.count > 1 && (
                                  <span className="ml-1 text-[var(--text-muted)]">
                                    ×{item.count}
                                  </span>
                                )}
                              </span>
                              <span className="tabular-nums shrink-0 font-medium text-[var(--expense)]">
                                {formatTaka(item.total)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              disabled={selectedMonths.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--income)]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={selectedMonths.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
