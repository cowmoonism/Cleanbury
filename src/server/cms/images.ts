import sharp from "sharp";
import { mediaCategories } from "../../cms/model.ts";
import { ensure, plain, Rejected } from "./validation.ts";

export async function imageData(raw: Buffer, headers: Headers) {
  const read = (k: string) => decodeURIComponent(headers.get("x-" + k) || "");
  const filename = read("filename"),
    alt = read("alt"),
    caption = read("caption"),
    category = read("category");
  plain(alt, 200);
  plain(caption, 300);
  ensure(
    alt.trim() &&
      mediaCategories.includes(category) &&
      /^[a-z0-9][a-z0-9 _-]{0,89}\.(png|jpg|jpeg|webp)$/i.test(filename),
    "Use a simple filename, alt text and a supported category.",
  );
  return {
    filename,
    alt,
    caption,
    category,
    ...(await decodeImage(raw, headers, filename)),
  };
}

export async function decodeImage(
  raw: Buffer,
  headers: Headers,
  filename: string,
) {
  const type = filename
    .split(".")
    .pop()!
    .toLowerCase()
    .replace(/^jpg$/, "jpeg");
  ensure(headers.get("content-type") === "image/" + type);
  const signature =
    type === "jpeg"
      ? raw.subarray(0, 3).toString("hex") === "ffd8ff"
      : type === "png"
        ? raw.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        : raw.subarray(0, 4).toString() === "RIFF" &&
          raw.subarray(8, 12).toString() === "WEBP";
  ensure(signature, "Invalid image content.");
  try {
    const input = sharp(raw, { failOn: "warning", limitInputPixels: 12000000 });
    const meta = await input.metadata();
    ensure(
      meta.format === type &&
        meta.width <= 4096 &&
        meta.height <= 4096 &&
        (meta.pages ?? 1) === 1,
    );
    const { data, info } = await input
      .rotate()
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    ensure(data.length <= 4194304);
    return {
      bytes: new Uint8Array(data),
      size: data.length,
      width: info.width,
      height: info.height,
    };
  } catch {
    throw new Rejected(
      "Choose a valid single-frame image up to 4096 px and 12 megapixels.",
    );
  }
}
