import { launch } from "../../server/launch.ts";
export const dynamic = "force-dynamic";
// Indexing requires a separate launch review, including production.
export function GET() {
  try {
    const s = launch(process.env);
    if (s.index)
      return new Response(
        "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nSitemap: " +
          s.website +
          "/sitemap.xml\n",
        {
          headers: {
            "content-type": "text/plain",
            "cache-control": "no-store",
          },
        },
      );
  } catch {
    /* Default to closed indexing. */
  }
  return new Response("User-agent: *\nDisallow: /\n", {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
