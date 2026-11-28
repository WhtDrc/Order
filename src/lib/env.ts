// NEXT_PUBLIC_* harus dibaca secara literal supaya ikut di-inline ke bundle browser.
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Env ${name} belum diisi. Lihat .env.example`);
  return value;
}

export const env = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
};
