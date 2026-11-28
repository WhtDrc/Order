import type { Metadata } from "next";
import { ClosedScreen } from "@/components/customer/closed-screen";
import { MenuScreen } from "@/components/customer/menu-screen";
import { AnnounceBar, Hero, InfoCard, PoExtras } from "@/components/customer/theme-blocks";
import { ThemeStyle } from "@/components/customer/theme-style";
import { fetchPublicMenu } from "@/lib/public-menu";
import { getPoState } from "@/lib/po";
import { getStoreSettings } from "@/lib/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireTenant } from "@/lib/tenant";
import { getTheme } from "@/lib/theme-server";
import { formatDate, formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Pre-order" };

export default async function PoPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const sp = await searchParams;
  const tenant = await requireTenant();
  const admin = createAdminClient();
  // Pengaturan, status PO, dan menu toko ini diambil bersamaan.
  const [store, po, menu, loaded] = await Promise.all([
    getStoreSettings(),
    getPoState(admin, tenant.id),
    fetchPublicMenu(tenant.id),
    getTheme(tenant, { preview: sp.preview === "1" }), // ?preview=1 hanya berlaku untuk owner toko ini
  ]);
  const closed = (title: string, message: string) => <><ThemeStyle css={loaded.css} /><ClosedScreen store={store} title={title} message={message} /></>;
  if (!store.is_open) return closed("Toko sedang tutup", store.closed_message);

  if (po.kind === "closed") return closed("Masa PO telah habis", store.po_closed_message);
  if (po.kind === "soon") return closed("PO belum dibuka", `${po.period.name} dibuka ${formatDateTime(po.period.opens_at)}.`);
  if (po.kind === "full") return closed("Kuota PO sudah penuh", "Jika ingin memesan dapat datang langsung ke stand.");

  const { categories, items } = menu;
  const c = loaded.theme.po;
  return (
    <>
      <ThemeStyle css={loaded.css} />
      <MenuScreen
        store={store} categories={categories} items={items}
        mode={{
          kind: "po", name: po.period.name, closesLabel: formatDateTime(po.period.closes_at),
          pickupLabel: po.period.pickup_date ? formatDate(po.period.pickup_date) : null,
        }}
        layout={loaded.theme.look.layout}
        slots={{
          announce: <AnnounceBar announce={c.announce} />,
          hero: <Hero hero={c.hero} store={store} />,
          footer: <><PoExtras po={c} /><InfoCard info={c.info} store={store} /></>,
        }}
      />
    </>
  );
}
