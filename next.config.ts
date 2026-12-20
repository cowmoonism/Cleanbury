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
    const rules = [
      "/admin/:path*",
      "/api/staff/:path*",
      "/api/crm/:path*",
      "/api/cms/:path*",
      "/privacy",
      "/terms",
      "/api/health",
      "/api/leads",
      "/api/images/:path*",
    ].map((source) => ({
      source,
      headers,
    }));
    return [
      ...rules,
      {
        source: "/assets/measurement.html",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src https://www.googletagmanager.com; connect-src https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com; img-src https://www.googletagmanager.com https://*.google-analytics.com; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
          },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=86400" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      ...["privacy", "terms"].map((slug) => ({
        source: "/" + slug + ".html",
        destination: "/" + slug,
        permanent: true,
      })),
      {
        source: "/index.html",
        has: [{ type: "host" as const, value: "cleanburycleaning\\.com" }],
        destination: "/",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...["privacy", "terms"].map((slug) => ({
          source: "/" + slug,
          has: [
            {
              type: "header" as const,
              key: "x-website-policy",
              value: "enabled",
            },
          ],
          destination: "/api/site/" + slug,
        })),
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
