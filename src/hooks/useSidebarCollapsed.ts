"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "admin-sidebar-collapsed";

const listeners = new Set<() => void>();
// Kept in memory too, so the toggle still works where storage throws (some
// private browsing modes); the choice then lasts only until a reload.
let collapsed: boolean | null = null;

function readStorage(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  // Another tab changed the choice.
  function handleStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    collapsed = readStorage();
    listener();
  }
  listeners.add(listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getSnapshot(): boolean {
  if (collapsed === null) collapsed = readStorage();
  return collapsed;
}

// The server cannot see localStorage, so it always renders the expanded
// sidebar; React hydrates with this value and only then switches to the stored
// one, which keeps the server and client markup identical.
function getServerSnapshot(): boolean {
  return false;
}

/** Whether the desktop admin sidebar is collapsed to its icon rail. */
export function useSidebarCollapsed() {
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setCollapsed = useCallback((next: boolean) => {
    collapsed = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Storage unavailable: the in-memory value still applies.
    }
    listeners.forEach((listener) => listener());
  }, []);

  return [value, setCollapsed] as const;
}
