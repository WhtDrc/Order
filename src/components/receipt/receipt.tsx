"use client";

import "./receipt.css";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";

export interface ReceiptData {
  store: { name: string; address: string | null; phone: string | null; footer: string };
  order_no: number;
  /** Nomor struk resmi (tanggal + nomor pesanan), opsional. */
  receipt_no?: string;
  place: string;
  customer_name: string | null;
  items: { name: string; qty: number; price: number; options: string[] }[];
  subtotal: number;
  service_fee: number;
  tax: number;
  total: number;
  payment_label: string;
  paid_label: string | null;
}

/** Struk pesanan. Tombol Cetak mengeluarkan hanya bagian struk (lebar 80mm, cocok untuk printer thermal). */
export function Receipt({ data }: { data: ReceiptData }) {
  return (
    <div className="grid gap-3">
      <div className="receipt-print">
        <p className="r-center" style={{ fontWeight: 700, fontSize: 16 }}>{data.store.name}</p>
        {data.store.address && <p className="r-center">{data.store.address}</p>}
        {data.store.phone && <p className="r-center">Telp {data.store.phone}</p>}
        <div className="r-sep" />
        {data.receipt_no && <div className="r-row"><span>No. struk</span><span>{data.receipt_no}</span></div>}
        <div className="r-row"><span>Pesanan</span><span>#{data.order_no}</span></div>
        <div className="r-row"><span>Tempat</span><span>{data.place}</span></div>
        {data.customer_name && <div className="r-row"><span>Nama</span><span>{data.customer_name}</span></div>}
        {data.paid_label && <div className="r-row"><span>Waktu bayar</span><span>{data.paid_label}</span></div>}
        <div className="r-sep" />
        {data.items.map((it, i) => (
          <div key={i} style={{ marginBottom: 6 }}>
            <div className="r-row"><span>{it.qty}× {it.name}</span><span>{formatRupiah(it.price * it.qty)}</span></div>
            {it.options.length > 0 && <div className="r-opt">{it.options.join(", ")}</div>}
          </div>
        ))}
        <div className="r-sep" />
        <div className="r-row"><span>Subtotal</span><span>{formatRupiah(data.subtotal)}</span></div>
        {data.service_fee > 0 && <div className="r-row"><span>Layanan</span><span>{formatRupiah(data.service_fee)}</span></div>}
        {data.tax > 0 && <div className="r-row"><span>Pajak</span><span>{formatRupiah(data.tax)}</span></div>}
        <div className="r-row" style={{ fontWeight: 700, fontSize: 15 }}><span>TOTAL</span><span>{formatRupiah(data.total)}</span></div>
        <div className="r-row"><span>Dibayar</span><span>{data.payment_label}, LUNAS</span></div>
        <div className="r-sep" />
        <p className="r-center">{data.store.footer}</p>
      </div>
      <Button variant="outline" onClick={() => window.print()} className="no-print"><Printer size={18} />Cetak struk</Button>
    </div>
  );
}
