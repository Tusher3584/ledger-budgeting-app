"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Repeat,
  Trash2,
  X,
} from "lucide-react";
import type { BulkEntryInput, TargetPeriod } from "@/lib/budget-service";
import { MONTH_NAMES, validateEntryInput } from "@/lib/format";
import type { EntryType } from "@/types/budget";

interface ExistingPeriod {
  id: string;
  month: number;
  year: number;
}

interface DraftRow {
  key: string;
  type: EntryType;
  name: string;
  amount: string;
}

interface RepeatEntryModalProps {
  open: boolean;
  existingMonths: ExistingPeriod[];
  onSubmit: (items: BulkEntryInput[], periods: TargetPeriod[]) => Promise<void>;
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

function createEmptyRow(type: EntryType = "expense"): DraftRow {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    name: "",
    amount: "",
  };
}

function periodKey(year: number, month: number): string {
  return `${year}-${month}`;
}

export function RepeatEntryModal({
  open,
  existingMonths,
  onSubmit,
  onClose,
}: RepeatEntryModalProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [rows, setRows] = useState<DraftRow[]>([createEmptyRow("expense")]);
  const [viewYear, setViewYear] = useState<number>(currentYear);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingSet = useMemo(() => {
    const s = new Set<string>();
    for (const m of existingMonths) {
      s.add(periodKey(m.year, m.month));
    }
    return s;
  }, [existingMonths]);

  useEffect(() => {
    if (open) {
      setRows([createEmptyRow("expense")]);
      setViewYear(currentYear);
      // Pre-select existing months if any, otherwise start clean
      const initial = new Set<string>();
      for (const m of existingMonths) {
        initial.add(periodKey(m.year, m.month));
      }
      setSelectedKeys(initial);
      setError(null);
      setSubmitting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  const selectedPeriods = useMemo<TargetPeriod[]>(() => {
    return Array.from(selectedKeys)
      .map((k) => {
        const [y, m] = k.split("-").map(Number);
        return { year: y, month: m };
      })
      .sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));
  }, [selectedKeys]);

  const newMonthsCount = useMemo(() => {
    return selectedPeriods.filter(
      (p) => !existingSet.has(periodKey(p.year, p.month))
    ).length;
  }, [selectedPeriods, existingSet]);

  if (!open) return null;

  const updateRow = (key: string, patch: Partial<DraftRow>) => {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
    if (error) setError(null);
  };

  const addRow = () => {
    const lastType = rows[rows.length - 1]?.type ?? "expense";
    setRows((prev) => [...prev, createEmptyRow(lastType)]);
  };

  const removeRow = (key: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const togglePeriod = (year: number, month: number) => {
    const k = periodKey(year, month);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(k)) {
        next.delete(k);
      } else {
        next.add(k);
      }
      return next;
    });
    if (error) setError(null);
  };

  const selectAllInYear = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (let m = 1; m <= 12; m++) {
        next.add(periodKey(viewYear, m));
      }
      return next;
    });
    if (error) setError(null);
  };

  const selectRemainingInYear = () => {
    const startMonth = viewYear === currentYear ? currentMonth : 1;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (let m = startMonth; m <= 12; m++) {
        next.add(periodKey(viewYear, m));
      }
      return next;
    });
    if (error) setError(null);
  };

  const selectExistingOnly = () => {
    const next = new Set<string>();
    for (const m of existingMonths) {
      next.add(periodKey(m.year, m.month));
    }
    setSelectedKeys(next);
    if (error) setError(null);
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const validatedItems: BulkEntryInput[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const res = validateEntryInput(row.name, row.amount);
      if (!res.valid) {
        setError(
          rows.length > 1 ? `Entry #${i + 1}: ${res.error}` : res.error
        );
        return;
      }
      validatedItems.push({
        type: row.type,
        name: res.name,
        amount: res.amount,
      });
    }

    if (selectedPeriods.length === 0) {
      setError("Please select at least one month.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(validatedItems, selectedPeriods);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not add entries to selected months."
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="repeat-entry-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[90dvh] w-full max-w-xl flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-black/20 dark:shadow-black/60">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[var(--text)]">
              <Repeat className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="repeat-entry-modal-title"
                className="text-base font-semibold text-[var(--text)]"
              >
                Add to Multiple Months
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Add repeating income or expense entries with their amounts across chosen months.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {/* Entries Section */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                  Entries
                </span>
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add another entry
                </button>
              </div>

              <div className="space-y-2.5">
                {rows.map((row, idx) => (
                  <div
                    key={row.key}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)]/60 p-2.5"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
                      {/* Type Toggle */}
                      <div className="flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 sm:col-span-4">
                        <button
                          type="button"
                          onClick={() => updateRow(row.key, { type: "income" })}
                          className={`flex-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
                            row.type === "income"
                              ? "bg-[var(--income-bg)] text-[var(--income)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          Income
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRow(row.key, { type: "expense" })}
                          className={`flex-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
                            row.type === "expense"
                              ? "bg-[var(--expense-bg)] text-[var(--expense)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          Expense
                        </button>
                      </div>

                      {/* Name */}
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          aria-label={`Entry ${idx + 1} name`}
                          value={row.name}
                          onChange={(e) =>
                            updateRow(row.key, { name: e.target.value })
                          }
                          placeholder={
                            row.type === "income"
                              ? "e.g. Salary"
                              : "e.g. Family, Rent"
                          }
                          className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                        />
                      </div>

                      {/* Amount + Delete */}
                      <div className="flex items-center gap-1.5 sm:col-span-4">
                        <div className="relative flex-1">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-[var(--text-muted)]">
                            ৳
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Entry ${idx + 1} amount`}
                            value={row.amount}
                            onChange={(e) =>
                              updateRow(row.key, { amount: e.target.value })
                            }
                            placeholder="0"
                            className="tabular-nums w-full rounded-md border border-[var(--border)] bg-[var(--surface)] py-1.5 pr-2.5 pl-6 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                          />
                        </div>
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(row.key)}
                            aria-label={`Remove entry ${idx + 1}`}
                            className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--expense-bg)] hover:text-[var(--expense)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Months Picker Section */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
                  Select Months ({selectedPeriods.length} selected)
                </span>

                {/* Year Switcher */}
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

              {/* Quick Select Pills */}
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={selectAllInYear}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  All of {viewYear}
                </button>
                <button
                  type="button"
                  onClick={selectRemainingInYear}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                >
                  {viewYear === currentYear
                    ? `${SHORT_MONTHS[currentMonth - 1]}–Dec ${viewYear}`
                    : `Jan–Dec ${viewYear}`}
                </button>
                {existingMonths.length > 0 && (
                  <button
                    type="button"
                    onClick={selectExistingOnly}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                  >
                    Existing ({existingMonths.length})
                  </button>
                )}
                {selectedPeriods.length > 0 && (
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
                  const k = periodKey(viewYear, mNum);
                  const isSelected = selectedKeys.has(k);
                  const exists = existingSet.has(k);

                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => togglePeriod(viewYear, mNum)}
                      aria-pressed={isSelected}
                      title={`${MONTH_NAMES[idx]} ${viewYear}${exists ? " (already created)" : " (will be created)"}`}
                      className={`relative flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
                        isSelected
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)] shadow-xs"
                          : "border-[var(--border)] bg-[var(--bg)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                      }`}
                    >
                      <span>{label}</span>
                      <span className="flex items-center gap-1">
                        {exists && !isSelected && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[var(--income)]"
                            title="Month already exists"
                          />
                        )}
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--income)]" />
                  Green dot = existing month
                </span>
                {newMonthsCount > 0 && (
                  <span>
                    {newMonthsCount}{" "}
                    {newMonthsCount === 1 ? "new month" : "new months"} will be
                    created automatically
                  </span>
                )}
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[var(--expense-border)] bg-[var(--expense-bg)] px-3 py-2 text-xs text-[var(--expense)]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3.5">
            <span className="text-xs text-[var(--text-muted)]">
              {selectedPeriods.length > 0
                ? `${rows.length} ${rows.length === 1 ? "entry" : "entries"} × ${selectedPeriods.length} ${selectedPeriods.length === 1 ? "month" : "months"}`
                : "Select months above"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || selectedPeriods.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Apply to {selectedPeriods.length || 0}{" "}
                {selectedPeriods.length === 1 ? "Month" : "Months"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
