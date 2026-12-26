"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Package,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatTaka, validateEntryInput } from "@/lib/format";
import type { BigExpense } from "@/types/budget";

interface BigExpensesModalProps {
  open: boolean;
  items: BigExpense[];
  loadError: string | null;
  onAdd: (name: string, amount: number) => Promise<void>;
  onUpdate: (id: string, name: string, amount: number) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export function BigExpensesModal({
  open,
  items,
  loadError,
  onAdd,
  onUpdate,
  onDelete,
  onClose,
}: BigExpensesModalProps) {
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

  const [deletingItem, setDeletingItem] = useState<BigExpense | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const addNameInputRef = useRef<HTMLInputElement>(null);
  const editNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setAdding(false);
      setNewName("");
      setNewAmount("");
      setAddError(null);
      setEditingId(null);
      setEditError(null);
      setDeletingItem(null);
    }
  }, [open]);

  useEffect(() => {
    if (adding) addNameInputRef.current?.focus();
  }, [adding]);

  useEffect(() => {
    if (editingId) editNameInputRef.current?.focus();
  }, [editingId]);

  useEffect(() => {
    if (!open || deletingItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !savingAdd && !savingEdit) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, deletingItem, savingAdd, savingEdit, onClose]);

  const totalAmount = useMemo(() => {
    let cents = 0;
    for (const item of items) {
      cents += Math.round(Number(item.amount) * 100);
    }
    return cents / 100;
  }, [items]);

  if (!open) return null;

  const openAddForm = () => {
    setEditingId(null);
    setEditError(null);
    setAdding(true);
    setNewName("");
    setNewAmount("");
    setAddError(null);
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);

    const res = validateEntryInput(newName, newAmount);
    if (!res.valid) {
      setAddError(res.error);
      return;
    }

    setSavingAdd(true);
    try {
      await onAdd(res.name, res.amount);
      setNewName("");
      setNewAmount("");
      setAdding(false);
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : "Could not save big expense."
      );
    } finally {
      setSavingAdd(false);
    }
  };

  const startEdit = (item: BigExpense) => {
    setAdding(false);
    setAddError(null);
    setEditingId(item.id);
    setEditName(item.name);
    setEditAmount(String(item.amount));
    setEditError(null);
  };

  const handleEditSubmit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    setEditError(null);

    const res = validateEntryInput(editName, editAmount);
    if (!res.valid) {
      setEditError(res.error);
      return;
    }

    setSavingEdit(true);
    try {
      await onUpdate(id, res.name, res.amount);
      setEditingId(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Could not update big expense."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeletingBusy(true);
    try {
      await onDelete(deletingItem.id);
      setDeletingItem(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <>
      <div
        className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="big-expenses-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget && !savingAdd && !savingEdit) {
            onClose();
          }
        }}
      >
        <div className="animate-modal-in flex max-h-[90dvh] w-full max-w-lg flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl shadow-black/20 dark:shadow-black/60">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--expense-bg)] text-[var(--expense)]">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="big-expenses-modal-title"
                  className="text-base font-semibold text-[var(--text)]"
                >
                  Big Expenses
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Standalone major purchases outside monthly budgets.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Total Bar + Add Button */}
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg)]/50 px-5 py-3">
            <div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Total ({items.length} {items.length === 1 ? "item" : "items"})
              </div>
              <div className="tabular-nums text-lg font-semibold text-[var(--expense)]">
                {formatTaka(totalAmount)}
              </div>
            </div>
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Big Expense
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto">
            {loadError && (
              <div className="m-4 flex items-start gap-2 rounded-lg border border-[var(--expense-border)] bg-[var(--expense-bg)] px-3.5 py-2.5 text-xs text-[var(--expense)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {loadError} — make sure you ran the{" "}
                  <code className="font-mono">big_expenses</code> SQL in
                  Supabase SQL Editor.
                </span>
              </div>
            )}

            {/* Add Form */}
            {adding && (
              <form
                onSubmit={handleAddSubmit}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !savingAdd) setAdding(false);
                }}
                className="animate-fade-in border-b border-[var(--border)] bg-[var(--surface-subtle)]/60 px-5 py-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor="new-big-expense-name"
                      className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      Item name
                    </label>
                    <input
                      ref={addNameInputRef}
                      id="new-big-expense-name"
                      type="text"
                      value={newName}
                      onChange={(e) => {
                        setNewName(e.target.value);
                        if (addError) setAddError(null);
                      }}
                      placeholder="e.g. Laptop, Smartphone, Bike"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label
                      htmlFor="new-big-expense-amount"
                      className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      Amount (৳)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-[var(--text-muted)]">
                        ৳
                      </span>
                      <input
                        id="new-big-expense-amount"
                        type="text"
                        inputMode="decimal"
                        value={newAmount}
                        onChange={(e) => {
                          setNewAmount(e.target.value);
                          if (addError) setAddError(null);
                        }}
                        placeholder="0"
                        className="tabular-nums w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2 pr-3 pl-7 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                      />
                    </div>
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
                    onClick={() => setAdding(false)}
                    disabled={savingAdd}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAdd}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    {savingAdd && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* Items List */}
            {items.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-[var(--text-muted)]">
                  No big expenses recorded yet.
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Add large purchases here so they don&apos;t make any single
                  month negative. You can optionally subtract them inside
                  Summary.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {items.map((item) => {
                  const isEditing = editingId === item.id;

                  if (isEditing) {
                    return (
                      <li
                        key={item.id}
                        className="bg-[var(--surface-subtle)]/60 px-5 py-3.5"
                      >
                        <form
                          onSubmit={(e) => handleEditSubmit(e, item.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape" && !savingEdit)
                              setEditingId(null);
                          }}
                        >
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                            <div className="sm:col-span-7">
                              <input
                                ref={editNameInputRef}
                                type="text"
                                aria-label="Item name"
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
                                  inputMode="decimal"
                                  aria-label="Amount"
                                  value={editAmount}
                                  onChange={(e) => {
                                    setEditAmount(e.target.value);
                                    if (editError) setEditError(null);
                                  }}
                                  className="tabular-nums w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 pr-3 pl-6 text-sm text-[var(--text)] focus:border-[var(--border-strong)] focus:outline-none"
                                />
                              </div>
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
                              onClick={() => setEditingId(null)}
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

                  return (
                    <li
                      key={item.id}
                      className="group flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--surface-subtle)]/50"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--text)]">
                        {item.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <span className="tabular-nums text-sm font-semibold text-[var(--expense)]">
                          {formatTaka(item.amount)}
                        </span>
                        <div className="flex items-center gap-0.5 sm:opacity-60 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            aria-label={`Edit ${item.name}`}
                            className="rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(item)}
                            aria-label={`Delete ${item.name}`}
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
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3">
            <span className="text-[11px] text-[var(--text-muted)]">
              Not auto-subtracted from monthly budgets or Summary.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        title={
          deletingItem ? `Delete "${deletingItem.name}"?` : "Delete big expense?"
        }
        description={
          deletingItem
            ? `Permanently remove ${deletingItem.name} (${formatTaka(deletingItem.amount)}) from your Big Expenses list?`
            : "Permanently remove this big expense?"
        }
        confirmLabel="Delete"
        loading={deletingBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />
    </>
  );
}
