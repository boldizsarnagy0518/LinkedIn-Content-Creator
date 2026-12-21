"use client";

import { useEffect, useState } from "react";
import { readLocal, writeLocal, workspaceKey, isWorkingCopy } from "@/lib/workspace-drafts";

// A duplicated tab inherits sessionStorage. Only a genuine reload may reuse a writer ID.
let writer: string | undefined;
function tabId() {
  if (writer) return writer;
  writer = crypto.randomUUID();
  try {
    const navigation = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    const previous = sessionStorage.getItem("contentops:writer");
    if (navigation?.type === "reload" && previous) writer = previous;
    sessionStorage.setItem("contentops:writer", writer);
  } catch { /* A fresh writer still isolates this window. */ }
  return writer;
}

const volatile = new Map<string, unknown>();
export function draftKeys(account: string) {
  const prefix = workspaceKey(account, "draft:");
  const keys = new Set<string>();
  for (const key of volatile.keys()) {
    if (key.startsWith(prefix)) keys.add(key.split(":tab:")[0]);
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix) && readLocal(key, isWorkingCopy)) keys.add(key.split(":tab:")[0]);
    }
  } catch { /* Memory-only edits are still marked. */ }
  return keys;
}

type Stored<T> = { value: T; stamp: number; key: string };
export function copies<T>(base: string, validate: (v: unknown) => v is T): Stored<T>[] {
  const keys = new Set([base, ...volatile.keys()]);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(base + ":tab:")) keys.add(key);
    }
  } catch { /* The in-memory fallback remains available. */ }
  const found: Stored<T>[] = [];
  for (const key of keys) {
    if (key !== base && !key.startsWith(base + ":tab:")) continue;
    const value = volatile.get(key) ?? readLocal(key, validate);
    if (!validate(value)) continue;
    const stamp = (value as { localTime?: number }).localTime;
    found.push({ key, value, stamp: typeof stamp === "number" ? stamp : 0 });
  }
  return found.sort((a, b) => b.stamp - a.stamp);
}

export function useWorkingCopies<T>(base: string, validate: (v: unknown) => v is T) {
  const key = base + ":tab:" + tabId();
  const [records, setRecords] = useState(() => copies(base, validate));
  const [initial] = useState(() => records.find(r => r.key === key));
  const [stored, setStored] = useState(() => !volatile.has(key));

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (!event.key || event.key === base || event.key.startsWith(base + ":tab:")) setRecords(copies(base, validate));
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [base, key, validate]);

  function persist(value: T | null) {
    const data = value ? { ...value, localTime: Date.now() } : null;
    const ok = writeLocal(key, data);
    if (!ok && data) volatile.set(key, data);
    else volatile.delete(key);
    setStored(ok);
    return ok;
  }

  function remove(record: Stored<T>) {
    // Deletion of another tab's snapshot is always explicit and checks for a newer edit first.
    const latest = copies(base, validate).find(r => r.key === record.key);
    if (latest && JSON.stringify(latest.value) === JSON.stringify(record.value) &&
        window.confirm("Törlöd ezt a helyi példányt? A mentett verziók megmaradnak.")) {
      const now = readLocal(record.key, validate);
      if (JSON.stringify(now) === JSON.stringify(record.value)) writeLocal(record.key, null);
    }
    setRecords(copies(base, validate));
  }

  return { initial, stored, persist, remove, others: records.filter(r => r.key !== key) };
}
export function forgetItem(account: string, id: string) {
  const base = workspaceKey(account, `draft:${id}`);
  for (const key of volatile.keys()) {
    if (key === base || key.startsWith(base + ":tab:")) volatile.delete(key);
  }
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key === base || key.startsWith(base + ":tab:"))) localStorage.removeItem(key);
    }
    const last = workspaceKey(account, "last-open");
    if (localStorage.getItem(last) === JSON.stringify(id)) localStorage.removeItem(last);
    return true;
  } catch { return false; }
}
