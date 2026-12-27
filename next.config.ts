import type { NextConfig } from "next";

const backend = process.env.SHELF_API_ORIGIN ?? "http://localhost:8080";
const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  // The dev server logs full addresses, and these carry a one-time sign-in or reset code.
  logging: { incomingRequests: { ignore: [/^\/mobile-auth\/(?:return|reset)(?:\?|$)/] } },
  async rewrites() {
    if (process.env.NEXT_PUBLIC_SHELF_NEON_AUTH === "true") return [];
    return { beforeFiles: [{ source: "/api/:path*", destination: backend + "/api/:path*" }] };
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
    ] }];
  },
};
export default config;
