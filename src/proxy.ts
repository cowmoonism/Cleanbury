import { NextRequest, NextResponse } from "next/server";

// Keep the old legal routes intact when the public presentation is rolled back.
export function proxy(request: NextRequest) {
  if (process.env.WEBSITE_V2 !== "enabled") return NextResponse.next();
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/site/"))
    return new NextResponse(null, {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    });
  if (path.endsWith(".html"))
    return new NextResponse(null, {
      status: 308,
      headers: {
        location: path.slice(0, -5),
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  const destination = request.nextUrl.clone();
  destination.pathname = "/api/site" + request.nextUrl.pathname;
  return NextResponse.rewrite(destination);
}
export const config = {
  matcher: [
    "/privacy",
    "/terms",
    "/privacy.html",
    "/terms.html",
    "/api/site/:path*",
  ],
};
