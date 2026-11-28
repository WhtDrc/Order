import "server-only";

// Cache singkat di memori server untuk data PUBLIK yang sering dibaca (menu, pengaturan toko).
// Tujuannya meringankan database saat ramai: ratusan pelanggan membuka menu yang sama dalam beberapa detik,
// cukup satu query. Permintaan yang datang bersamaan saat cache kosong digabung jadi satu (tidak menyerbu database).
// Hanya hasil yang BERHASIL yang disimpan. Pembuatan pesanan selalu membaca data segar, bukan cache ini.
const store = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

export async function ttlCached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;

  const promise = load()
    .then((value) => {
      if (store.size > 2000) store.clear();
      store.set(key, { at: Date.now(), value });
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}
