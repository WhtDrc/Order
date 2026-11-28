export interface WorkItem { qty: number; prep_minutes: number }

/** Tambahan menit untuk tiap porsi setelah porsi pertama (dapur memasak paralel, tapi tidak gratis). */
export const EXTRA_PER_PORTION = 0.5;

/** Beban kerja dapur satu pesanan (menit): item paling lama + tambahan kecil per porsi lain. */
export function workloadMinutes(items: WorkItem[]): number {
  if (items.length === 0) return 0;
  const longest = Math.max(...items.map((i) => i.prep_minutes));
  const portions = items.reduce((a, i) => a + i.qty, 0);
  return longest + Math.max(0, portions - 1) * EXTRA_PER_PORTION;
}

/**
 * Perkiraan menit sampai siap = beban pesanan ini + antrean di depannya dibagi jumlah slot dapur
 * (berapa pesanan yang bisa dikerjakan bersamaan). Dibulatkan ke atas, minimal 1 menit.
 */
export function estimateMinutes(own: WorkItem[], ahead: WorkItem[][], slots: number): number {
  const queue = ahead.reduce((sum, order) => sum + workloadMinutes(order), 0) / Math.max(1, slots);
  return Math.max(1, Math.ceil(workloadMinutes(own) + queue));
}
