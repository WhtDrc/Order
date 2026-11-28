import { LogOut } from "lucide-react";
import { logout } from "@/app/(staff)/actions";
import { ROLE_LABEL } from "@/lib/constants";
import type { Staff } from "@/lib/auth/session";
import type { StoreSettings } from "@/lib/store";
import { AdminNav } from "./admin-nav";
import { SoundToggle } from "./sound-toggle";

export function StaffHeader({ store, staff }: { store: StoreSettings; staff: Staff }) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 w-full max-w-[96rem] items-center gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {store.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logo_url} alt="" className="size-10 rounded-xl object-cover" />
          ) : (
            <span className="grid size-10 place-items-center rounded-xl bg-brand font-display text-xl font-semibold text-brand-ink">{store.name.slice(0, 1).toUpperCase()}</span>
          )}
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-lg font-semibold text-ink">{store.name}</p>
            <p className="text-xs text-muted">{ROLE_LABEL[staff.role]} · {staff.full_name}</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <SoundToggle />
          <form action={logout}>
            <button type="submit" aria-label="Keluar" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-surface-2"><LogOut size={18} /></button>
          </form>
        </div>
      </div>
      {staff.role === "owner" && <AdminNav />}
    </header>
  );
}
