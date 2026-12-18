import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const enabled = process.env.WEBSITE_V2 === "enabled";
  if (request.nextUrl.pathname.startsWith("/api/site/")) {
    return enabled
      ? new NextResponse(null, {
          status: 404,
          headers: { "X-Robots-Tag": "noindex, nofollow" },
        })
      : NextResponse.next();
  }
  // Resolve the route locally in beforeFiles. A URL rewrite can re-enter the
  // direct API guard when the listener and the public host differ.
  const headers = new Headers(request.headers);
  headers.set("x-website-policy", enabled ? "enabled" : "off");
  return NextResponse.next({ request: { headers } });
}
export const config = { matcher: ["/privacy", "/terms", "/api/site/:path*"] };
