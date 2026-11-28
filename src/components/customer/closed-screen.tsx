import { Clock3 } from "lucide-react";
import type { StoreSettings } from "@/lib/store";

export function ClosedScreen({ store, title, message }: { store: StoreSettings; title: string; message: string }) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-lg place-items-center px-6 py-10 text-center">
      <div>
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-champagne/25 text-gold"><Clock3 size={28} /></span>
        <p className="mt-6 text-sm font-bold text-muted">{store.name}</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-muted">{message}</p>
      </div>
    </main>
  );
}
