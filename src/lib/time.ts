// Semua jam toko memakai STORE_TIMEZONE (bukan zona waktu server atau browser). Hanya dipakai di server.
export const STORE_TZ = process.env.STORE_TIMEZONE ?? "Asia/Jakarta";

function offsetMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: STORE_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(date);
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const asUTC = Date.UTC(+m.year, +m.month - 1, +m.day, +m.hour, +m.minute, +m.second);
  return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

/** Nilai input datetime-local ("2026-11-07T21:00") dianggap jam toko, hasilnya ISO UTC. */
export function localToISO(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return new Date(guess - offsetMinutes(new Date(guess)) * 60_000).toISOString();
}

/** Awal hari (00:00 jam toko), `daysAgo` hari ke belakang, dalam ISO UTC. */
export function startOfDayISO(daysAgo = 0): string {
  const now = new Date();
  const off = offsetMinutes(now);
  const local = new Date(now.getTime() + off * 60_000);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - off * 60_000 - daysAgo * 86_400_000).toISOString();
}

export const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: STORE_TZ }).format(new Date(iso));
export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: STORE_TZ }).format(new Date(iso));
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
export const shortDay = (key: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
export const formatClock = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: STORE_TZ }).format(new Date(iso));
