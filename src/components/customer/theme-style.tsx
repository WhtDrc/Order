/**
 * Menerapkan tema toko ke halaman pelanggan. `css` dibuat oleh buildCss() dari nilai yang sudah divalidasi
 * (warna hex dan pilihan dari daftar), bukan teks bebas dari pengguna.
 */
export function ThemeStyle({ css }: { css: string }) {
  if (!css) return null;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
