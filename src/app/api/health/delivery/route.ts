import { launch } from "../../../../server/launch.ts";
import { database } from "../../../../server/database.ts";
export const dynamic = "force-dynamic";
// Independent alarm only. Do not configure this path as a restart check.
export async function GET(req: Request) {
  const reply = (status: number) =>
    new Response(null, {
      status,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  try {
    const { website } = launch(process.env);
    if (req.headers.get("host") !== new URL(website).host) return reply(404);
  } catch {
    return reply(404);
  }
  try {
    const [state] = await database().$queryRaw<
      { ok: boolean }[]
    >`SELECT NOT stale AND pending=0 AND failed=0 AS ok FROM public.delivery_status()`;
    return reply(state?.ok === true ? 204 : 503);
  } catch {
    return reply(503);
  }
}
