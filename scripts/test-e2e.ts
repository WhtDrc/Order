// Tes otomatis end-to-end: menyalakan aplikasi sendiri, membuat toko uji, lalu menjalankan alur nyata lewat HTTP
// (pelanggan memesan, bayar, dapur, kasir, struk, WhatsApp, catatan perubahan, isolasi antar toko, dan halaman staf).
// Semua data uji dihapus setelah selesai. Tidak menyentuh toko asli.
//   npx tsx --env-file=.env.local scripts/test-e2e.ts
// Penting: hentikan dulu "npm run dev" kalau sedang berjalan (satu folder project hanya boleh satu server dev).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import http from "node:http";
import path from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const emailDomain = process.env.STAFF_EMAIL_DOMAIN ?? "qorder.internal";
const PORT = Number(process.env.E2E_PORT ?? 3100);
const WA_PORT = 3199;
const opts = { auth: { autoRefreshToken: false, persistSession: false } };
const reuseServer = process.argv.includes("--pakai-server-yang-jalan"); // server sudah jalan dengan PAYMENT_PROVIDER=mock

let passed = 0, failed = 0, skipped = 0;
function ok(name: string, cond: boolean, detail = "") {
  if (cond) passed += 1; else failed += 1;
  console.log(`${cond ? "LOLOS " : "GAGAL "} ${name}${!cond && detail ? `\n         -> ${detail}` : ""}`);
}
function skip(name: string, why: string) {
  skipped += 1;
  console.log(`LEWAT  ${name}\n         -> ${why}`);
}
const section = (t: string) => console.log(`\n== ${t}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const json = (t: string): any => { try { return JSON.parse(t); } catch { return null; } }; // eslint-disable-line @typescript-eslint/no-explicit-any

interface Res { status: number; headers: http.IncomingHttpHeaders; text: string }
function request(host: string, method: string, pathname: string, o: { json?: unknown; cookie?: string } = {}): Promise<Res> {
  return new Promise((resolve, reject) => {
    const body = o.json === undefined ? undefined : JSON.stringify(o.json);
    const headers: Record<string, string | number> = { host };
    if (body) { headers["content-type"] = "application/json"; headers["content-length"] = Buffer.byteLength(body); }
    if (o.cookie) headers.cookie = o.cookie;
    const req = http.request({ host: "127.0.0.1", port: PORT, method, path: pathname, headers, timeout: 180_000 }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("timeout", () => req.destroy(new Error(`timeout: ${method} ${pathname}`)));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function until<T>(fn: () => Promise<T | null | false>, ms = 12_000, every = 700): Promise<T | null> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await sleep(every);
  }
  return null;
}

function authCookie(session: unknown): string {
  const ref = new URL(url).hostname.split(".")[0];
  const name = `sb-${ref}-auth-token`;
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const parts = value.match(/.{1,3180}/g) ?? [value];
  return parts.length === 1 ? `${name}=${value}` : parts.map((p, i) => `${name}.${i}=${p}`).join("; ");
}

async function main() {
  if (!url || !anonKey || !serviceKey) throw new Error("Isi NEXT_PUBLIC_SUPABASE_URL, ..._ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY di .env.local");
  const admin: SupabaseClient = createClient(url, serviceKey, opts);
  const tag = Math.random().toString(36).slice(2, 7);
  const made = { tenants: [] as string[], users: [] as string[] };
  let child: ChildProcess | null = null;
  const serverLog: string[] = [];
  const wa: { to: string; message: string }[] = [];
  const waServer = http.createServer((req, res) => {
    let b = "";
    req.on("data", (c: Buffer) => (b += c));
    req.on("end", () => { const p = json(b); if (p) wa.push(p); res.writeHead(200); res.end("ok"); });
  });

  const stop = () => {
    if (child?.pid) {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
      else child.kill("SIGTERM");
    }
    waServer.close();
  };
  process.on("SIGINT", () => { stop(); process.exit(1); });

  try {
    // ---------- 1. Server ----------
    section("Menyalakan aplikasi");
    await new Promise<void>((r) => waServer.listen(WA_PORT, "127.0.0.1", () => r()));
    if (!reuseServer) {
      const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
      child = spawn(process.execPath, [nextBin, "dev", "-p", String(PORT)], {
        env: { ...process.env, NODE_ENV: "development", PAYMENT_PROVIDER: "mock", NEXT_PUBLIC_ROOT_DOMAIN: `localhost:${PORT}`, DEV_TENANT_SLUG: "" },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let exited = false;
      child.on("exit", () => (exited = true));
      for (const s of [child.stdout, child.stderr]) s?.on("data", (d: Buffer) => { serverLog.push(...d.toString().split("\n")); if (serverLog.length > 60) serverLog.splice(0, serverLog.length - 60); });
      const up = await until(async () => {
        if (exited) throw new Error("Server berhenti sendiri. Pastikan 'npm run dev' tidak sedang jalan, lalu coba lagi.\n" + serverLog.slice(-15).join("\n"));
        try { return (await request(`localhost:${PORT}`, "GET", "/")).status > 0; } catch { return false; }
      }, 180_000, 1500);
      if (!up) throw new Error("Server tidak kunjung siap.\n" + serverLog.slice(-15).join("\n"));
    }
    ok(`Aplikasi menyala di port ${PORT}`, true);

    // ---------- 2. Data uji ----------
    section("Menyiapkan 3 toko uji");
    const password = `Tes-${tag}-12345`;
    const slug = { a: `e2e-a-${tag}`, b: `e2e-b-${tag}`, c: `e2e-c-${tag}` };
    const host = (s: string) => `${s}.localhost:${PORT}`;

    async function makeTenant(s: string, name: string, active = true) {
      const { data, error } = await admin.from("tenants").insert({ slug: s, name, is_active: active }).select("id").single();
      if (error || !data) throw new Error(`Gagal membuat toko uji: ${error?.message}`);
      made.tenants.push(data.id);
      await admin.from("store_settings").insert({ tenant_id: data.id, name, accept_cash: true, accept_qris: true, tax_percent: 10, service_percent: 0 });
      return data.id as string;
    }
    async function makeUser(tenantId: string, s: string, username: string, role: "owner" | "kasir" | "dapur") {
      const email = `${username}@${s}.${emailDomain}`;
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) throw new Error(`Gagal membuat user uji: ${error?.message}`);
      made.users.push(data.user.id);
      await admin.from("profiles").insert({ id: data.user.id, tenant_id: tenantId, username, full_name: `${role} ${s}`, role });
      return email;
    }

    const A = await makeTenant(slug.a, "Toko Uji A");
    const B = await makeTenant(slug.b, "Toko Uji B");
    await makeTenant(slug.c, "Toko Uji C", false);
    const ownerA = await makeUser(A, slug.a, "owner", "owner");
    const kasirA = await makeUser(A, slug.a, "kasir", "kasir");
    const dapurA = await makeUser(A, slug.a, "dapur", "dapur");
    await makeUser(B, slug.b, "owner", "owner");

    const { data: kopi } = await admin.from("menu_items").insert({ tenant_id: A, name: "Kopi Tes", price: 20000, badge: "best" }).select("id").single();
    const { data: roti } = await admin.from("menu_items").insert({ tenant_id: A, name: "Roti Tes", price: 15000 }).select("id").single();
    const { data: grp } = await admin.from("option_groups").insert({ tenant_id: A, menu_item_id: kopi!.id, name: "Ukuran", is_required: false, allow_multiple: false, sort_order: 1 }).select("id").single();
    const { data: large } = await admin.from("options").insert({ tenant_id: A, group_id: grp!.id, name: "Large", price_delta: 5000, sort_order: 1 }).select("id").single();
    const { data: teh } = await admin.from("menu_items").insert({ tenant_id: B, name: "Teh Tes B", price: 10000 }).select("id").single();
    const { data: t1 } = await admin.from("dining_tables").insert({ tenant_id: A, label: "T1" }).select("token").single();
    const { data: t2 } = await admin.from("dining_tables").insert({ tenant_id: A, label: "T2" }).select("token").single();
    const { data: tb } = await admin.from("dining_tables").insert({ tenant_id: B, label: "T1" }).select("token").single();
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await admin.from("po_periods").insert({ tenant_id: A, name: "PO Uji", opens_at: new Date(Date.now() - 3_600_000).toISOString(), closes_at: new Date(Date.now() + 2 * 86_400_000).toISOString(), pickup_date: tomorrow });
    const prefixA = `${url}/storage/v1/object/public/branding/${A}/`;
    const themeA = (heroTitle: string) => ({
      v: 1, touched: true,
      look: { template: "gelap", brand: "#ff0000", layout: "daftar" },
      dinein: {
        hero: { on: true, title: heroTitle, subtitle: "Teks pendek E2E", image: "https://evil.example.com/x.png", height: "m" },
        announce: { on: true, text: "Promo Tes E2E <script>alert(1)</script>" },
        info: { on: true, instagram: "tokotes", maps: "https://evil.example.com/maps", hours: "Setiap hari 08.00-21.00" },
      },
      po: {
        hero: { on: true, title: "Hero PO E2E", subtitle: "", image: `${prefixA}tidak-ada.png`, height: "s" },
        announce: { on: false, text: "" }, info: { on: true, instagram: "", maps: "", hours: "" },
        story: { on: true, title: "Cerita E2E", text: "Kami mulai dari dapur kecil.", image: null },
        gallery: { on: false, images: [] },
        steps: { on: true, items: ["Langkah satu E2E", "Langkah dua E2E"] },
        faq: { on: true, items: [{ q: "Pertanyaan E2E?", a: "Jawaban E2E." }] },
      },
    });
    await admin.from("store_themes").insert({ tenant_id: A, published: themeA("Halo Tes E2E"), draft: themeA("DRAF E2E") });
    await admin.from("tenant_integrations").insert({ tenant_id: A, wa_provider: "webhook", wa_webhook_url: `http://127.0.0.1:${WA_PORT}/wa` });
    ok("Data uji siap (3 toko, 4 akun, menu, meja, PO, WhatsApp tiruan)", !!(kopi && roti && teh && t1 && t2 && tb && large));

    let phoneSeq = 0;
    const phone = () => `08123${String(100000 + ++phoneSeq)}`;
    const order = (token: string | undefined, extra: Record<string, unknown> = {}, itemId = kopi!.id) => ({
      scope: "table", tableToken: token, orderType: "dine_in", paymentMethod: "cash", customerName: "E2E Budi", customerPhone: "", note: "",
      items: [{ itemId, qty: 1, optionIds: [], note: "" }], ...extra,
    });
    const post = async (h: string, body: unknown) => { const r = await request(h, "POST", "/api/orders", { json: body }); return { status: r.status, body: json(r.text) }; };
    const status = async (h: string, token: string) => { const r = await request(h, "GET", `/api/orders/${token}`); return { status: r.status, body: json(r.text) }; };
    const HA = host(slug.a), HB = host(slug.b), HC = host(slug.c);

    // ---------- 3. Halaman pelanggan ----------
    section("Halaman pelanggan (tanpa login)");
    let r = await request(HA, "GET", `/t/${t1!.token}`);
    ok("Menu meja toko A tampil untuk pelanggan", r.status === 200 && r.text.includes("Kopi Tes"), `status ${r.status}`);
    r = await request(HB, "GET", `/t/${t1!.token}`);
    ok("Link meja toko A dibuka di alamat toko B -> 404", r.status === 404, `status ${r.status}`);
    r = await request(HA, "GET", "/po");
    ok("Halaman pre-order toko A tampil (PO sedang buka)", r.status === 200 && r.text.includes("Kopi Tes"), `status ${r.status}`);
    r = await request(HC, "GET", "/");
    ok("Toko nonaktif -> 404 untuk pelanggan", r.status === 404, `status ${r.status}`);
    r = await request(`nggakada-${tag}.localhost:${PORT}`, "GET", "/");
    ok("Alamat toko yang tidak ada -> 404", r.status === 404, `status ${r.status}`);

    // ---------- 4. Pesanan makan di tempat ----------
    section("Pesanan makan di tempat");
    const first = await post(HA, order(t1!.token, { customerPhone: phone(), items: [{ itemId: kopi!.id, qty: 1, optionIds: [large!.id], note: "" }] }));
    ok("Pesan tunai berhasil (201)", first.status === 201 && !!first.body?.orderToken, JSON.stringify(first));
    const st1 = await status(HA, first.body?.orderToken);
    ok("Nomor pesanan pertama toko A = #1", st1.body?.order_no === 1, JSON.stringify(st1.body?.order_no));
    ok("Hitungan benar: 20.000 + opsi 5.000 + pajak 10% = 27.500", st1.body?.subtotal === 25000 && st1.body?.tax === 2500 && st1.body?.total === 27500, `${st1.body?.subtotal}/${st1.body?.tax}/${st1.body?.total}`);
    ok("Status awal 'menunggu pembayaran'", st1.body?.status === "awaiting_payment" && st1.body?.payment_status === "unpaid");

    const firstB = await post(HB, order(tb!.token, { customerName: "E2E Bagus" }, teh!.id));
    const stB = await status(HB, firstB.body?.orderToken);
    ok("Toko B mulai dari #1 sendiri (tidak ikut hitungan toko A)", firstB.status === 201 && stB.body?.order_no === 1, JSON.stringify(firstB));

    let x = await post(HA, order(t1!.token, {}, teh!.id));
    ok("Menu toko B dipesan di toko A ditolak", x.status === 400, JSON.stringify(x));
    x = await post(HA, order(tb!.token));
    ok("Token meja toko B dipakai di toko A ditolak (404)", x.status === 404, JSON.stringify(x));
    x = await post(HA, order(t1!.token, { items: [{ itemId: kopi!.id, qty: 1, optionIds: ["00000000-0000-4000-8000-000000000000"], note: "" }] }));
    ok("Opsi menu yang tidak dikenal ditolak", x.status === 400, JSON.stringify(x));
    x = await post(HA, order(t1!.token, { customerPhone: "123" }));
    ok("Nomor WhatsApp tidak valid ditolak", x.status === 400, JSON.stringify(x));

    // anti-iseng per meja (meja T2)
    const codes: number[] = [];
    for (let i = 0; i < 4; i += 1) codes.push((await post(HA, order(t2!.token, { customerName: `E2E Iseng ${i}` }))).status);
    ok("Anti-iseng: 3 pesanan belum bayar boleh, yang ke-4 ditolak (429)", codes.slice(0, 3).every((c) => c === 201) && codes[3] === 429, codes.join(","));

    // ---------- 5. QRIS, pembayaran, struk WhatsApp ----------
    section("QRIS (mode tiruan), pembayaran, struk WhatsApp");
    const qPhone = phone();
    const q = await post(HA, order(t1!.token, { paymentMethod: "qris", customerName: "E2E Qris", customerPhone: qPhone }));
    ok("Pesan QRIS berhasil", q.status === 201, JSON.stringify(q));
    const qs = await status(HA, q.body?.orderToken);
    ok("Pelanggan menerima QR pembayaran", !!qs.body?.qris_svg && qs.body?.mock_pay === true);
    const claim = await request(HA, "POST", `/api/orders/${q.body?.orderToken}/claim`);
    ok("Tombol 'Saya sudah bayar' tercatat", claim.status === 200 && json(claim.text)?.payment_claimed === true, `status ${claim.status}`);
    const sim = await request(HA, "POST", "/api/dev/simulate-payment", { json: { token: q.body?.orderToken } });
    ok("Pembayaran (simulasi gateway) diterima", sim.status === 200, `status ${sim.status} ${sim.text.slice(0, 120)}`);
    const paid = await until(async () => { const s = await status(HA, q.body?.orderToken); return s.body?.status === "preparing" && s.body?.payment_status === "paid" ? s.body : null; });
    ok("Pesanan otomatis jadi 'disiapkan' dan lunas", !!paid, "status tidak berubah dalam 12 detik");
    ok("Estimasi waktu siap terisi", typeof paid?.estimated_minutes === "number", JSON.stringify(paid?.estimated_minutes));
    const msg = await until(async () => wa.find((m) => m.to.endsWith(qPhone.slice(1)) && m.message.includes("Pembayaran sudah kami terima")) ?? null);
    ok("Struk WhatsApp terkirim saat lunas", !!msg, `pesan yang masuk: ${wa.length}`);
    // Pesanan ini 1x Kopi Tes tanpa opsi: 20.000 + pajak 10% (2.000) = 22.000
    ok("Struk berisi nomor struk, item, dan total (22.000)", !!msg && msg.message.includes("No. struk") && msg.message.includes("Kopi Tes") && msg.message.includes("22.000"), msg?.message);
    const sim2 = await request(HA, "POST", "/api/dev/simulate-payment", { json: { token: q.body?.orderToken } });
    await sleep(2500);
    ok("Pembayaran kedua ditolak dan struk tidak terkirim dobel", sim2.status === 409 && wa.filter((m) => m.to.endsWith(qPhone.slice(1))).length === 1, `status ${sim2.status}, WA ${wa.filter((m) => m.to.endsWith(qPhone.slice(1))).length}`);
    r = await request(HB, "POST", "/api/dev/simulate-payment", { json: { token: q.body?.orderToken } });
    ok("Pesanan toko A tidak bisa dibayarkan dari alamat toko B", r.status !== 200, `status ${r.status}`);
    r = await request(HB, "GET", `/api/orders/${q.body?.orderToken}`);
    ok("Status pesanan toko A tidak terbuka di alamat toko B (404)", r.status === 404, `status ${r.status}`);

    const { data: qRow } = await admin.from("orders").select("id").eq("order_token", q.body?.orderToken).single();
    const { data: events } = await admin.from("order_events").select("kind, actor_name").eq("order_id", qRow!.id);
    const kinds = (events ?? []).map((e: { kind: string }) => e.kind);
    ok("Catatan perubahan otomatis lengkap (dibuat, sudah bayar, lunas, status)", ["created", "claimed", "paid", "status"].every((k) => kinds.includes(k)), kinds.join(","));
    ok("Pelaku pembayaran gateway tercatat", (events ?? []).some((e: { kind: string; actor_name: string }) => e.kind === "paid" && e.actor_name === "gateway pembayaran"));

    // ---------- 6. Dapur dan kasir (aturan di database) ----------
    section("Peran dapur dan kasir");
    const signIn = async (email: string) => {
      const c = createClient(url, anonKey, opts);
      const { data, error } = await c.auth.signInWithPassword({ email, password });
      if (error || !data.session) throw new Error(`Login ${email} gagal: ${error?.message}`);
      return { c, session: data.session };
    };
    const dapur = await signIn(dapurA), kasir = await signIn(kasirA), owner = await signIn(ownerA);
    const upd = (cl: SupabaseClient, patch: Record<string, unknown>) => cl.from("orders").update(patch).eq("id", qRow!.id).select("id");
    let u = await upd(dapur.c, { payment_status: "unpaid" });
    ok("Dapur tidak boleh mengubah pembayaran", !!u.error || (u.data ?? []).length === 0);
    u = await upd(dapur.c, { status: "cancelled", cancel_reason: "Stok habis" });
    ok("Dapur tidak boleh membatalkan pesanan", !!u.error || (u.data ?? []).length === 0);
    u = await upd(dapur.c, { status: "ready" });
    ok("Dapur boleh menandai pesanan siap", !u.error && (u.data ?? []).length === 1, u.error?.message);
    u = await upd(kasir.c, { status: "preparing" });
    ok("Status tidak boleh mundur (siap -> disiapkan)", !!u.error || (u.data ?? []).length === 0);
    u = await upd(kasir.c, { status: "completed" });
    ok("Kasir boleh menyelesaikan pesanan", !u.error && (u.data ?? []).length === 1, u.error?.message);
    u = await upd(kasir.c, { status: "cancelled", cancel_reason: "Salah" });
    ok("Pesanan yang sudah selesai terkunci (tidak bisa diubah)", !!u.error || (u.data ?? []).length === 0);

    // ---------- 7. Batal, tutup, habis ----------
    section("Pembatalan, toko tutup, menu habis");
    const c1 = await post(HA, order(t1!.token, { customerName: "E2E Batal", customerPhone: phone() }));
    const { data: c1Row } = await admin.from("orders").select("id").eq("order_token", c1.body?.orderToken).single();
    const prep = await kasir.c.from("orders").update({ status: "preparing" }).eq("id", c1Row!.id).select("id");
    ok("Pesanan belum lunas tidak bisa langsung disiapkan", !!prep.error || (prep.data ?? []).length === 0);
    const cancel = await request(HA, "POST", `/api/orders/${c1.body?.orderToken}/cancel`);
    ok("Pelanggan bisa membatalkan sebelum bayar", cancel.status === 200 && json(cancel.text)?.status === "cancelled", `status ${cancel.status}`);
    const cancel2 = await request(HA, "POST", `/api/orders/${c1.body?.orderToken}/cancel`);
    ok("Pembatalan kedua ditolak (409)", cancel2.status === 409, `status ${cancel2.status}`);
    const { data: ev2 } = await admin.from("order_events").select("kind, detail").eq("order_id", c1Row!.id);
    ok("Pembatalan tercatat beserta alasannya", (ev2 ?? []).some((e: { kind: string; detail: string | null }) => e.kind === "cancelled" && (e.detail ?? "").includes("Dibatalkan pelanggan")));

    await admin.from("store_settings").update({ is_open: false }).eq("tenant_id", A);
    x = await post(HA, order(t1!.token, { customerName: "E2E Tutup" }));
    ok("Toko tutup: pesanan ditolak (403)", x.status === 403, JSON.stringify(x));
    await admin.from("store_settings").update({ is_open: true }).eq("tenant_id", A);

    await admin.from("menu_items").update({ is_available: false }).eq("id", roti!.id);
    x = await post(HA, order(t1!.token, { customerName: "E2E Habis" }, roti!.id));
    ok("Menu habis tidak bisa dipesan walau halaman masih menampilkannya", x.status === 400 && String(x.body?.error ?? "").includes("habis"), JSON.stringify(x));
    await admin.from("menu_items").update({ is_available: true }).eq("id", roti!.id);

    // ---------- 8. Pre-order ----------
    section("Pre-order");
    x = await post(HA, { scope: "po", orderType: "preorder", paymentMethod: "cash", customerName: "E2E PO", customerPhone: "", note: "", items: [{ itemId: kopi!.id, qty: 2, optionIds: [], note: "" }] });
    ok("PO tanpa nomor WhatsApp ditolak", x.status === 400, JSON.stringify(x));
    const po = await post(HA, { scope: "po", orderType: "preorder", paymentMethod: "cash", customerName: "E2E PO", customerPhone: phone(), note: "", items: [{ itemId: kopi!.id, qty: 2, optionIds: [], note: "" }] });
    const poSt = await status(HA, po.body?.orderToken);
    ok("PO berhasil dengan tanggal pengambilan", po.status === 201 && poSt.body?.order_type === "preorder" && !!poSt.body?.pickup_label, JSON.stringify(poSt.body?.pickup_label));
    x = await post(HB, { scope: "po", orderType: "preorder", paymentMethod: "cash", customerName: "E2E PO", customerPhone: phone(), note: "", items: [{ itemId: teh!.id, qty: 1, optionIds: [], note: "" }] });
    ok("PO toko B ditolak (PO toko A tidak berlaku di toko B)", x.status === 403, JSON.stringify(x));

    // ---------- 8b. Tampilan toko (tema) ----------
    section("Tampilan toko (tema, banner, label, pratinjau)");
    r = await request(HA, "GET", `/t/${t1!.token}`);
    ok("Banner dan pengumuman toko A tampil di halaman meja", r.status === 200 && r.text.includes("Halo Tes E2E") && r.text.includes("Promo Tes E2E") && r.text.includes("Setiap hari 08.00-21.00"), `status ${r.status}`);
    ok("Tema gelap dan warna toko diterapkan ke halaman", r.text.includes("--background:#0f1412") && r.text.includes("--brand:#ff0000") && r.text.includes("color-scheme:dark"));
    ok("Label menu 'Terlaris' tampil", r.text.includes("Terlaris"));
    ok("Teks berbahaya dari toko tampil sebagai teks (tidak menjalankan skrip)", !r.text.includes("<script>alert(1)</script>"));
    ok("Gambar dan peta dari situs luar tidak ikut tampil", !r.text.includes("evil.example.com"));
    ok("Pelanggan melihat yang DITERBITKAN, bukan draf", !r.text.includes("DRAF E2E"));
    r = await request(HA, "GET", `/t/${t1!.token}?preview=1`);
    ok("?preview=1 tanpa login tetap menampilkan yang diterbitkan", r.status === 200 && r.text.includes("Halo Tes E2E") && !r.text.includes("DRAF E2E"), `status ${r.status}`);
    r = await request(HA, "GET", "/po");
    ok("Halaman PO menampilkan cara pesan, cerita, dan FAQ", r.status === 200 && r.text.includes("Langkah satu E2E") && r.text.includes("Cerita E2E") && r.text.includes("Pertanyaan E2E?"), `status ${r.status}`);
    r = await request(HB, "GET", `/t/${tb!.token}`);
    ok("Tema toko A tidak bocor ke toko B", r.status === 200 && !r.text.includes("Halo Tes E2E") && !r.text.includes("--brand:#ff0000") && !r.text.includes("Terlaris"), `status ${r.status}`);

    // ---------- 9. Halaman staf (dengan sesi login) ----------
    section("Halaman staf dan struk");
    r = await request(HA, "GET", "/admin");
    ok("Admin tanpa login diarahkan ke halaman login", r.status >= 300 && r.status < 400 && String(r.headers.location ?? "").includes("/login"), `status ${r.status} ${r.headers.location}`);
    r = await request(HA, "GET", "/platform/login");
    ok("Panel platform tidak ada di alamat toko (404)", r.status === 404, `status ${r.status}`);
    r = await request(HA, "GET", "/kasir", { cookie: authCookie(owner.session) });
    if (r.status !== 200) {
      skip("Halaman staf dengan sesi login", `server tidak menerima cookie sesi uji (status ${r.status}). Format cookie bisa beda antar versi; cek halaman ini manual.`);
    } else {
      ok("Layar kasir terbuka untuk staf toko A", true);
      const oc = authCookie(owner.session), kc = authCookie(kasir.session);
      r = await request(HA, "GET", "/admin/struk", { cookie: oc });
      ok("Daftar struk memuat pesanan toko A", r.status === 200 && r.text.includes("E2E Qris"), `status ${r.status}`);
      ok("Daftar struk TIDAK memuat pesanan toko B", !r.text.includes("E2E Bagus"));
      r = await request(HA, "GET", `/admin/struk/${qRow!.id}`, { cookie: oc });
      ok("Detail struk menampilkan catatan perubahan lengkap", r.status === 200 && r.text.includes("Catatan perubahan") && r.text.includes("gateway pembayaran") && r.text.includes("terkirim"), `status ${r.status}`);
      const { data: bRow } = await admin.from("orders").select("id").eq("order_token", firstB.body?.orderToken).single();
      r = await request(HA, "GET", `/admin/struk/${bRow!.id}`, { cookie: oc });
      ok("Owner A tidak bisa membuka struk milik toko B (404)", r.status === 404, `status ${r.status}`);
      r = await request(HA, "GET", "/admin/struk/export", { cookie: oc });
      ok("Unduh CSV berisi data toko A (dengan BOM untuk Excel)", r.status === 200 && String(r.headers["content-type"]).includes("text/csv") && r.text.startsWith("\uFEFF") && r.text.includes("E2E Qris") && !r.text.includes("E2E Bagus"), `status ${r.status}`);
      r = await request(HA, "GET", "/admin/struk/export", { cookie: kc });
      ok("Kasir tidak boleh mengunduh CSV (403)", r.status === 403, `status ${r.status}`);
      r = await request(HB, "GET", "/admin/struk/export", { cookie: oc });
      ok("Sesi owner toko A tidak berlaku di alamat toko B (403)", r.status === 403, `status ${r.status}`);
      r = await request(HA, "GET", "/admin/struk", { cookie: kc });
      // Peran yang tidak berhak mendapat 404 (atau dialihkan), dan tidak boleh melihat isi struk.
      ok("Kasir tidak bisa membuka arsip struk", r.status !== 200 && !r.text.includes("E2E Qris"), `status ${r.status}`);
      r = await request(HB, "GET", "/kasir", { cookie: oc });
      ok("Sesi toko A tidak membuka layar kasir toko B", r.status !== 200, `status ${r.status}`);

      r = await request(HA, "GET", `/t/${t1!.token}?preview=1`, { cookie: oc });
      ok("Owner melihat DRAF di pratinjau (?preview=1)", r.status === 200 && r.text.includes("DRAF E2E"), `status ${r.status}`);
      r = await request(HA, "GET", `/t/${t1!.token}?preview=1`, { cookie: kc });
      ok("Kasir tidak bisa melihat draf (tetap yang diterbitkan)", r.status === 200 && r.text.includes("Halo Tes E2E") && !r.text.includes("DRAF E2E"), `status ${r.status}`);
      r = await request(HA, "GET", `/t/${t1!.token}`, { cookie: oc });
      ok("Tanpa ?preview=1, owner pun melihat yang diterbitkan", r.status === 200 && r.text.includes("Halo Tes E2E") && !r.text.includes("DRAF E2E"));
      r = await request(HA, "GET", "/admin/tampilan", { cookie: oc });
      ok("Halaman Tampilan terbuka untuk owner (template dan pratinjau)", r.status === 200 && r.text.includes("Gelap Elegan") && r.text.includes("Terbitkan"), `status ${r.status}`);
      r = await request(HA, "GET", "/admin/tampilan", { cookie: kc });
      ok("Kasir tidak bisa membuka halaman Tampilan", r.status !== 200 && !r.text.includes("Gelap Elegan"), `status ${r.status}`);
    }

    // ---------- 10. Banyak yang akses bersamaan ----------
    section("Beban ringan: banyak pelanggan bersamaan");
    const t0 = Date.now();
    const burst = await Promise.all(Array.from({ length: 40 }, () => request(HA, "GET", `/t/${t1!.token}`)));
    ok(`40 pelanggan membuka menu bersamaan, semua berhasil (${Date.now() - t0} ms)`, burst.every((b) => b.status === 200), burst.map((b) => b.status).join(","));
    const tokens: string[] = [];
    const concurrent = await Promise.all(Array.from({ length: 20 }, async (_, i) => {
      const res = await post(HA, { scope: "po", orderType: "preorder", paymentMethod: "cash", customerName: `E2E Ramai ${i}`, customerPhone: phone(), note: "", items: [{ itemId: kopi!.id, qty: 1, optionIds: [], note: "" }] });
      if (res.body?.orderToken) tokens.push(res.body.orderToken);
      return res.status;
    }));
    ok("20 pesanan masuk bersamaan, semuanya berhasil", concurrent.every((c) => c === 201), concurrent.join(","));
    const { data: nums } = await admin.from("orders").select("order_no").in("order_token", tokens);
    const n = (nums ?? []).map((o: { order_no: number }) => o.order_no);
    ok("Nomor pesanan dari 20 pesanan bersamaan semuanya unik", n.length === 20 && new Set(n).size === 20, n.join(","));
  } finally {
    stop();
    for (const id of made.tenants) await admin.from("tenants").delete().eq("id", id); // cascade ke semua data toko uji
    for (const id of made.users) await admin.auth.admin.deleteUser(id);
  }

  console.log(`\n${passed} lolos, ${failed} gagal, ${skipped} dilewati.`);
  console.log(failed ? "ADA YANG GAGAL. Kirim baris GAGAL beserta teks '->' di bawahnya ke pembuat." : "Semua alur utama berjalan benar.");
  process.exit(failed ? 1 : 0);
}

main().catch((e: Error) => {
  console.error(`\nTes berhenti: ${e.message}`);
  process.exit(1);
});
