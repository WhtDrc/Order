import type { ReactNode } from "react";

export const inputCls = "min-h-11 w-full rounded-xl border border-line bg-background px-3 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function PageTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-3xl font-semibold">{title}</h1>
      {hint && <p className="mt-1 text-muted">{hint}</p>}
    </div>
  );
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      {title && <h2 className="mb-3 text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-bold">
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-5 accent-[var(--brand)]" />
      {label}
    </label>
  );
}

export function Notice({ ok, e }: { ok?: string; e?: string }) {
  if (!ok && !e) return null;
  return (
    <p role={e ? "alert" : "status"} className={`mb-4 rounded-2xl px-4 py-3 text-sm font-bold ${e ? "bg-danger/10 text-danger" : "bg-brand/10 text-brand"}`}>
      {e ?? ok}
    </p>
  );
}

export type Search = Promise<{ ok?: string; e?: string }>;
