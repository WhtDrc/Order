import type { ReactNode } from "react";
import { StaffHeader } from "@/components/kasir/staff-header";
import { requireStaff } from "@/lib/auth/session";
import { getStoreSettings } from "@/lib/store";

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const [staff, store] = await Promise.all([requireStaff(), getStoreSettings()]);
  return (
    <div className="min-h-dvh">
      <StaffHeader store={store} staff={staff} />
      <div className="mx-auto w-full max-w-[96rem] px-4 pb-28 pt-5 sm:px-6 lg:pb-10">{children}</div>
    </div>
  );
}
