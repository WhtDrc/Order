import type { MetadataRoute } from "next";
import { getStoreSettings } from "@/lib/store";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const store = await getStoreSettings();
  return {
    name: store.name,
    short_name: store.name.slice(0, 12),
    start_url: "/",
    display: "standalone",
    background_color: "#f3f1ec",
    theme_color: store.primary_color,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
