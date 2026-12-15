import sharp from "sharp";
// Single job per child. No filenames, database connections or application secrets.
sharp.cache(false);
sharp.concurrency(1);
try {
  const parts = [];
  let n = 0;
  for await (const chunk of process.stdin) {
    n += chunk.length;
    if (n > 6291456) throw Error();
    parts.push(chunk);
  }
  const image = sharp(Buffer.concat(parts), {
    failOn: "warning",
    limitInputPixels: 12000000,
  });
  const m = await image.metadata();
  if (
    m.format !== process.argv[2] ||
    m.width > 4096 ||
    m.height > 4096 ||
    (m.pages ?? 1) !== 1
  )
    throw Error();
  const { data, info } = await image
    .rotate()
    .webp({ quality: 86 })
    .toBuffer({ resolveWithObject: true });
  if (data.length > 4194304) throw Error();
  const dimensions = Buffer.alloc(8);
  dimensions.writeUInt32BE(info.width);
  dimensions.writeUInt32BE(info.height, 4);
  process.stdout.write(dimensions);
  process.stdout.write(data);
} catch {
  process.exitCode = 1;
}
