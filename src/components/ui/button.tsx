import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-brand text-brand-ink hover:brightness-110",
  gold: "bg-champagne text-[#13201b] hover:brightness-105",
  outline: "border border-line bg-surface text-ink hover:bg-line/40",
  danger: "bg-danger text-white hover:brightness-110",
  ghost: "text-muted hover:bg-line/50",
} as const;

const sizes = { sm: "min-h-10 px-4 text-sm", md: "min-h-12 px-5", lg: "min-h-14 px-6 text-lg" } as const;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; size?: keyof typeof sizes };

export function Button({ variant = "primary", size = "md", className, ...props }: Props) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-bold transition active:scale-[.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        "disabled:pointer-events-none disabled:opacity-50",
        variants[variant], sizes[size], className,
      )}
      {...props}
    />
  );
}
