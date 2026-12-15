import { scan } from "../../../server/scan.ts";
import { current, lock, staff } from "../../../server/staff/runtime.ts";
import { connect, type Database } from "../../../server/database.ts";
import { apply, log, type Operation } from "../../../server/cms/workflow.ts";
import { imageData } from "../../../server/cms/images.ts";
import { Rejected, ensure, uuid } from "../../../server/cms/validation.ts";

const pool = globalThis as typeof globalThis & { cms?: Database };
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};
async function bounded(req: Request, max: number) {
  const reader = req.body?.getReader();
  ensure(reader);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > max) {
      await reader.cancel();
      throw new Rejected("File or request too large.", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
async function handler(req: Request) {
  if (!["development", "test"].includes(process.env.APP_ENV || ""))
    return new Response(null, { status: 404 });
  let actor = "",
    action = "access",
    item = "website",
    revision: string | undefined;
  try {
    const { origin } = staff();
    const get = req.method === "GET";
    if (
      req.headers.get("host") !== new URL(origin).host ||
      (!get && req.headers.get("origin") !== origin)
    )
      throw Error();
    const session = await current(req.headers);
    actor = session?.user.id || "";
    if (!session?.verified || session.user.role !== "OWNER") throw Error();
    const db = (pool.cms ??= connect(process.env, "cb_cms"));
    const search = new URL(req.url).searchParams;
    const upload = !get && search.get("upload") === "1";
    const id = search.get("image") || "";
    if (get) ensure(uuid(id));
    if (!get && !upload)
      ensure(req.headers.get("content-type") === "application/json");
    const b: Operation =
      get || upload
        ? {}
        : JSON.parse((await bounded(req, 65536)).toString("utf8"));
    action = get
      ? "image"
      : upload
        ? "upload"
        : typeof b.action === "string" && /^[a-z]{1,20}$/.test(b.action)
          ? b.action
          : "invalid";
    if (typeof b.item === "string" && /^[a-zA-Z0-9 /-]{1,100}$/.test(b.item))
      item = b.item;
    if (typeof b.revision === "string" && uuid(b.revision))
      revision = b.revision;
    const media = upload
      ? await imageData(await bounded(req, 4194304), req.headers)
      : null;
    return await db.$transaction(async (tx) => {
      await lock(tx);
      const now = Date.now();
      await tx.session.findFirstOrThrow({
        where: {
          id: session.id,
          userId: actor,
          verifiedAt: { not: null },
          expiresAt: { gt: new Date(now) },
          createdAt: { gt: new Date(now - 28800000) },
          seenAt: { gt: new Date(now - 1800000) },
          user: { enabled: true, twoFactorEnabled: true, role: "OWNER" },
        },
        select: { id: true },
      });
      if (get) {
        const image = await tx.siteMedia.findFirst({
          where: { id, archived: false },
          select: { bytes: true },
        });
        ensure(image, "Image unavailable.", 404);
        await scan(image.bytes);
        return new Response(new Uint8Array(image.bytes), {
          headers: { ...headers, "Content-Type": "image/webp" },
        });
      }
      if (media) {
        const asset = await tx.siteMedia.create({
          data: { ...media, actor },
          select: { id: true },
        });
        await log(tx, actor, "upload", asset.id);
        return Response.json(asset, { headers });
      }
      return Response.json(await apply(tx, actor, b), { headers });
    });
  } catch (e) {
    try {
      if (actor)
        await log(
          (pool.cms ??= connect(process.env, "cb_cms")),
          actor,
          action,
          item,
          revision,
          false,
        );
    } catch {
      return Response.json(
        { error: "Service unavailable." },
        { headers, status: 503 },
      );
    }
    const denied =
      e instanceof Rejected
        ? e
        : new Rejected(
            "Unable to process this request. Verify your session and access.",
            403,
          );
    return Response.json(
      { error: denied.message },
      { headers, status: denied.status },
    );
  }
}
export const GET = handler;
export const POST = handler;
