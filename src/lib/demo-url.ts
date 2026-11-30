import { storeUrl } from "@/lib/store-url";

const DEMO_SLUG = "demo-1";
const DEMO_TABLE_TOKEN =
  process.env.NEXT_PUBLIC_DEMO_TABLE_TOKEN ?? "4458748d480d4623a15a76c979d10175";

/** Link tombol "Try Demo": langsung ke menu meja toko demo. */
export const DEMO_URL = storeUrl(DEMO_SLUG, `/t/${DEMO_TABLE_TOKEN}`);