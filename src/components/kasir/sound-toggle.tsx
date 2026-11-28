"use client";

import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { isSoundEnabled, setSoundEnabled } from "@/lib/beep";

export function SoundToggle() {
  const [on, setOn] = useState(isSoundEnabled);
  return (
    <button
      type="button" aria-pressed={on}
      aria-label={on ? "Matikan suara pesanan baru" : "Nyalakan suara pesanan baru"}
      onClick={() => { const next = !on; setSoundEnabled(next); setOn(next); }}
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface-2 px-3 text-sm font-bold text-ink hover:bg-surface-2"
    >
      {on ? <Volume2 size={18} /> : <VolumeX size={18} />}
      <span className="hidden sm:inline">{on ? "Suara aktif" : "Suara mati"}</span>
    </button>
  );
}
