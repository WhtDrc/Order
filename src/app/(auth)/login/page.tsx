import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth/session";
import { getStoreSettings } from "@/lib/store";
import { requireTenant } from "@/lib/tenant";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk staf" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await requireTenant(); // login hanya ada di alamat toko
  const [staff, store, { next }] = await Promise.all([getStaff(), getStoreSettings(), searchParams]);
  if (staff) redirect("/kasir");

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          {store.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logo_url} alt="" className="size-14 rounded-2xl object-cover" />
          ) : (
            <span className="grid size-14 place-items-center rounded-2xl bg-brand font-display text-2xl font-semibold text-brand-ink">{store.name.slice(0, 1).toUpperCase()}</span>
          )}
          <div>
            <h1 className="text-2xl font-semibold leading-tight">{store.name}</h1>
            <p className="text-muted">Masuk untuk kasir, dapur, dan admin</p>
          </div>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6"><LoginForm next={next} /></div>
      </div>
    </main>
  );
}
