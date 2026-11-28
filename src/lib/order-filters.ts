import "server-only";
import { dayKey, localToISO } from "@/lib/time";

export const PAGE_SIZE = 25;

export interface OrderFilter { from: string; to: string; status: string; type: string; q: string; page: number }
type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Baca filter dari alamat. Nilai yang tidak valid diganti nilai aman (tidak pernah dipakai mentah di query). */
export function parseFilter(sp: Params): OrderFilter {
  const today = dayKey(new Date().toISOString());
  const to = DATE.test(one(sp.to)) ? one(sp.to) : today;
  const from = DATE.test(one(sp.from)) ? one(sp.from) : addDays(to, -29);
  const status = ["paid", "cancelled", "unpaid", "all"].includes(one(sp.status)) ? one(sp.status) : "paid";
  const type = ["dine_in", "takeaway", "preorder"].includes(one(sp.type)) ? one(sp.type) : "";
  const q = one(sp.q).trim().slice(0, 40);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one(sp.page), 10) || 1));
  return { from, to, status, type, q, page };
}

export const filterQuery = (f: OrderFilter, extra: Record<string, string> = {}) =>
  new URLSearchParams({ from: f.from, to: f.to, status: f.status, type: f.type, q: f.q, ...extra }).toString();

/** Terapkan filter ke query orders. Pencarian memakai eq/ilike biasa (bukan .or dengan teks mentah). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyFilter(query: any, f: OrderFilter): any {
  const start = localToISO(`${f.from}T00:00`);
  const end = localToISO(`${addDays(f.to, 1)}T00:00`);
  let q = query;
  if (start) q = q.gte("created_at", start);
  if (end) q = q.lt("created_at", end);
  if (f.status === "paid") q = q.eq("payment_status", "paid").neq("status", "cancelled");
  else if (f.status === "cancelled") q = q.eq("status", "cancelled");
  else if (f.status === "unpaid") q = q.eq("status", "awaiting_payment");
  if (f.type) q = q.eq("order_type", f.type);
  if (f.q) {
    if (/^\d{1,9}$/.test(f.q)) q = q.eq("order_no", Number(f.q));
    else q = q.ilike("customer_name", `%${f.q.replace(/[%_\\]/g, "")}%`);
  }
  return q;
}
