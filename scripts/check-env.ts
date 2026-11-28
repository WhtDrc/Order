// npx tsx --env-file=.env.local scripts/check-env.ts
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const show = (k: string) => (k ? `${k.length} karakter, awalan ${k.slice(0, 8)}, akhiran spasi/enter: ${/\s$/.test(k)}` : "KOSONG");
console.log("URL        :", JSON.stringify(url));
console.log("anon key   :", show(anon));
console.log("service key:", show(service));

async function probe(name: string, path: string, key: string) {
  try {
    const res = await fetch(`${url}${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const body = (await res.text()).slice(0, 150);
    console.log(`${name}: HTTP ${res.status}, isi: ${body || "(kosong)"}`);
  } catch (e) {
    console.log(`${name}: gagal terhubung, ${(e as Error).message}`);
  }
}

async function main() {
  await probe("health     ", "/auth/v1/health", anon);
  await probe("admin users", "/auth/v1/admin/users?per_page=1", service);
}
main();