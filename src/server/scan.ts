import { createConnection } from "node:net";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

export class Blocked extends Error {
  constructor() {
    super("Media unavailable. A clean scan is required.");
  }
}
async function query(bytes?: Uint8Array) {
  return new Promise<string>((ok, fail) => {
    const socket = createConnection({ host: "127.0.0.1", port: 13310 });
    const timer = setTimeout(() => socket.destroy(new Blocked()), 8000);
    let reply = "";
    socket.on("connect", () => {
      if (!bytes) {
        socket.write("zVERSION\0");
        return;
      }
      socket.write("zINSTREAM\0");
      for (let n = 0; n < bytes.length; n += 65536) {
        const part = bytes.subarray(n, n + 65536),
          size = Buffer.alloc(4);
        size.writeUInt32BE(part.length);
        socket.write(size);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (chunk) => {
      reply += chunk.toString("ascii");
      if (reply.length > 512) socket.destroy(new Blocked());
      else if (reply.endsWith("\0")) {
        ok(reply.slice(0, -1));
        socket.destroy();
      }
    });
    socket.once("error", () => fail(new Blocked()));
    socket.once("close", () => {
      clearTimeout(timer);
      fail(new Blocked());
    });
  });
}
export function requireClean(
  version: string,
  result: string,
  now = Date.now(),
) {
  const match = /^ClamAV [0-9.]+\/\d+\/(.+)$/.exec(version);
  const age = match ? now - Date.parse(match[1] + " UTC") : NaN;
  if (
    result !== "stream: OK" ||
    !Number.isFinite(age) ||
    age < -3600000 ||
    age > 7 * 86400000
  )
    throw new Blocked();
}
export async function scan(bytes: Uint8Array) {
  if (!bytes.length || bytes.byteLength > 6 * 1024 * 1024) throw new Blocked();
  const version = await query();
  requireClean(version, await query(bytes));
}
let active = 0;
export async function quarantine(raw: Buffer, format: string) {
  if (active >= 2) throw new Blocked();
  active++;
  try {
    await scan(raw);
    const body = await new Promise<Buffer>((ok, fail) => {
      const script = resolve("scripts/private-decoder.mjs");
      const p = spawn(
        process.execPath,
        [
          "--max-old-space-size=96",
          "--permission",
          "--allow-addons",
          "--allow-fs-read=" + script,
          "--allow-fs-read=" + resolve("node_modules"),
          script,
          format,
        ],
        {
          windowsHide: true,
          env: {
            NODE_ENV: process.env.NODE_ENV,
            SystemRoot: process.env.SystemRoot,
            PATH: process.env.PATH,
            UV_THREADPOOL_SIZE: "1",
          },
          stdio: ["pipe", "pipe", "ignore"],
          timeout: 9000,
          killSignal: "SIGKILL",
        },
      );
      const parts: Buffer[] = [];
      let size = 0;
      p.stdout.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 4194312) p.kill("SIGKILL");
        else parts.push(chunk);
      });
      p.stdin.on("error", () => fail(new Blocked()));
      p.once("error", () => fail(new Blocked()));
      p.once("close", (code) =>
        code === 0 && size > 20 && size <= 4194312
          ? ok(Buffer.concat(parts))
          : fail(new Error("Invalid image")),
      );
      p.stdin.end(raw);
    });
    const bytes = new Uint8Array(body.subarray(8));
    await scan(bytes);
    return {
      bytes,
      width: body.readUInt32BE(),
      height: body.readUInt32BE(4),
      size: bytes.length,
    };
  } finally {
    active--;
  }
}
