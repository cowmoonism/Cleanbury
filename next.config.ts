import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: [
    "better-auth",
    "@prisma/adapter-pg",
    "@playwright/test",
  ],
  async headers() {
    const headers = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Cache-Control", value: "private, no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      {
        key: "Content-Security-Policy",
        value:
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      },
    ];
    return [
      "/admin/:path*",
      "/api/staff/:path*",
      "/api/crm/:path*",
      "/api/cms/:path*",
    ].map((source) => ({
      source,
      headers,
    }));
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/api/site/index" },
        { source: "/:file([a-z0-9-]+).html", destination: "/api/site/:file" },
        { source: "/sitemap.xml", destination: "/api/site/sitemap" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};
export default config;
