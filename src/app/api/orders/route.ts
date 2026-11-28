import { NextResponse } from "next/server";
import { createOrder } from "@/lib/create-order";
import { allow, clientIp } from "@/lib/rate-limit";
import { getTenant } from "@/lib/tenant";
import { createOrderSchema } from "@/lib/validation";

export async function POST(request: Request) {
  // Toko ditentukan dari alamat yang dibuka pelanggan, bukan dari isi permintaan.
  const tenant = await getTenant();
  if (!tenant) return NextResponse.json({ error: "Toko tidak ditemukan." }, { status: 404 });

  // Longgar karena satu kafe bisa berbagi satu IP Wi-Fi. Menahan banjir yang jelas berlebihan.
  if (!allow(`order:${tenant.id}:${clientIp(request)}`, 40, 60_000)) {
    return NextResponse.json({ error: "Terlalu banyak permintaan. Coba lagi sebentar." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Data pesanan tidak valid." }, { status: 400 });

  const result = await createOrder(tenant, parsed.data);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ orderToken: result.orderToken }, { status: 201 });
}
