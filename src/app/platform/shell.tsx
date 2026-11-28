import type { ReactNode } from "react";
import Link from "next/link";
import { platformLogout } from "./actions";

export function PlatformShell({ children, signedIn = true }: { children: ReactNode; signedIn?: boolean }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3">
          <Link href="/platform" className="text-lg font-semibold">Q-Order Platform</Link>
          {signedIn && (
            <form action={platformLogout}><button className="text-sm text-muted underline">Keluar</button></form>
          )}
        </div>
      </header>
      <div className="mx-auto w-full max-w-4xl px-4 py-6">{children}</div>
    </div>
  );
}
