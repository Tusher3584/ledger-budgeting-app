"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  CalendarPlus,
  CloudOff,
  Loader2,
  Package,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { MonthModal } from "@/components/MonthModal";
import { RepeatEntryModal } from "@/components/RepeatEntryModal";
import { SummaryModal } from "@/components/SummaryModal";
import { BigExpensesModal } from "@/components/BigExpensesModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  addEntriesToMonths,
  createBigExpense,
  createMonth,
  deleteBigExpense,
  deleteMonth,
  fetchBigExpenses,
  fetchMonthsWithTotals,
  updateBigExpense,
  updateMonth,
  type BulkEntryInput,
  type TargetPeriod,
} from "@/lib/budget-service";
import { formatMonthYear, formatTaka, isCurrentMonth } from "@/lib/format";
import type { BigExpense, BudgetKind, BudgetMonthWithTotals } from "@/types/budget";

interface DashboardViewProps {
  kind?: BudgetKind;
}

export function DashboardView({ kind = "planned" }: DashboardViewProps) {
  const isActual = kind === "actual";
  const detailBasePath = isActual ? "/actual" : "/month";

  const router = useRouter();
  const { storageMode, userId } = useAuth();
  const { showToast } = useToast();

  const [months, setMonths] = useState<BudgetMonthWithTotals[]>([]);
  const [plannedByPeriod, setPlannedByPeriod] = useState<
    Record<string, BudgetMonthWithTotals>
  >({});
  const [bigExpenses, setBigExpenses] = useState<BigExpense[]>([]);
  const [bigExpensesError, setBigExpensesError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [bigExpensesOpen, setBigExpensesOpen] = useState(false);
  const [editingMonth, setEditingMonth] =
    useState<BudgetMonthWithTotals | null>(null);
  const [deletingMonth, setDeletingMonth] =
    useState<BudgetMonthWithTotals | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadMonths = useCallback(async () => {
    if (!userId) return;
    setError(null);
    setBigExpensesError(null);
    try {
      const [monthsData, bigResult, plannedData] = await Promise.all([
        fetchMonthsWithTotals(storageMode, userId, kind),
        fetchBigExpenses(storageMode, userId)
          .then((data) => ({ data, err: null as string | null }))
          .catch((e) => ({
            data: [] as BigExpense[],
            err:
              e instanceof Error
                ? e.message
                : "Could not load big expenses.",
          })),
        isActual
          ? fetchMonthsWithTotals(storageMode, userId, "planned").catch(
              () => [] as BudgetMonthWithTotals[]
            )
          : Promise.resolve([] as BudgetMonthWithTotals[]),
      ]);
      setMonths(monthsData);
      setBigExpenses(bigResult.data);
      setBigExpensesError(bigResult.err);
      if (isActual) {
        const map: Record<string, BudgetMonthWithTotals> = {};
        for (const p of plannedData) {
          map[`${p.year}-${p.month}`] = p;
        }
        setPlannedByPeriod(map);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load monthly budgets."
      );
    } finally {
      setLoading(false);
    }
  }, [storageMode, userId, kind, isActual]);

  useEffect(() => {
    loadMonths();
  }, [loadMonths]);

  const handleCreateMonth = async (month: number, year: number) => {
    if (!userId) return;
    const created = await createMonth(storageMode, userId, month, year, kind);
    setCreateOpen(false);
    showToast(`Created ${formatMonthYear(month, year)}`);
    router.push(`${detailBasePath}/${created.id}`);
  };

  const handleRepeatEntries = async (
    items: BulkEntryInput[],
    periods: TargetPeriod[]
  ) => {
    if (!userId) return;
    const result = await addEntriesToMonths(
      storageMode,
      userId,
      items,
      periods,
      kind
    );
    setRepeatOpen(false);
    const entryLabel = items.length === 1 ? `"${items[0].name}"` : `${items.length} entries`;
    const monthLabel =
      result.monthsAffected === 1
        ? "1 month"
        : `${result.monthsAffected} months`;
    showToast(`Added ${entryLabel} to ${monthLabel}`);
    await loadMonths();
  };

  const handleAddBigExpense = async (name: string, amount: number) => {
    if (!userId) return;
    const created = await createBigExpense(storageMode, userId, name, amount);
    setBigExpenses((prev) => [created, ...prev]);
    setBigExpensesError(null);
    showToast(`Added big expense "${created.name}"`);
  };

  const handleUpdateBigExpense = async (
    id: string,
    name: string,
    amount: number
  ) => {
    if (!userId) return;
    const updated = await updateBigExpense(
      storageMode,
      userId,
      id,
      name,
      amount
    );
    setBigExpenses((prev) =>
      prev.map((item) => (item.id === id ? updated : item))
    );
    showToast(`Updated "${updated.name}"`);
  };

  const handleDeleteBigExpense = async (id: string) => {
    if (!userId) return;
    const target = bigExpenses.find((item) => item.id === id);
    await deleteBigExpense(storageMode, userId, id);
    setBigExpenses((prev) => prev.filter((item) => item.id !== id));
    showToast(target ? `Deleted "${target.name}"` : "Deleted big expense");
  };

  const handleUpdateMonth = async (month: number, year: number) => {
    if (!userId || !editingMonth) return;
    await updateMonth(storageMode, userId, editingMonth.id, month, year);
    setEditingMonth(null);
    showToast(`Updated to ${formatMonthYear(month, year)}`);
    await loadMonths();
  };

  const handleDeleteMonth = async () => {
    if (!userId || !deletingMonth) return;
    setDeleting(true);
    try {
      const label = formatMonthYear(deletingMonth.month, deletingMonth.year);
      await deleteMonth(storageMode, userId, deletingMonth.id);
      setMonths((prev) => prev.filter((m) => m.id !== deletingMonth.id));
      setDeletingMonth(null);
      showToast(`Deleted ${label}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete month.",
        "error"
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-9">
      {storageMode === "local-preview" && (
        <div className="mb-6 flex items-center gap-2.5 rounded-lg border border-amber-300/60 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <CloudOff className="h-4 w-4 shrink-0" />
          <span>
            <strong>Local Preview:</strong> Budgets are saved only in this
            browser. Add Supabase credentials in{" "}
            <code className="font-mono">.env.local</code> to enable cloud sync
            across devices.
          </span>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="flex items-center gap-2.5 text-sm text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading your budgets...</span>
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-[var(--expense-border)] bg-[var(--expense-bg)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--expense)]">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadMonths();
            }}
            className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            Try again
          </button>
        </div>
      ) : months.length === 0 ? (
        <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
          <div className="relative mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            <CalendarPlus className="h-7 w-7 text-[var(--text)]" />
            <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--income)]">
              ৳
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">
            {isActual ? "No actual months yet" : "No monthly budgets yet"}
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
            {isActual
              ? "Track your real daily income and expenses here. Edit any entry with + amount (like 100 + 200) and compare against your Planned budget."
              : "Create your first monthly budget to record income sources, track expenses, and see your remaining balance automatically."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              Create New Month
            </button>
            <button
              type="button"
              onClick={() => setRepeatOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
            >
              <Repeat className="h-4 w-4" />
              Repeat Entry
            </button>
            <button
              type="button"
              onClick={() => setBigExpensesOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
            >
              <Package className="h-4 w-4" />
              Big Expenses
              {bigExpenses.length > 0 && (
                <span className="rounded-full bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  {bigExpenses.length}
                </span>
              )}
            </button>
          </div>
        </section>
      ) : (
        <section>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">
                {isActual ? "Actual Spending" : "Planned Budgets"}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {months.length} {months.length === 1 ? "month" : "months"}{" "}
                recorded
                {isActual ? " · Compare against your planned estimates" : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSummaryOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] sm:flex-none sm:py-2"
              >
                <BarChart3 className="h-4 w-4" />
                Summary
              </button>
              <button
                type="button"
                onClick={() => setBigExpensesOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] sm:flex-none sm:py-2"
              >
                <Package className="h-4 w-4" />
                Big Expenses
                {bigExpenses.length > 0 && (
                  <span className="rounded-full bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {bigExpenses.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRepeatOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] sm:flex-none sm:py-2"
              >
                <Repeat className="h-4 w-4" />
                Repeat Entry
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.99] sm:w-auto sm:py-2"
              >
                <Plus className="h-4 w-4" />
                Create New Month
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {months.map((m) => {
              const current = isCurrentMonth(m.month, m.year);
              const isNegative = m.remainingBalance < 0;
              const matchedPlanned = isActual
                ? plannedByPeriod[`${m.year}-${m.month}`]
                : undefined;
              const remainingDiff = matchedPlanned
                ? Math.round(
                    (m.remainingBalance - matchedPlanned.remainingBalance) * 100
                  ) / 100
                : null;

              return (
                <div
                  key={m.id}
                  className={`group relative flex flex-col rounded-xl border bg-[var(--surface)] transition-all duration-150 hover:border-[var(--border-strong)] hover:shadow-md hover:shadow-black/[0.04] dark:hover:shadow-black/30 ${
                    current
                      ? "border-[var(--border-strong)] ring-1 ring-[var(--text)]/10"
                      : "border-[var(--border)]"
                  }`}
                >
                  <Link
                    href={`${detailBasePath}/${m.id}`}
                    className="flex flex-1 flex-col p-5 focus:outline-none"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold tracking-tight text-[var(--text)]">
                          {formatMonthYear(m.month, m.year)}
                        </h2>
                        {current && (
                          <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            Current
                          </span>
                        )}
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text)]" />
                    </div>

                    <div className="mt-5">
                      <div className="text-xs font-medium text-[var(--text-muted)]">
                        Remaining Balance
                      </div>
                      <div
                        className={`tabular-nums mt-1 text-2xl font-semibold tracking-tight ${
                          isNegative
                            ? "text-[var(--expense)]"
                            : "text-[var(--text)]"
                        }`}
                      >
                        {formatTaka(m.remainingBalance)}
                      </div>
                      {remainingDiff !== null && (
                        <div
                          className={`tabular-nums mt-1 text-[11px] font-medium ${
                            remainingDiff > 0
                              ? "text-[var(--income)]"
                              : remainingDiff < 0
                                ? "text-[var(--expense)]"
                                : "text-[var(--text-muted)]"
                          }`}
                        >
                          vs Planned:{" "}
                          {remainingDiff > 0
                            ? `+${formatTaka(remainingDiff)}`
                            : formatTaka(remainingDiff)}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3.5">
                      <div>
                        <div className="text-[11px] font-medium text-[var(--text-muted)]">
                          Income
                        </div>
                        <div className="tabular-nums mt-0.5 text-sm font-medium text-[var(--income)]">
                          {formatTaka(m.totalIncome)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-[var(--text-muted)]">
                          Expenses
                        </div>
                        <div className="tabular-nums mt-0.5 text-sm font-medium text-[var(--expense)]">
                          {formatTaka(m.totalExpenses)}
                        </div>
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-2.5">
                    <span className="text-xs text-[var(--text-muted)]">
                      {m.entries.length}{" "}
                      {m.entries.length === 1 ? "entry" : "entries"}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingMonth(m)}
                        aria-label={`Edit ${formatMonthYear(m.month, m.year)}`}
                        className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingMonth(m)}
                        aria-label={`Delete ${formatMonthYear(m.month, m.year)}`}
                        className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--expense-bg)] hover:text-[var(--expense)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <MonthModal
        open={createOpen}
        mode="create"
        existingMonths={months}
        onSubmit={handleCreateMonth}
        onClose={() => setCreateOpen(false)}
      />

      <RepeatEntryModal
        open={repeatOpen}
        existingMonths={months}
        onSubmit={handleRepeatEntries}
        onClose={() => setRepeatOpen(false)}
      />

      <SummaryModal
        open={summaryOpen}
        months={months}
        bigExpenses={bigExpenses}
        onClose={() => setSummaryOpen(false)}
      />

      <BigExpensesModal
        open={bigExpensesOpen}
        items={bigExpenses}
        loadError={bigExpensesError}
        onAdd={handleAddBigExpense}
        onUpdate={handleUpdateBigExpense}
        onDelete={handleDeleteBigExpense}
        onClose={() => setBigExpensesOpen(false)}
      />

      <MonthModal
        open={Boolean(editingMonth)}
        mode="edit"
        initialMonth={editingMonth?.month}
        initialYear={editingMonth?.year}
        editingId={editingMonth?.id}
        existingMonths={months}
        onSubmit={handleUpdateMonth}
        onClose={() => setEditingMonth(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingMonth)}
        title={
          deletingMonth
            ? `Delete ${formatMonthYear(deletingMonth.month, deletingMonth.year)}?`
            : "Delete month?"
        }
        description="This will permanently delete this monthly budget and all of its income and expense entries. This action cannot be undone."
        confirmLabel="Delete month"
        loading={deleting}
        onConfirm={handleDeleteMonth}
        onCancel={() => setDeletingMonth(null)}
      />
    </main>
  );
}
