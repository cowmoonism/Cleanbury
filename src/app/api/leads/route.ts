import codes from "../../../cms/zips.json" with { type: "json" };
import {
  appOrigins,
  challenge,
  validChallenge,
  heldServices,
  intakeMode,
  local,
} from "../../../server/launch.ts";
import { createHmac } from "node:crypto";
import { earlyResponse } from "../../../server/request-budget.ts";
import { database } from "../../../server/database.ts";
import { acceptLead, normalize, businessDate } from "../../../server/lead.ts";
export const runtime = "nodejs";

function settings(req: Request) {
  const { INTAKE_KEY, INTAKE_DESTINATION } = process.env;
  let origin: string;
  try {
    origin = appOrigins(process.env).website;
  } catch {
    return;
  }
  const live = !local(process.env);
  const mode = intakeMode(process.env, req.headers.get("x-cleanbury-probe"));
  if (
    !INTAKE_KEY ||
    INTAKE_KEY.length < 43 ||
    mode === "closed" ||
    (live ? INTAKE_DESTINATION !== "LIVE" : INTAKE_DESTINATION !== "MOCK")
  )
    return;
  return {
    origin,
    mode,
    // Rehearse the hosted proof on local V2 without ever changing destination.
    requireProof: live || process.env.WEBSITE_V2 === "enabled",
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
  const s = settings(req);
  if (!s || req.headers.get("host") !== new URL(s.origin).host)
    return reply(200, { services: [] });
  const early = earlyResponse("services", req);
  if (early) return early;
  try {
    const services = await database().service.findMany({
      where: { active: true },
      select: { code: true, name: true },
      orderBy: { name: "asc" },
    });
    return reply(200, {
      services: s.requireProof
        ? services.filter((o) => !heldServices.includes(o.code))
        : services,
      ...(s.requireProof ? { challenge: challenge(s.key) } : {}),
    });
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
  const s = settings(req);
  if (!s) return reply(404);
  const early = earlyResponse("intake", req);
  if (early) return early;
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
    const proof = req.headers.get("x-request-proof") || "";
    if (
      s.requireProof &&
      (!validChallenge(proof, s.key) ||
        req.headers.get("sec-fetch-site") !== "same-origin")
    )
      return reply(403);
    if (
      s.requireProof &&
      !(await allowed(
        createHmac("sha256", s.key)
          .update("form:" + proof)
          .digest("hex"),
        5,
      ))
    )
      return limited();
    if (!(await allowed("site", s.requireProof ? 60 : 180))) return limited();
    const raw = await read(req).catch(() => null);
    if (raw === undefined) return reply(413);
    if (!raw || Object.getPrototypeOf(raw) !== Object.prototype)
      return reply(400);
    const { page, landingPage, ctaPage, property, company, consent, ...input } =
      raw;
    if (
      typeof input.zip !== "string" ||
      !/^[0-9]{5}$/.test(input.zip) ||
      consent !== true ||
      company !== "" ||
      (property !== undefined &&
        (typeof property !== "string" ||
          property.length > 500 ||
          /[\u0000-\u001f]/.test(property)))
    )
      return reply(400);
    // A single-state ZCTA is a hint only. City and property require confirmation.
    if (!input.state && !input.city) {
      const state = Object.entries(codes).find(([, list]) =>
        list.includes(input.zip),
      )?.[0];
      if (state) input.state = state;
    }
    const ctx = {
      source: "website" as const,
      requestKey: key,
      consent: {
        version: s.requireProof ? "service-request-v2" : "service-request-v1",
        at: new Date(),
      },
      web: {
        page,
        landingPage,
        ctaPage,
        destination: s.destination as "MOCK" | "LIVE",
        property: property?.trim() || undefined,
      },
    };
    const data = normalize(input, ctx);
    if (
      !data ||
      (s.requireProof && heldServices.includes(data.requestedCode)) ||
      (s.mode === "synthetic" &&
        (data.firstName !== "Synthetic" ||
          !data.email?.endsWith("@example.invalid") ||
          data.phone ||
          data.street ||
          data.comments ||
          property?.trim())) ||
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
