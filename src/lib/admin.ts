import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
export const int = (fd: FormData, key: string) => {
  const n = Number.parseInt(str(fd, key), 10);
  return Number.isFinite(n) ? n : 0;
};
export const flag = (fd: FormData, key: string) => fd.get(key) === "on";

/** Selesai: segarkan halaman dan kembali dengan pesan sukses. */
export function done(path: string, message: string): never {
  revalidatePath(path);
  redirect(`${path}?ok=${encodeURIComponent(message)}`);
}

/** Gagal: kembali dengan pesan error. */
export function fail(path: string, message: string): never {
  redirect(`${path}?e=${encodeURIComponent(message)}`);
}

const IMAGE_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function uploadImage(
  supabase: SupabaseClient, bucket: "branding" | "menu", file: File, tenantId: string,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const ext = IMAGE_EXT[file.type];
  if (!ext) return { ok: false, error: "Format gambar harus JPG, PNG, atau WebP." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "Ukuran gambar maksimal 2 MB." };
  const path = `${tenantId}/${crypto.randomUUID()}.${ext}`; // folder pertama = toko (dikunci policy storage)
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) return { ok: false, error: "Gagal mengunggah gambar." };
  return { ok: true, url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl };
}
