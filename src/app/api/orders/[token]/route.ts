import { NextResponse } from "next/server";
import { getPublicOrder } from "@/lib/public-order";
import { getTenant } from "@/lib/tenant";
import { ttlCached } from "@/lib/ttl-cache";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tenant = await getTenant();
  // Cache 2,5 detik: status tetap terasa langsung, tapi banyak pelanggan yang memantau tidak menyerbu database.
  const order = tenant ? await ttlCached(`order:${tenant.id}:${token}`, 2_500, () => getPublicOrder(token, tenant.id)) : null;
  if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  return NextResponse.json(order, { headers: { "Cache-Control": "no-store" } });
}
