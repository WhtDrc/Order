import "server-only";

// Pembatas sederhana per instance server (jendela tetap). Menahan banjir permintaan yang jelas berlebihan.
// Batasnya sengaja longgar karena banyak pelanggan satu kafe memakai Wi-Fi (satu IP) yang sama.
// Pertahanan utamanya tetap di database (anti-iseng per meja dan per nomor WA).
const hits = new Map<string, { start: number; count: number }>();

export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now - entry.start >= windowMs) {
    if (hits.size > 5000) hits.clear();
    hits.set(key, { start: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") ?? "unknown").trim();
}
