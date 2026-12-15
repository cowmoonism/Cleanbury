import { scan } from "../../../../server/scan.ts";
import { database } from "../../../../server/database.ts";
import { uuid } from "../../../../server/cms/validation.ts";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!["development", "test"].includes(process.env.APP_ENV || ""))
    return new Response(null, { status: 404 });
  const { id } = await params;
  const headers = {
    "Content-Type": "image/webp",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
  try {
    const image =
      uuid(id) &&
      (await database().publishedImage.findUnique({ where: { id } }));
    if (image) await scan(image.bytes);
    return image
      ? new Response(new Uint8Array(image.bytes), { headers })
      : new Response(null, { status: 404, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
