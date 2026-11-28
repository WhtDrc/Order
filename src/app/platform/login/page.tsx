import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { inputCls } from "@/components/admin/ui";
import { isPlatformHost } from "@/lib/tenant";
import { platformLogin } from "../actions";
import { PlatformShell } from "../shell";

export const metadata: Metadata = { title: "Masuk platform" };

export default async function PlatformLoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (!(await isPlatformHost())) notFound();
  const { e } = await searchParams;
  return (
    <PlatformShell signedIn={false}>
      <div className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h1 className="mb-4 text-2xl font-semibold">Masuk admin platform</h1>
        <form action={platformLogin} className="grid gap-3">
          <label className="grid gap-1 text-sm font-bold">Email
            <input name="email" type="email" required autoComplete="username" className={inputCls} />
          </label>
          <label className="grid gap-1 text-sm font-bold">Password
            <input name="password" type="password" required autoComplete="current-password" className={inputCls} />
          </label>
          {e && <p role="alert" className="text-sm font-bold text-danger">Email atau password salah, atau akun ini bukan admin platform.</p>}
          <Button type="submit">Masuk</Button>
        </form>
      </div>
    </PlatformShell>
  );
}
