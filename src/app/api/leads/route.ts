import { createHmac } from "node:crypto";
import { database } from "../../../server/database.ts";
import { acceptLead, normalize, businessDate } from "../../../server/lead.ts";
import manifest from "../../../../docs/foundation-baseline.json";
export const runtime = "nodejs";

function settings() {
  const { APP_ENV, AUTH_BASE_URL, INTAKE_KEY, INTAKE_DESTINATION } =
    process.env;
  if (
    !["development", "test"].includes(APP_ENV ?? "") ||
    !AUTH_BASE_URL ||
    !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(AUTH_BASE_URL) ||
    !INTAKE_KEY ||
    INTAKE_KEY.length < 43 ||
    !(
      INTAKE_DESTINATION === "MOCK" ||
      (INTAKE_DESTINATION === "TEST" && APP_ENV === "development")
    )
  )
    return;
  return {
    origin: AUTH_BASE_URL,
    key: INTAKE_KEY,
    destination: INTAKE_DESTINATION,
  };
}
function reply(
  status: number,
  body: object = {},
  headers: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}
export async function GET(req: Request) {
  const s = settings();
  if (!s || req.headers.get("host") !== new URL(s.origin).host)
    return reply(200, { services: [] });
  try {
    const services = await database().service.findMany({
      where: { active: true },
      select: { code: true, name: true },
      orderBy: { name: "asc" },
    });
    return reply(200, { services });
  } catch {
    return reply(503);
  }
}
async function read(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return;
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > 16384) {
      await reader.cancel();
      return;
    }
    parts.push(value);
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(parts)),
  );
}
async function allowed(bucket: string, max: number) {
  const [result] = await database().$queryRaw<
    { ok: boolean }[]
  >`SELECT public.intake_hit(${bucket},${max}::int) AS ok`;
  return result.ok;
}
export async function POST(req: Request) {
  const s = settings();
  if (!s) return reply(404);
  if (
    req.headers.get("origin") !== s.origin ||
    req.headers.get("host") !== new URL(s.origin).host ||
    new URL(req.url).search ||
    (req.headers.get("sec-fetch-site") &&
      req.headers.get("sec-fetch-site") !== "same-origin")
  )
    return reply(403);
  if (req.headers.get("content-type") !== "application/json") return reply(415);
  const key = req.headers.get("idempotency-key");
  if (!key) return reply(400);
  if (Number(req.headers.get("content-length")) > 16384) return reply(413);
  const limited = () => reply(429, {}, { "Retry-After": "60" });
  try {
    if (!(await allowed("site", 180))) return limited();
    const raw = await read(req).catch(() => null);
    if (raw === undefined) return reply(413);
    if (!raw || Object.getPrototypeOf(raw) !== Object.prototype)
      return reply(400);
    const { page, property, company, consent, ...input } = raw;
    if (
      typeof page !== "string" ||
      !page.endsWith(".html") ||
      !Object.hasOwn(manifest.files, page) ||
      consent !== true ||
      company !== "" ||
      (property !== undefined &&
        (typeof property !== "string" ||
          property.length > 500 ||
          /[\u0000-\u001f]/.test(property)))
    )
      return reply(400);
    const ctx = {
      source: "website" as const,
      requestKey: key,
      consent: { version: "service-request-v1", at: new Date() },
      web: {
        page,
        destination: s.destination as "MOCK" | "TEST",
        property: property?.trim() || undefined,
      },
    };
    const data = normalize(input, ctx);
    if (
      !data ||
      (data.preferredDate &&
        data.preferredDate.toISOString().slice(0, 10) <
          businessDate(new Date()))
    )
      return reply(400);
    for (const contact of [data.email?.toLowerCase(), data.phone]) {
      if (
        contact &&
        !(await allowed(
          createHmac("sha256", s.key).update(contact).digest("hex"),
          8,
        ))
      )
        return limited();
    }
    const outcome = await acceptLead(database(), input, ctx);
    if (outcome.status === "accepted")
      return reply(200, { reference: outcome.reference });
    return reply(
      outcome.status === "invalid"
        ? 400
        : outcome.status === "conflict"
          ? 409
          : 503,
    );
  } catch {
    return reply(503);
  }
}
