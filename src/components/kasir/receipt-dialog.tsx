"use client";

import { Receipt, type ReceiptData } from "@/components/receipt/receipt";
import { Sheet } from "@/components/customer/sheet";
import { ORDER_TYPE_LABEL, PAYMENT_LABEL } from "@/lib/constants";
import type { OrderWithRelations } from "@/lib/types";
import type { CardStore } from "./order-card";

function toReceipt(order: OrderWithRelations, store: CardStore): ReceiptData {
  return {
    store: { name: store.name, address: store.address, phone: store.phone, footer: store.receipt_footer },
    order_no: order.order_no,
    place: order.dining_tables ? `Meja ${order.dining_tables.label}` : ORDER_TYPE_LABEL[order.order_type],
    customer_name: order.customer_name,
    items: order.order_items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, options: (i.options ?? []).map((o) => o.name) })),
    subtotal: order.subtotal, service_fee: order.service_fee, tax: order.tax, total: order.total,
    payment_label: order.payment_method ? PAYMENT_LABEL[order.payment_method] : "-",
    paid_label: order.paid_at ? new Date(order.paid_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : null,
  };
}

/** Muncul setelah kasir menekan Selesai, berisi struk yang siap dicetak. */
export function ReceiptDialog({ order, store, onClose }: { order: OrderWithRelations | null; store: CardStore; onClose: () => void }) {
  return (
    <Sheet open={!!order} onClose={onClose} title={order ? `Struk #${order.order_no}` : "Struk"}>
      {order && <Receipt data={toReceipt(order, store)} />}
    </Sheet>
  );
}
