import type { ReactNode } from "react";
import { requireStaff } from "@/lib/auth/session";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireStaff(["owner"]);
  return <div className="mx-auto w-full max-w-5xl">{children}</div>;
}
