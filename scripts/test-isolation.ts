// Tes isolasi antar toko pada database SUNGGUHAN. Membuat 2 toko sementara, mencoba menerobos dari toko A ke toko B
// lewat API Supabase langsung (seperti penyerang), lalu menghapus semuanya. Aman dijalankan (tidak menyentuh toko asli).
//   npx tsx --env-file=.env.local scripts/test-isolation.ts
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const opts = { auth: { autoRefreshToken: false, persistSession: false } };

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) passed += 1; else failed += 1;
  console.log(`${ok ? "LOLOS " : "BOCOR "} ${name}${!ok && detail ? `  -> ${detail}` : ""}`);
}

async function main() {
  if (!url || !anonKey || !serviceKey) throw new Error("Isi NEXT_PUBLIC_SUPABASE_URL, ..._ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY di .env.local");
  const admin = createClient(url, serviceKey, opts);
  const tag = Math.random().toString(36).slice(2, 8);
  const password = `Tes-${tag}-12345`;
  const made: { tenantIds: string[]; userIds: string[] } = { tenantIds: [], userIds: [] };

  async function makeStore(letter: "a" | "b") {
    const slug = `iso-${letter}-${tag}`;
    const { data: t, error } = await admin.from("tenants").insert({ slug, name: `Tes ${letter.toUpperCase()}` }).select("id").single();
    if (error || !t) throw new Error(`Gagal membuat toko tes: ${error?.message}`);
    made.tenantIds.push(t.id);
    await admin.from("store_settings").insert({ tenant_id: t.id, name: `Tes ${letter}` });
    const email = `owner@${slug}.qorder.internal`;
    const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (ue || !u.user) throw new Error(`Gagal membuat user tes: ${ue?.message}`);
    made.userIds.push(u.user.id);
    await admin.from("profiles").insert({ id: u.user.id, tenant_id: t.id, username: "owner", full_name: "Owner Tes", role: "owner" });
    const { data: item } = await admin.from("menu_items").insert({ tenant_id: t.id, name: `Menu ${letter}`, price: 10000 }).select("id").single();
    const { data: order } = await admin.from("orders").insert({ tenant_id: t.id, order_type: "takeaway", payment_method: "cash", subtotal: 10000, total: 10000 }).select("id, order_no").single();
    return { id: t.id as string, email, itemId: item!.id as string, orderId: order!.id as string, orderNo: order!.order_no as number };
  }

  try {
    const A = await makeStore("a");
    const B = await makeStore("b");
    check("Nomor pesanan dimulai dari 1 di tiap toko (tidak berbagi hitungan)", A.orderNo === 1 && B.orderNo === 1, `A=${A.orderNo} B=${B.orderNo}`);

    const owner = createClient(url, anonKey, opts);
    const { error: loginError } = await owner.auth.signInWithPassword({ email: A.email, password });
    if (loginError) throw new Error(`Login owner A gagal: ${loginError.message}`);

    const menu = await owner.from("menu_items").select("id, tenant_id");
    check("Owner A hanya melihat menu toko A", (menu.data ?? []).length === 1 && menu.data![0].tenant_id === A.id, JSON.stringify(menu.data));
    const orders = await owner.from("orders").select("id");
    check("Owner A tidak melihat pesanan toko B", !(orders.data ?? []).some((o) => o.id === B.orderId));
    const settings = await owner.from("store_settings").select("tenant_id");
    check("Owner A hanya melihat pengaturan toko A", (settings.data ?? []).every((s) => s.tenant_id === A.id));

    const upd = await owner.from("menu_items").update({ name: "DIRETAS" }).eq("id", B.itemId).select("id");
    check("Owner A tidak bisa mengubah menu toko B", (upd.data ?? []).length === 0);
    const del = await owner.from("menu_items").delete().eq("id", B.itemId).select("id");
    check("Owner A tidak bisa menghapus menu toko B", (del.data ?? []).length === 0);
    const stat = await owner.from("orders").update({ status: "cancelled" }).eq("id", B.orderId).select("id");
    check("Owner A tidak bisa membatalkan pesanan toko B", (stat.data ?? []).length === 0);

    const forged = await owner.from("menu_items").insert({ tenant_id: B.id, name: "Menu palsu", price: 1 });
    check("Owner A tidak bisa membuat menu atas nama toko B", !!forged.error);
    const cross = await owner.from("option_groups").insert({ menu_item_id: B.itemId, name: "Sisipan" }); // tenant_id terisi toko A otomatis
    check("Owner A tidak bisa menyisipkan opsi ke menu toko B", !!cross.error);

    const tenants = await owner.from("tenants").select("id");
    check("Owner tidak bisa membaca tabel tenants", !!tenants.error || (tenants.data ?? []).length === 0);
    const integ = await owner.from("tenant_integrations").select("tenant_id");
    check("Owner tidak bisa membaca kunci integrasi", !!integ.error || (integ.data ?? []).length === 0);
    const profiles = await owner.from("profiles").select("tenant_id");
    check("Owner A hanya melihat staf toko A", (profiles.data ?? []).every((p) => p.tenant_id === A.id));

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const own = await owner.storage.from("branding").upload(`${A.id}/tes-${tag}.png`, png, { contentType: "image/png" });
    check("Owner A boleh mengunggah ke folder toko A", !own.error, own.error?.message);
    const evil = await owner.storage.from("branding").upload(`${B.id}/tes-${tag}.png`, png, { contentType: "image/png" });
    check("Owner A tidak bisa mengunggah ke folder toko B", !!evil.error);
    await admin.storage.from("branding").remove([`${A.id}/tes-${tag}.png`, `${B.id}/tes-${tag}.png`]);

    // Tema tampilan
    await admin.from("store_themes").insert([{ tenant_id: A.id, draft: { touched: true }, published: {} }, { tenant_id: B.id, draft: { touched: true }, published: {} }]);
    const th = await owner.from("store_themes").select("tenant_id");
    check("Owner A hanya melihat tema toko A", (th.data ?? []).length === 1 && th.data![0].tenant_id === A.id, JSON.stringify(th.data));
    const thUpd = await owner.from("store_themes").update({ draft: { hacked: true } }).eq("tenant_id", B.id).select("tenant_id");
    check("Owner A tidak bisa mengubah tema toko B", (thUpd.data ?? []).length === 0);
    const thIns = await owner.from("store_themes").insert({ tenant_id: B.id, draft: {}, published: {} });
    check("Owner A tidak bisa membuat tema atas nama toko B", !!thIns.error);
    const thOwn = await owner.from("store_themes").update({ draft: { touched: true, look: { template: "kafe" } } }).eq("tenant_id", A.id).select("tenant_id");
    check("Owner A bisa mengubah tema tokonya sendiri", !!thOwn.data && thOwn.data.length === 1);
    const thBig = await owner.from("store_themes").update({ draft: { x: "a".repeat(40000) } }).eq("tenant_id", A.id);
    check("Tema berukuran berlebihan ditolak database", !!thBig.error);

    // Catatan perubahan pesanan (audit)
    const ev = await owner.from("order_events").select("tenant_id");
    check("Owner A hanya melihat catatan perubahan toko A (dan ada isinya)", (ev.data ?? []).length > 0 && (ev.data ?? []).every((e) => e.tenant_id === A.id), JSON.stringify(ev.data));
    const evForged = await owner.from("order_events").insert({ tenant_id: A.id, order_id: B.orderId, kind: "note", detail: "palsu" });
    check("Owner A tidak bisa menulis catatan di pesanan toko B", !!evForged.error);
    const evKind = await owner.from("order_events").insert({ tenant_id: A.id, order_id: A.orderId, kind: "paid", detail: "palsu" });
    check("Owner tidak bisa memalsukan catatan sistem (hanya boleh 'note')", !!evKind.error);
    const note = await owner.from("order_events").insert({ tenant_id: A.id, order_id: A.orderId, kind: "note", detail: "tes", actor_name: "PALSU" }).select("actor_name");
    check("Nama pelaku catatan diisi database, tidak bisa dipalsukan", !note.error && !!note.data?.[0]?.actor_name && note.data[0].actor_name !== "PALSU", JSON.stringify(note));
    const evUpd = await owner.from("order_events").update({ detail: "DIUBAH" }).eq("order_id", A.orderId).select("id");
    check("Riwayat tidak bisa diubah", (evUpd.data ?? []).length === 0);
    const evDel = await owner.from("order_events").delete().eq("order_id", A.orderId).select("id");
    check("Riwayat tidak bisa dihapus", (evDel.data ?? []).length === 0);

    // "Orang luar" = siapa pun yang memegang anon key dan menembak database LANGSUNG (tanpa lewat web toko).
    // Ini BUKAN pelanggan toko: pelanggan memesan lewat web toko tanpa login, dan itu tetap jalan lewat server.
    const outsider = createClient(url, anonKey, opts);
    for (const table of ["menu_items", "orders", "store_settings", "profiles", "tenants", "tenant_integrations", "order_items", "order_events", "store_themes"]) {
      const r = await outsider.from(table).select("*").limit(1);
      check(`Orang luar yang menembak database langsung (tanpa lewat web) tidak bisa membaca ${table}`, !!r.error || (r.data ?? []).length === 0);
    }
  } finally {
    for (const id of made.tenantIds) await admin.from("tenants").delete().eq("id", id); // cascade ke semua data toko tes
    for (const id of made.userIds) await admin.auth.admin.deleteUser(id);
  }
  console.log(`\n${passed} lolos, ${failed} bocor.`);
  console.log(failed ? "ADA KEBOCORAN. Jangan dipakai sebelum diperbaiki (jalankan ulang setup-all.sql di project baru)." : "Isolasi antar toko aman.");
  process.exit(failed ? 1 : 0);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
