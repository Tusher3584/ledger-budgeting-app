"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  evaluateAmountExpression,
  formatTaka,
  hasMathOperator,
  validateEntryInput,
} from "@/lib/format";
import type { BudgetEntry, EntryType } from "@/types/budget";

interface EntrySectionProps {
  type: EntryType;
  entries: BudgetEntry[];
  total: number;
  allowMathHint?: boolean;
  onAdd: (name: string, amount: number) => Promise<void>;
  onUpdate: (id: string, name: string, amount: number) => Promise<void>;
  onRequestDelete: (entry: BudgetEntry) => void;
}

export function EntrySection({
  type,
  entries,
  total,
  allowMathHint = false,
  onAdd,
  onUpdate,
  onRequestDelete,
}: EntrySectionProps) {
  const isIncome = type === "income";

  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const addNameInputRef = useRef<HTMLInputElement>(null);
  const editNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (adding) {
      addNameInputRef.current?.focus();
    }
  }, [adding]);

  useEffect(() => {
    if (editingId) {
      editNameInputRef.current?.focus();
    }
  }, [editingId]);

  const openAddForm = () => {
    setEditingId(null);
    setEditError(null);
    setAdding(true);
    setNewName("");
    setNewAmount("");
    setAddError(null);
  };

  const cancelAddForm = () => {
    setAdding(false);
    setNewName("");
    setNewAmount("");
    setAddError(null);
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);

    const result = validateEntryInput(newName, newAmount);
    if (!result.valid) {
      setAddError(result.error);
      return;
    }

    setSavingAdd(true);
    try {
      await onAdd(result.name, result.amount);
      setNewName("");
      setNewAmount("");
      setAdding(false);
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : "Could not save entry."
      );
    } finally {
      setSavingAdd(false);
    }
  };

  const startEdit = (entry: BudgetEntry) => {
    setAdding(false);
    setAddError(null);
    setEditingId(entry.id);
    setEditName(entry.name);
    setEditAmount(String(entry.amount));
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditAmount("");
    setEditError(null);
  };

  const handleEditSubmit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    setEditError(null);

    const result = validateEntryInput(editName, editAmount);
    if (!result.valid) {
      setEditError(result.error);
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdate(id, result.name, result.amount);
      setEditingId(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Could not update entry."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const addPreview = hasMathOperator(newAmount)
    ? evaluateAmountExpression(newAmount)
    : null;
  const editPreview = hasMathOperator(editAmount)
    ? evaluateAmountExpression(editAmount)
    : null;

  return (
    <section className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              isIncome
                ? "bg-[var(--income-bg)] text-[var(--income)]"
                : "bg-[var(--expense-bg)] text-[var(--expense)]"
            }`}
          >
            {isIncome ? (
              <ArrowDownLeft className="h-4 w-4" />
            ) : (
              <ArrowUpRight className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                {isIncome ? "Income" : "Expenses"}
              </h2>
              <span className="rounded-full bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                {entries.length}
              </span>
            </div>
            <div
              className={`tabular-nums text-xs font-semibold ${
                isIncome ? "text-[var(--income)]" : "text-[var(--expense)]"
              }`}
            >
              {formatTaka(total)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
        >
          <Plus className="h-3.5 w-3.5" />
          {isIncome ? "Add Income" : "Add Expense"}
        </button>
      </div>

      {/* Add Entry Form */}
      {adding && (
        <form
          onSubmit={handleAddSubmit}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !savingAdd) cancelAddForm();
          }}
          className="animate-fade-in border-b border-[var(--border)] bg-[var(--surface-subtle)]/60 p-4 sm:px-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label
                htmlFor={`new-${type}-name`}
                className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
              >
                {isIncome ? "Income source" : "Expense name"}
              </label>
              <input
                ref={addNameInputRef}
                id={`new-${type}-name`}
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (addError) setAddError(null);
                }}
                placeholder={
                  isIncome
                    ? "e.g. Salary, Tuition, Freelancing"
                    : "e.g. Family, Food, Transportation"
                }
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor={`new-${type}-amount`}
                className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
              >
                Amount (৳)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-[var(--text-muted)]">
                  ৳
                </span>
                <input
                  id={`new-${type}-amount`}
                  type="text"
                  inputMode={allowMathHint ? "text" : "decimal"}
                  value={newAmount}
                  onChange={(e) => {
                    setNewAmount(e.target.value);
                    if (addError) setAddError(null);
                  }}
                  placeholder={allowMathHint ? "e.g. 100 + 200" : "0"}
                  className="tabular-nums w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2 pr-3 pl-7 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                />
              </div>
              {addPreview !== null && addPreview > 0 && (
                <div className="tabular-nums mt-1 text-[11px] font-medium text-[var(--income)]">
                  = {formatTaka(addPreview)}
                </div>
              )}
            </div>
          </div>

          {addError && (
            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[var(--expense)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{addError}</span>
            </div>
          )}

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={cancelAddForm}
              disabled={savingAdd}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingAdd}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {savingAdd && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save
            </button>
          </div>
        </form>
      )}

      {/* Entries List */}
      {entries.length === 0 ? (
        <div className="px-4 py-10 text-center sm:px-5">
          <p className="text-sm text-[var(--text-muted)]">
            {isIncome ? "No income entries yet." : "No expense entries yet."}
          </p>
          {!adding && (
            <button
              type="button"
              onClick={openAddForm}
              className="mt-2.5 text-xs font-medium text-[var(--text-secondary)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:underline"
            >
              + {isIncome ? "Add your first income" : "Add your first expense"}
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {entries.map((entry) => {
            const isEditing = editingId === entry.id;

            if (isEditing) {
              const addPreview = hasMathOperator(newAmount)
    ? evaluateAmountExpression(newAmount)
    : null;
  const editPreview = hasMathOperator(editAmount)
    ? evaluateAmountExpression(editAmount)
    : null;

  return (
                <li
                  key={entry.id}
                  className="bg-[var(--surface-subtle)]/60 p-3.5 sm:px-5"
                >
                  <form
                    onSubmit={(e) => handleEditSubmit(e, entry.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && !savingEdit) cancelEdit();
                    }}
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-7">
                        <input
                          ref={editNameInputRef}
                          type="text"
                          aria-label={isIncome ? "Income source" : "Expense name"}
                          value={editName}
                          onChange={(e) => {
                            setEditName(e.target.value);
                            if (editError) setEditError(null);
                          }}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] focus:border-[var(--border-strong)] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <div className="relative">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-[var(--text-muted)]">
                            ৳
                          </span>
                          <input
                            type="text"
                            inputMode="text"
                            aria-label="Amount"
                            value={editAmount}
                            onChange={(e) => {
                              setEditAmount(e.target.value);
                              if (editError) setEditError(null);
                            }}
                            placeholder="e.g. 100 + 200"
                            className="tabular-nums w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 pr-3 pl-6 text-sm text-[var(--text)] focus:border-[var(--border-strong)] focus:outline-none"
                          />
                        </div>
                        {editPreview !== null && editPreview > 0 ? (
                          <div className="tabular-nums mt-1 text-[11px] font-medium text-[var(--income)]">
                            = {formatTaka(editPreview)}
                          </div>
                        ) : (
                          allowMathHint && (
                            <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                              Tip: type <code className="font-mono">+ 200</code> to add
                            </div>
                          )
                        )}
                      </div>
                    </div>

                    {editError && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--expense)]">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{editError}</span>
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
                      >
                        <X className="h-3 w-3" />
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                      >
                        {savingEdit ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Save
                      </button>
                    </div>
                  </form>
                </li>
              );
            }

            const addPreview = hasMathOperator(newAmount)
    ? evaluateAmountExpression(newAmount)
    : null;
  const editPreview = hasMathOperator(editAmount)
    ? evaluateAmountExpression(editAmount)
    : null;

  return (
              <li
                key={entry.id}
                className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-subtle)]/50 sm:px-5"
              >
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text)]">
                  {entry.name}
                </span>

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  <span
                    className={`tabular-nums text-sm font-semibold ${
                      isIncome
                        ? "text-[var(--income)]"
                        : "text-[var(--expense)]"
                    }`}
                  >
                    {formatTaka(entry.amount)}
                  </span>

                  <div className="flex items-center gap-0.5 sm:opacity-60 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      aria-label={`Edit ${entry.name}`}
                      className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(entry)}
                      aria-label={`Delete ${entry.name}`}
                      className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--expense-bg)] hover:text-[var(--expense)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
