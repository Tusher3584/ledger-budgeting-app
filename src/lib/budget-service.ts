import { calculateMonthTotals, formatMonthYear } from "@/lib/format";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  BigExpense,
  BudgetEntry,
  BudgetKind,
  BudgetMonth,
  BudgetMonthWithTotals,
  EntryType,
  StorageMode,
} from "@/types/budget";

const LOCAL_MONTHS_KEY = "ledger_preview_months_v1";
const LOCAL_ENTRIES_KEY = "ledger_preview_entries_v1";
const LOCAL_BIG_EXPENSES_KEY = "ledger_preview_big_expenses_v1";

export class DuplicateMonthError extends Error {
  constructor(month: number, year: number) {
    super(`${formatMonthYear(month, year)} already exists.`);
    this.name = "DuplicateMonthError";
  }
}

function generateLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readLocalMonths(): BudgetMonth[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_MONTHS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((m) => ({ ...m, kind: m.kind === "actual" ? "actual" : "planned" }))
      : [];
  } catch {
    return [];
  }
}

function writeLocalMonths(months: BudgetMonth[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_MONTHS_KEY, JSON.stringify(months));
}

function readLocalEntries(): BudgetEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((e) => ({ ...e, amount: Number(e.amount) }))
      : [];
  } catch {
    return [];
  }
}

function writeLocalEntries(entries: BudgetEntry[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(entries));
}

function sortMonthsDesc<T extends { year: number; month: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return b.month - a.month;
  });
}

function hydrateMonth(
  month: BudgetMonth,
  entries: BudgetEntry[]
): BudgetMonthWithTotals {
  const monthEntries = entries
    .filter((e) => e.month_id === month.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const totals = calculateMonthTotals(monthEntries);
  return {
    ...month,
    entries: monthEntries,
    ...totals,
  };
}

export async function fetchMonthsWithTotals(
  mode: StorageMode,
  userId: string,
  kind: BudgetKind = "planned"
): Promise<BudgetMonthWithTotals[]> {
  if (mode === "local-preview") {
    const months = sortMonthsDesc(
      readLocalMonths().filter((m) => m.kind === kind)
    );
    const entries = readLocalEntries();
    return months.map((m) => hydrateMonth(m, entries));
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const [monthsRes, entriesRes] = await Promise.all([
    supabase
      .from("months")
      .select("*")
      .eq("user_id", userId)
      .eq("kind", kind)
      .order("year", { ascending: false })
      .order("month", { ascending: false }),
    supabase
      .from("entries")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
  ]);

  if (monthsRes.error) throw new Error(monthsRes.error.message);
  if (entriesRes.error) throw new Error(entriesRes.error.message);

  const months = (monthsRes.data ?? []) as BudgetMonth[];
  const entries = ((entriesRes.data ?? []) as BudgetEntry[]).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  return months.map((m) => hydrateMonth(m, entries));
}

export async function fetchMonthByPeriod(
  mode: StorageMode,
  userId: string,
  kind: BudgetKind,
  month: number,
  year: number
): Promise<BudgetMonthWithTotals | null> {
  if (mode === "local-preview") {
    const found = readLocalMonths().find(
      (m) => m.kind === kind && m.month === month && m.year === year
    );
    if (!found) return null;
    const entries = readLocalEntries().filter((e) => e.month_id === found.id);
    return hydrateMonth(found, entries);
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data: monthRow, error: monthErr } = await supabase
    .from("months")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", kind)
    .eq("month", month)
    .eq("year", year)
    .maybeSingle();

  if (monthErr) throw new Error(monthErr.message);
  if (!monthRow) return null;

  const { data: entriesData, error: entriesErr } = await supabase
    .from("entries")
    .select("*")
    .eq("month_id", monthRow.id)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (entriesErr) throw new Error(entriesErr.message);

  const entries = ((entriesData ?? []) as BudgetEntry[]).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  return hydrateMonth(monthRow as BudgetMonth, entries);
}

export async function fetchMonthById(
  mode: StorageMode,
  userId: string,
  monthId: string
): Promise<BudgetMonthWithTotals | null> {
  if (mode === "local-preview") {
    const month = readLocalMonths().find((m) => m.id === monthId);
    if (!month) return null;
    const entries = readLocalEntries().filter((e) => e.month_id === monthId);
    return hydrateMonth(month, entries);
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const [monthRes, entriesRes] = await Promise.all([
    supabase
      .from("months")
      .select("*")
      .eq("id", monthId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("entries")
      .select("*")
      .eq("month_id", monthId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
  ]);

  if (monthRes.error) throw new Error(monthRes.error.message);
  if (entriesRes.error) throw new Error(entriesRes.error.message);
  if (!monthRes.data) return null;

  const entries = ((entriesRes.data ?? []) as BudgetEntry[]).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  return hydrateMonth(monthRes.data as BudgetMonth, entries);
}

export async function createMonth(
  mode: StorageMode,
  userId: string,
  month: number,
  year: number,
  kind: BudgetKind = "planned"
): Promise<BudgetMonth> {
  if (mode === "local-preview") {
    const months = readLocalMonths();
    const exists = months.some(
      (m) => m.kind === kind && m.month === month && m.year === year
    );
    if (exists) {
      throw new DuplicateMonthError(month, year);
    }
    const now = new Date().toISOString();
    const created: BudgetMonth = {
      id: generateLocalId(),
      user_id: userId,
      kind,
      month,
      year,
      created_at: now,
      updated_at: now,
    };
    writeLocalMonths([...months, created]);
    return created;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("months")
    .insert({ user_id: userId, kind, month, year })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new DuplicateMonthError(month, year);
    }
    throw new Error(error.message);
  }

  return data as BudgetMonth;
}

export async function updateMonth(
  mode: StorageMode,
  userId: string,
  monthId: string,
  month: number,
  year: number
): Promise<BudgetMonth> {
  if (mode === "local-preview") {
    const months = readLocalMonths();
    const current = months.find((m) => m.id === monthId);
    if (!current) throw new Error("Month not found.");
    const duplicate = months.some(
      (m) =>
        m.id !== monthId &&
        m.kind === current.kind &&
        m.month === month &&
        m.year === year
    );
    if (duplicate) {
      throw new DuplicateMonthError(month, year);
    }
    const now = new Date().toISOString();
    let updated: BudgetMonth | null = null;
    const next = months.map((m) => {
      if (m.id === monthId) {
        updated = { ...m, month, year, updated_at: now };
        return updated;
      }
      return m;
    });
    if (!updated) throw new Error("Month not found.");
    writeLocalMonths(next);
    return updated;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("months")
    .update({ month, year })
    .eq("id", monthId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new DuplicateMonthError(month, year);
    }
    throw new Error(error.message);
  }

  return data as BudgetMonth;
}

export async function deleteMonth(
  mode: StorageMode,
  userId: string,
  monthId: string
): Promise<void> {
  if (mode === "local-preview") {
    const months = readLocalMonths().filter((m) => m.id !== monthId);
    const entries = readLocalEntries().filter((e) => e.month_id !== monthId);
    writeLocalMonths(months);
    writeLocalEntries(entries);
    return;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase
    .from("months")
    .delete()
    .eq("id", monthId)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

export async function createEntry(
  mode: StorageMode,
  userId: string,
  monthId: string,
  type: EntryType,
  name: string,
  amount: number
): Promise<BudgetEntry> {
  if (mode === "local-preview") {
    const entries = readLocalEntries();
    const now = new Date().toISOString();
    const created: BudgetEntry = {
      id: generateLocalId(),
      month_id: monthId,
      user_id: userId,
      type,
      name,
      amount,
      created_at: now,
      updated_at: now,
    };
    writeLocalEntries([...entries, created]);
    return created;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("entries")
    .insert({
      month_id: monthId,
      user_id: userId,
      type,
      name,
      amount,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as BudgetEntry), amount: Number(data.amount) };
}

export async function updateEntry(
  mode: StorageMode,
  userId: string,
  entryId: string,
  name: string,
  amount: number
): Promise<BudgetEntry> {
  if (mode === "local-preview") {
    const entries = readLocalEntries();
    const now = new Date().toISOString();
    let updated: BudgetEntry | null = null;
    const next = entries.map((e) => {
      if (e.id === entryId) {
        updated = { ...e, name, amount, updated_at: now };
        return updated;
      }
      return e;
    });
    if (!updated) throw new Error("Entry not found.");
    writeLocalEntries(next);
    return updated;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("entries")
    .update({ name, amount })
    .eq("id", entryId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as BudgetEntry), amount: Number(data.amount) };
}

export async function deleteEntry(
  mode: StorageMode,
  userId: string,
  entryId: string
): Promise<void> {
  if (mode === "local-preview") {
    const entries = readLocalEntries().filter((e) => e.id !== entryId);
    writeLocalEntries(entries);
    return;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase
    .from("entries")
    .delete()
    .eq("id", entryId)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

export interface BulkEntryInput {
  type: EntryType;
  name: string;
  amount: number;
}

export interface TargetPeriod {
  month: number;
  year: number;
}

export interface BulkAddResult {
  monthsCreated: number;
  monthsAffected: number;
  entriesAdded: number;
}

export async function addEntriesToMonths(
  mode: StorageMode,
  userId: string,
  items: BulkEntryInput[],
  periods: TargetPeriod[],
  kind: BudgetKind = "planned"
): Promise<BulkAddResult> {
  if (items.length === 0 || periods.length === 0) {
    return { monthsCreated: 0, monthsAffected: 0, entriesAdded: 0 };
  }

  // Deduplicate periods by year-month key
  const uniquePeriodsMap = new Map<string, TargetPeriod>();
  for (const p of periods) {
    uniquePeriodsMap.set(`${p.year}-${p.month}`, p);
  }
  const uniquePeriods = Array.from(uniquePeriodsMap.values());

  if (mode === "local-preview") {
    const existingMonths = readLocalMonths();
    const monthByKey = new Map<string, BudgetMonth>();
    for (const m of existingMonths) {
      if (m.kind === kind) {
        monthByKey.set(`${m.year}-${m.month}`, m);
      }
    }

    const now = new Date().toISOString();
    const createdMonths: BudgetMonth[] = [];
    const targetMonthIds: string[] = [];

    for (const p of uniquePeriods) {
      const key = `${p.year}-${p.month}`;
      let found = monthByKey.get(key);
      if (!found) {
        found = {
          id: generateLocalId(),
          user_id: userId,
          kind,
          year: p.year,
          month: p.month,
          created_at: now,
          updated_at: now,
        };
        createdMonths.push(found);
        monthByKey.set(key, found);
      }
      targetMonthIds.push(found.id);
    }

    if (createdMonths.length > 0) {
      writeLocalMonths([...existingMonths, ...createdMonths]);
    }

    const existingEntries = readLocalEntries();
    const newEntries: BudgetEntry[] = [];
    for (const monthId of targetMonthIds) {
      for (const item of items) {
        newEntries.push({
          id: generateLocalId(),
          month_id: monthId,
          user_id: userId,
          type: item.type,
          name: item.name,
          amount: item.amount,
          created_at: now,
          updated_at: now,
        });
      }
    }

    writeLocalEntries([...existingEntries, ...newEntries]);

    return {
      monthsCreated: createdMonths.length,
      monthsAffected: targetMonthIds.length,
      entriesAdded: newEntries.length,
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data: existingData, error: fetchError } = await supabase
    .from("months")
    .select("*")
    .eq("user_id", userId)
    .eq("kind", kind);

  if (fetchError) throw new Error(fetchError.message);

  const monthByKey = new Map<string, BudgetMonth>();
  for (const m of (existingData ?? []) as BudgetMonth[]) {
    monthByKey.set(`${m.year}-${m.month}`, m);
  }

  const missingPeriods = uniquePeriods.filter(
    (p) => !monthByKey.has(`${p.year}-${p.month}`)
  );

  let monthsCreated = 0;
  if (missingPeriods.length > 0) {
    const { data: insertedMonths, error: insertMonthError } = await supabase
      .from("months")
      .insert(
        missingPeriods.map((p) => ({
          user_id: userId,
          kind,
          year: p.year,
          month: p.month,
        }))
      )
      .select("*");

    if (insertMonthError) throw new Error(insertMonthError.message);

    for (const m of (insertedMonths ?? []) as BudgetMonth[]) {
      monthByKey.set(`${m.year}-${m.month}`, m);
      monthsCreated++;
    }
  }

  const rowsToInsert: Array<{
    month_id: string;
    user_id: string;
    type: EntryType;
    name: string;
    amount: number;
  }> = [];

  for (const p of uniquePeriods) {
    const monthRecord = monthByKey.get(`${p.year}-${p.month}`);
    if (!monthRecord) continue;
    for (const item of items) {
      rowsToInsert.push({
        month_id: monthRecord.id,
        user_id: userId,
        type: item.type,
        name: item.name,
        amount: item.amount,
      });
    }
  }

  if (rowsToInsert.length > 0) {
    const { error: insertEntriesError } = await supabase
      .from("entries")
      .insert(rowsToInsert);

    if (insertEntriesError) throw new Error(insertEntriesError.message);
  }

  return {
    monthsCreated,
    monthsAffected: uniquePeriods.length,
    entriesAdded: rowsToInsert.length,
  };
}

function readLocalBigExpenses(): BigExpense[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_BIG_EXPENSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((e) => ({ ...e, amount: Number(e.amount) }))
      : [];
  } catch {
    return [];
  }
}

function writeLocalBigExpenses(items: BigExpense[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_BIG_EXPENSES_KEY, JSON.stringify(items));
}

export async function fetchBigExpenses(
  mode: StorageMode,
  userId: string
): Promise<BigExpense[]> {
  if (mode === "local-preview") {
    return readLocalBigExpenses().sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("big_expenses")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return ((data ?? []) as BigExpense[]).map((item) => ({
    ...item,
    amount: Number(item.amount),
  }));
}

export async function createBigExpense(
  mode: StorageMode,
  userId: string,
  name: string,
  amount: number
): Promise<BigExpense> {
  if (mode === "local-preview") {
    const items = readLocalBigExpenses();
    const now = new Date().toISOString();
    const created: BigExpense = {
      id: generateLocalId(),
      user_id: userId,
      name,
      amount,
      created_at: now,
      updated_at: now,
    };
    writeLocalBigExpenses([created, ...items]);
    return created;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("big_expenses")
    .insert({ user_id: userId, name, amount })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as BigExpense), amount: Number(data.amount) };
}

export async function updateBigExpense(
  mode: StorageMode,
  userId: string,
  id: string,
  name: string,
  amount: number
): Promise<BigExpense> {
  if (mode === "local-preview") {
    const items = readLocalBigExpenses();
    const now = new Date().toISOString();
    let updated: BigExpense | null = null;
    const next = items.map((item) => {
      if (item.id === id) {
        updated = { ...item, name, amount, updated_at: now };
        return updated;
      }
      return item;
    });
    if (!updated) throw new Error("Big expense not found.");
    writeLocalBigExpenses(next);
    return updated;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("big_expenses")
    .update({ name, amount })
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as BigExpense), amount: Number(data.amount) };
}

export async function deleteBigExpense(
  mode: StorageMode,
  userId: string,
  id: string
): Promise<void> {
  if (mode === "local-preview") {
    const items = readLocalBigExpenses().filter((item) => item.id !== id);
    writeLocalBigExpenses(items);
    return;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase
    .from("big_expenses")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}
