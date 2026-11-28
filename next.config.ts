import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Upload logo, QRIS, dan foto menu lewat Server Action (batas aplikasi 2 MB per gambar).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" }, // pratinjau tampilan di Admin memakai iframe dari alamat yang sama
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
