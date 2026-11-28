/** Normalisasi nomor Indonesia ke format 62xxxxxxxx. Null kalau tidak valid. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  let n: string;
  if (d.startsWith("62")) n = d;
  else if (d.startsWith("0")) n = `62${d.slice(1)}`;
  else if (d.startsWith("8")) n = `62${d}`;
  else return null;
  return n.length >= 10 && n.length <= 15 ? n : null;
}
