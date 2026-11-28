"use client";
import { useSyncExternalStore } from "react";

// Satu timer bersama untuk semua kartu; null di server supaya tidak hydration mismatch.
const listeners = new Set<() => void>();
let snapshot = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  snapshot = Date.now();
  timer ??= setInterval(() => {
    snapshot = Date.now();
    listeners.forEach((l) => l());
  }, 30_000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useNow(): number | null {
  return useSyncExternalStore<number | null>(subscribe, () => snapshot, () => null);
}
