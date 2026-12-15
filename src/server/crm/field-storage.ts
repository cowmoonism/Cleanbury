import "server-only";
import { decodeImage } from "../cms/images.ts";
import { categories } from "../../crm/field.ts";
import type { Tx } from "../staff/runtime.ts";
import { check, Invalid } from "./mutations.ts";
export type Upload = { category: string; bytes: Uint8Array<ArrayBuffer> };
export async function sanitize(req: Request): Promise<Upload> {
  const category = req.headers.get("x-category") || "";
  const file = req.headers.get("x-filename") || "";
  check(
    categories.includes(category) &&
      /^[a-z0-9][a-z0-9 _-]{0,89}\.(png|jpg|jpeg|webp)$/i.test(file),
    "Use a simple JPEG, PNG or WebP filename.",
  );
  const reader = req.body?.getReader();
  check(reader);
  let length = 0;
  const parts: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 6 * 1024 * 1024) {
      await reader.cancel();
      throw new Invalid("Select a file up to 6 MB.");
    }
    parts.push(value);
  }
  check(length);
  // In-memory quarantine. No original filename, metadata or source bytes are stored.
  try {
    const result = await decodeImage(Buffer.concat(parts), req.headers, file);
    return { category, bytes: result.bytes };
  } catch {
    throw new Invalid(
      "Use a single-frame JPEG, PNG or WebP up to 4096 px and 12 MP.",
    );
  }
}
interface PrivateStorage {
  put(
    tx: Tx,
    visitId: string,
    actor: string,
    upload: Upload,
  ): Promise<{ id: string }>;
  get(tx: Tx, visitId: string, id: string): Promise<Uint8Array<ArrayBuffer>>;
}
export const storage: PrivateStorage = {
  put: (tx, visitId, actor, upload) =>
    tx.fieldPhoto.create({
      data: { visitId, actor, ...upload },
      select: { id: true },
    }),
  async get(tx, visitId, id) {
    const p = await tx.fieldPhoto.findFirstOrThrow({
      where: { visitId, id },
      select: { bytes: true },
    });
    return new Uint8Array(p.bytes);
  },
};
