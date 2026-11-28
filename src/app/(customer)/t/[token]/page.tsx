import { notFound } from "next/navigation";
import { ClosedScreen } from "@/components/customer/closed-screen";
import { MenuScreen } from "@/components/customer/menu-screen";
import { AnnounceBar, Hero, InfoCard } from "@/components/customer/theme-blocks";
import { ThemeStyle } from "@/components/customer/theme-style";
import { fetchPublicMenu } from "@/lib/public-menu";
import { getStoreSettings } from "@/lib/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireTenant } from "@/lib/tenant";
import { getTheme } from "@/lib/theme-server";

export default async function TablePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ preview?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!/^[a-f0-9]{32}$/.test(token)) notFound();

  // Toko dari alamat yang dibuka. Meja harus milik toko ini, jadi QR meja toko lain tidak berlaku di sini.
  const tenant = await requireTenant();
  const admin = createAdminClient();
  // Meja, pengaturan toko, dan menu diambil bersamaan (satu putaran ke database, bukan tiga berurutan).
  const [{ data: table }, store, menu, loaded] = await Promise.all([
    admin.from("dining_tables").select("label, is_active").eq("tenant_id", tenant.id).eq("token", token).maybeSingle(),
    getStoreSettings(),
    fetchPublicMenu(tenant.id),
    getTheme(tenant, { preview: sp.preview === "1" }), // ?preview=1 hanya berlaku untuk owner toko ini
  ]);
  if (!table?.is_active) notFound();
  if (!store.is_open) return <><ThemeStyle css={loaded.css} /><ClosedScreen store={store} title="Toko sedang tutup" message={store.closed_message} /></>;

  const { categories, items } = menu;
  const c = loaded.theme.dinein;
  return (
    <>
      <ThemeStyle css={loaded.css} />
      <MenuScreen
        store={store} categories={categories} items={items} mode={{ kind: "table", token, label: table.label }}
        layout={loaded.theme.look.layout}
        slots={{ announce: <AnnounceBar announce={c.announce} />, hero: <Hero hero={c.hero} store={store} />, footer: <InfoCard info={c.info} store={store} /> }}
      />
    </>
  );
}
