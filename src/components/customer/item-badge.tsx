import { BADGES, isBadge } from "@/lib/badges";
import { cn } from "@/lib/utils";

/** Label kecil di menu (Terlaris, Baru, Pedas, Vegetarian, Promo). */
export function ItemBadge({ kind, className }: { kind: string | null; className?: string }) {
  if (!isBadge(kind)) return null;
  return <span className={cn("item-badge", className)} data-kind={kind}>{BADGES[kind]}</span>;
}
