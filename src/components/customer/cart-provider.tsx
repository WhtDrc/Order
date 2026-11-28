"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";

export interface CartLine {
  key: string; itemId: string; name: string; unit: number; qty: number;
  optionIds: string[]; optionNames: string[]; note: string;
}

type Action =
  | { type: "load"; lines: CartLine[] }
  | { type: "add"; line: CartLine }
  | { type: "qty"; key: string; qty: number }
  | { type: "clear" };

function reducer(state: CartLine[], action: Action): CartLine[] {
  switch (action.type) {
    case "load": return action.lines;
    case "add": {
      const existing = state.find((l) => l.key === action.line.key);
      return existing
        ? state.map((l) => (l.key === existing.key ? { ...l, qty: Math.min(50, l.qty + action.line.qty) } : l))
        : [...state, action.line];
    }
    case "qty":
      return action.qty <= 0
        ? state.filter((l) => l.key !== action.key)
        : state.map((l) => (l.key === action.key ? { ...l, qty: Math.min(50, action.qty) } : l));
    case "clear": return [];
  }
}

interface CartValue {
  lines: CartLine[]; count: number; subtotal: number;
  add: (line: CartLine) => void; setQty: (key: string, qty: number) => void; clear: () => void;
}

const CartContext = createContext<CartValue | null>(null);

/** Keranjang disimpan di perangkat (per meja/PO) supaya tidak hilang saat halaman dimuat ulang. */
export function CartProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const [lines, dispatch] = useReducer(reducer, []);
  const [hydrated, setHydrated] = useState(false);
  const storageKey = `qorder.cart.${scope}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) dispatch({ type: "load", lines: JSON.parse(raw) as CartLine[] });
    } catch { /* abaikan data rusak */ }
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(storageKey, JSON.stringify(lines)); } catch { /* penyimpanan penuh/diblokir */ }
  }, [lines, hydrated, storageKey]);

  const add = useCallback((line: CartLine) => dispatch({ type: "add", line }), []);
  const setQty = useCallback((key: string, qty: number) => dispatch({ type: "qty", key, qty }), []);
  const clear = useCallback(() => dispatch({ type: "clear" }), []);

  const value = useMemo<CartValue>(
    () => ({
      lines, add, setQty, clear,
      count: lines.reduce((a, l) => a + l.qty, 0),
      subtotal: lines.reduce((a, l) => a + l.unit * l.qty, 0),
    }),
    [lines, add, setQty, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus dipakai di dalam CartProvider");
  return ctx;
}
