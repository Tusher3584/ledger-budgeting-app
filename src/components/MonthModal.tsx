"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, Calendar, Loader2, X } from "lucide-react";
import { MONTH_NAMES, formatMonthYear } from "@/lib/format";

interface ExistingPeriod {
  id: string;
  month: number;
  year: number;
}

interface MonthModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialMonth?: number;
  initialYear?: number;
  editingId?: string;
  existingMonths: ExistingPeriod[];
  onSubmit: (month: number, year: number) => Promise<void>;
  onClose: () => void;
}

export function MonthModal({
  open,
  mode,
  initialMonth,
  initialYear,
  editingId,
  existingMonths,
  onSubmit,
  onClose,
}: MonthModalProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const defaultMonth = initialMonth ?? now.getMonth() + 1;
  const defaultYear = initialYear ?? currentYear;

  const [month, setMonth] = useState<number>(defaultMonth);
  const [year, setYear] = useState<number>(defaultYear);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMonth(initialMonth ?? now.getMonth() + 1);
      setYear(initialYear ?? now.getFullYear());
      setError(null);
      setSubmitting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMonth, initialYear]);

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

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    const start = Math.min(currentYear - 5, defaultYear - 2);
    const end = Math.max(currentYear + 5, defaultYear + 2);
    for (let y = end; y >= start; y--) {
      years.push(y);
    }
    return years;
  }, [currentYear, defaultYear]);

  const isDuplicate = useMemo(() => {
    return existingMonths.some(
      (m) => m.id !== editingId && m.month === month && m.year === year
    );
  }, [existingMonths, editingId, month, year]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isDuplicate) {
      setError(`${formatMonthYear(month, year)} already exists.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(month, year);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save monthly budget."
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="month-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl shadow-black/15 sm:p-6 dark:shadow-black/50">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[var(--text)]">
              <Calendar className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="month-modal-title"
                className="text-base font-semibold text-[var(--text)]"
              >
                {mode === "create" ? "Create New Month" : "Edit Month"}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {mode === "create"
                  ? "Select a month and year to start tracking."
                  : "Change the month or year for this budget."}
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="budget-month-select"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Month
              </label>
              <select
                id="budget-month-select"
                value={month}
                onChange={(e) => {
                  setMonth(Number(e.target.value));
                  setError(null);
                }}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)] focus:border-[var(--border-strong)] focus:outline-none"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="budget-year-select"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Year
              </label>
              <select
                id="budget-year-select"
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value));
                  setError(null);
                }}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)] focus:border-[var(--border-strong)] focus:outline-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(isDuplicate || error) && (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--expense-border)] bg-[var(--expense-bg)] px-3 py-2 text-xs text-[var(--expense)]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {error ??
                  `${formatMonthYear(month, year)} already exists. Choose a different month.`}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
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
              disabled={submitting || isDuplicate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {mode === "create" ? "Create" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
