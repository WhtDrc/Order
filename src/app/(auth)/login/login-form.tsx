"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { login, type LoginState } from "./actions";

const field = "min-h-12 w-full rounded-2xl border border-line bg-background px-4 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="grid gap-1.5 text-sm font-bold">
        Username
        <input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={field} />
      </label>
      <label className="grid gap-1.5 text-sm font-bold">
        Password
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>
      {state.error && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-bold text-danger">{state.error}</p>}
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Memeriksa..." : "Masuk"}</Button>
    </form>
  );
}
