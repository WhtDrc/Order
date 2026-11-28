// Tes nomor pesanan: banyak pesanan masuk BERSAMAAN di dua toko. Nomor tiap toko harus unik, berurutan dari 1,
// tidak ada yang kembar, dan tidak tercampur antar toko. Memakai 2 toko sementara yang dihapus setelah tes.
//   npx tsx --env-file=.env.local scripts/test-concurrency.ts
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const PER_STORE = 40;

async function main() {
  if (!url || !serviceKey) throw new Error("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local");
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const tag = Math.random().toString(36).slice(2, 8);
  const ids: string[] = [];
  let failed = 0;
  const check = (name: string, ok: boolean, detail = "") => {
    if (!ok) failed += 1;
    console.log(`${ok ? "LOLOS " : "GAGAL "} ${name}${!ok && detail ? `  -> ${detail}` : ""}`);
  };

  try {
    for (const letter of ["a", "b"]) {
      const { data, error } = await admin.from("tenants").insert({ slug: `cc-${letter}-${tag}`, name: `Tes ${letter}` }).select("id").single();
      if (error || !data) throw new Error(`Gagal membuat toko tes: ${error?.message}`);
      ids.push(data.id);
    }

    const started = Date.now();
    // Semua pesanan dari kedua toko dikirim sekaligus (bukan satu-satu).
    const results = await Promise.all(
      ids.flatMap((tenantId) =>
        Array.from({ length: PER_STORE }, async () => {
          const { data, error } = await admin.from("orders")
            .insert({ tenant_id: tenantId, order_type: "takeaway", payment_method: "cash", subtotal: 1000, total: 1000 })
            .select("order_no").single();
          return { tenantId, no: data?.order_no as number | undefined, error: error?.message };
        }),
      ),
    );
    const ms = Date.now() - started;
    check(`${PER_STORE * 2} pesanan masuk bersamaan tanpa error`, results.every((r) => !r.error), results.find((r) => r.error)?.error);

    for (const tenantId of ids) {
      const numbers = results.filter((r) => r.tenantId === tenantId).map((r) => r.no ?? -1).sort((a, b) => a - b);
      const unique = new Set(numbers).size === numbers.length;
      const sequential = numbers.every((n, i) => n === i + 1);
      check(`Toko ${tenantId.slice(0, 8)}: nomor unik (tidak ada yang kembar)`, unique, numbers.join(","));
      check(`Toko ${tenantId.slice(0, 8)}: nomor berurutan dari 1 sampai ${PER_STORE}`, sequential, numbers.join(","));
    }
    console.log(`\nWaktu: ${ms} ms untuk ${PER_STORE * 2} pesanan bersamaan.`);
  } finally {
    for (const id of ids) await admin.from("tenants").delete().eq("id", id); // cascade ke semua data toko tes
  }
  console.log(failed ? "ADA MASALAH pada penomoran." : "Penomoran aman: unik per toko dan tidak tumpang tindih.");
  process.exit(failed ? 1 : 0);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
