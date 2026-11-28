import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderStatusView } from "@/components/customer/order-status";
import { ThemeStyle } from "@/components/customer/theme-style";
import { getPublicOrder } from "@/lib/public-order";
import { getStoreSettings } from "@/lib/store";
import { requireTenant } from "@/lib/tenant";
import { getTheme } from "@/lib/theme-server";

export const metadata: Metadata = { title: "Status pesanan" };

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tenant = await requireTenant();
  const [order, store, loaded] = await Promise.all([getPublicOrder(token, tenant.id), getStoreSettings(), getTheme(tenant)]);
  if (!order) notFound();
  return (
    <>
      <ThemeStyle css={loaded.css} />
      <OrderStatusView initial={order} store={{ name: store.name, qris_image_url: store.qris_image_url, phone: store.phone, address: store.address, receipt_footer: store.receipt_footer }} />
    </>
  );
}
