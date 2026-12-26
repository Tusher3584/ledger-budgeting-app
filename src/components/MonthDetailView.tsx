"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CloudOff,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { EntrySection } from "@/components/EntrySection";
import { MonthModal } from "@/components/MonthModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DiscrepancyCard } from "@/components/DiscrepancyCard";
import {
  createEntry,
  deleteEntry,
  deleteMonth,
  fetchMonthById,
  fetchMonthByPeriod,
  fetchMonthsWithTotals,
  updateEntry,
  updateMonth,
} from "@/lib/budget-service";
import {
  calculateMonthTotals,
  formatMonthYear,
  formatTaka,
  isCurrentMonth,
} from "@/lib/format";
import type {
  BudgetEntry,
  BudgetKind,
  BudgetMonthWithTotals,
  EntryType,
} from "@/types/budget";

interface MonthDetailViewProps {
  monthId: string;
  kind?: BudgetKind;
}

export function MonthDetailView({
  monthId,
  kind = "planned",
}: MonthDetailViewProps) {
  const isActual = kind === "actual";
  const dashboardPath = isActual ? "/actual" : "/";

  const router = useRouter();
  const { storageMode, userId } = useAuth();
  const { showToast } = useToast();

  const [monthData, setMonthData] = useState<BudgetMonthWithTotals | null>(
    null
  );
  const [plannedMonth, setPlannedMonth] =
    useState<BudgetMonthWithTotals | null>(null);
  const [allMonths, setAllMonths] = useState<
    Array<{ id: string; month: number; year: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editMonthOpen, setEditMonthOpen] = useState(false);
  const [deleteMonthOpen, setDeleteMonthOpen] = useState(false);
  const [deletingMonth, setDeletingMonth] = useState(false);

  const [deletingEntry, setDeletingEntry] = useState<BudgetEntry | null>(null);
  const [deletingEntryBusy, setDeletingEntryBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const [current, all] = await Promise.all([
        fetchMonthById(storageMode, userId, monthId),
        fetchMonthsWithTotals(storageMode, userId, kind),
      ]);
      setAllMonths(all.map((m) => ({ id: m.id, month: m.month, year: m.year })));
      if (!current) {
        setNotFound(true);
        setMonthData(null);
        setPlannedMonth(null);
      } else {
        setNotFound(false);
        setMonthData(current);
        if (isActual) {
          const matched = await fetchMonthByPeriod(
            storageMode,
            userId,
            "planned",
            current.month,
            current.year
          ).catch(() => null);
          setPlannedMonth(matched);
        } else {
          setPlannedMonth(null);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load monthly budget."
      );
    } finally {
      setLoading(false);
    }
  }, [storageMode, userId, monthId, kind, isActual]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const incomeEntries = useMemo(
    () => monthData?.entries.filter((e) => e.type === "income") ?? [],
    [monthData]
  );

  const expenseEntries = useMemo(
    () => monthData?.entries.filter((e) => e.type === "expense") ?? [],
    [monthData]
  );

  const totals = useMemo(
    () => calculateMonthTotals(monthData?.entries ?? []),
    [monthData]
  );

  const applyEntriesUpdate = useCallback(
    (updater: (prev: BudgetEntry[]) => BudgetEntry[]) => {
      setMonthData((prev) => {
        if (!prev) return prev;
        const nextEntries = updater(prev.entries);
        const nextTotals = calculateMonthTotals(nextEntries);
        return {
          ...prev,
          entries: nextEntries,
          ...nextTotals,
        };
      });
    },
    []
  );

  const handleAddEntry = async (
    type: EntryType,
    name: string,
    amount: number
  ) => {
    if (!userId || !monthData) return;
    const created = await createEntry(
      storageMode,
      userId,
      monthData.id,
      type,
      name,
      amount
    );
    applyEntriesUpdate((prev) => [...prev, created]);
    showToast(
      `Added ${type === "income" ? "income" : "expense"} "${created.name}"`
    );
  };

  const handleUpdateEntry = async (
    id: string,
    name: string,
    amount: number
  ) => {
    if (!userId) return;
    const updated = await updateEntry(storageMode, userId, id, name, amount);
    applyEntriesUpdate((prev) =>
      prev.map((item) => (item.id === id ? updated : item))
    );
    showToast(`Updated "${updated.name}"`);
  };

  const handleConfirmDeleteEntry = async () => {
    if (!userId || !deletingEntry) return;
    setDeletingEntryBusy(true);
    try {
      const name = deletingEntry.name;
      await deleteEntry(storageMode, userId, deletingEntry.id);
      applyEntriesUpdate((prev) =>
        prev.filter((item) => item.id !== deletingEntry.id)
      );
      setDeletingEntry(null);
      showToast(`Deleted "${name}"`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete entry.",
        "error"
      );
    } finally {
      setDeletingEntryBusy(false);
    }
  };

  const handleUpdateMonth = async (month: number, year: number) => {
    if (!userId || !monthData) return;
    const updated = await updateMonth(
      storageMode,
      userId,
      monthData.id,
      month,
      year
    );
    setMonthData((prev) =>
      prev ? { ...prev, month: updated.month, year: updated.year } : prev
    );
    setAllMonths((prev) =>
      prev.map((m) =>
        m.id === updated.id
          ? { ...m, month: updated.month, year: updated.year }
          : m
      )
    );
    setEditMonthOpen(false);
    showToast(`Updated to ${formatMonthYear(month, year)}`);
    if (isActual) {
      const matched = await fetchMonthByPeriod(
        storageMode,
        userId,
        "planned",
        updated.month,
        updated.year
      ).catch(() => null);
      setPlannedMonth(matched);
    }
  };

  const handleConfirmDeleteMonth = async () => {
    if (!userId || !monthData) return;
    setDeletingMonth(true);
    try {
      const label = formatMonthYear(monthData.month, monthData.year);
      await deleteMonth(storageMode, userId, monthData.id);
      showToast(`Deleted ${label}`);
      router.push(dashboardPath);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete month.",
        "error"
      );
      setDeletingMonth(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center px-4">
        <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading monthly budget...</span>
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <h1 className="text-lg font-semibold text-[var(--text)]">
          Budget not found
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          This monthly budget may have been deleted or does not exist.
        </p>
        <Link
          href={dashboardPath}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-text)] hover:bg-[var(--accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </main>
    );
  }

  if (error || !monthData) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-[var(--expense-border)] bg-[var(--expense-bg)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--expense)]">
            {error ?? "Something went wrong."}
          </p>
          <Link
            href="/"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  const label = formatMonthYear(monthData.month, monthData.year);
  const current = isCurrentMonth(monthData.month, monthData.year);
  const isNegativeBalance = totals.remainingBalance < 0;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      {storageMode === "local-preview" && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-amber-300/60 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <CloudOff className="h-3.5 w-3.5 shrink-0" />
          <span>Local Preview — stored in this browser only (not cloud-synced).</span>
        </div>
      )}

      {/* Top Navigation & Title */}
      <div className="mb-6">
        <Link
          href={dashboardPath}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isActual ? "All Actual Months" : "All Planned Months"}
        </Link>

        <div className="mt-2.5 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-[26px]">
              {label}
            </h1>
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
              {isActual ? "Actual" : "Planned"}
            </span>
            {current && (
              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                Current
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditMonthOpen(true)}
              aria-label="Edit month"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteMonthOpen(true)}
              aria-label="Delete month"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--expense-border)] hover:bg-[var(--expense-bg)] hover:text-[var(--expense)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </div>
        </div>
      </div>

      {/* Financial Summary Cards */}
      <section
        aria-label="Monthly summary"
        className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
      >
        {/* Remaining Balance (shown first on mobile for immediate visibility, 3rd on desktop) */}
        <div
          className={`order-1 rounded-xl border p-4 sm:order-3 sm:p-5 ${
            isNegativeBalance
              ? "border-[var(--expense-border)] bg-[var(--expense-bg)]"
              : "border-[var(--border-strong)] bg-[var(--surface)] ring-1 ring-[var(--text)]/5"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Remaining Balance
            </span>
            {isNegativeBalance && (
              <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--expense)]">
                Over budget
              </span>
            )}
          </div>
          <div
            data-testid="summary-remaining"
            className={`tabular-nums mt-1.5 text-2xl font-semibold tracking-tight sm:text-[26px] ${
              isNegativeBalance ? "text-[var(--expense)]" : "text-[var(--text)]"
            }`}
          >
            {formatTaka(totals.remainingBalance)}
          </div>
        </div>

        {/* Total Income */}
        <div className="order-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:order-1 sm:p-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Total Income
          </div>
          <div
            data-testid="summary-income"
            className="tabular-nums mt-1.5 text-2xl font-semibold tracking-tight text-[var(--income)] sm:text-[26px]"
          >
            {formatTaka(totals.totalIncome)}
          </div>
        </div>

        {/* Total Expenses */}
        <div className="order-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:order-2 sm:p-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Total Expenses
          </div>
          <div
            data-testid="summary-expenses"
            className="tabular-nums mt-1.5 text-2xl font-semibold tracking-tight text-[var(--expense)] sm:text-[26px]"
          >
            {formatTaka(totals.totalExpenses)}
          </div>
        </div>
      </section>

      {/* Planned vs Actual Discrepancy (on Actual month pages) */}
      {isActual && (
        <DiscrepancyCard
          actualMonth={monthData}
          plannedMonth={plannedMonth}
        />
      )}

      {/* Income & Expenses Sections */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <EntrySection
          type="income"
          entries={incomeEntries}
          total={totals.totalIncome}
          allowMathHint={isActual}
          onAdd={(name, amount) => handleAddEntry("income", name, amount)}
          onUpdate={handleUpdateEntry}
          onRequestDelete={setDeletingEntry}
        />

        <EntrySection
          type="expense"
          entries={expenseEntries}
          total={totals.totalExpenses}
          allowMathHint={isActual}
          onAdd={(name, amount) => handleAddEntry("expense", name, amount)}
          onUpdate={handleUpdateEntry}
          onRequestDelete={setDeletingEntry}
        />
      </div>

      <MonthModal
        open={editMonthOpen}
        mode="edit"
        initialMonth={monthData.month}
        initialYear={monthData.year}
        editingId={monthData.id}
        existingMonths={allMonths}
        onSubmit={handleUpdateMonth}
        onClose={() => setEditMonthOpen(false)}
      />

      <ConfirmDialog
        open={deleteMonthOpen}
        title={`Delete ${label}?`}
        description="This will permanently delete this monthly budget and all of its income and expense entries. This action cannot be undone."
        confirmLabel="Delete month"
        loading={deletingMonth}
        onConfirm={handleConfirmDeleteMonth}
        onCancel={() => setDeleteMonthOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        title={
          deletingEntry ? `Delete "${deletingEntry.name}"?` : "Delete entry?"
        }
        description={
          deletingEntry
            ? `Remove ${deletingEntry.name} (${formatTaka(deletingEntry.amount)}) from ${label}? Totals will update immediately.`
            : "Remove this entry? Totals will update immediately."
        }
        confirmLabel="Delete"
        loading={deletingEntryBusy}
        onConfirm={handleConfirmDeleteEntry}
        onCancel={() => setDeletingEntry(null)}
      />
    </main>
  );
}
