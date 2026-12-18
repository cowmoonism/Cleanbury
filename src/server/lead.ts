import "server-only";
import { campaignValue, validRoute } from "../../assets/website-attribution.js";
import { heldServices } from "./launch.ts";
import { createHash, randomUUID } from "node:crypto";
import type { Database } from "./database.ts";

const limits = {
  firstName: 80,
  lastName: 80,
  phone: 32,
  email: 254,
  street: 160,
  unit: 50,
  city: 80,
  state: 2,
  zip: 10,
  requestedCode: 64,
  preferredDate: 10,
  comments: 2000,
  utmSource: 100,
  utmMedium: 100,
  utmTerm: 100,
  utmContent: 100,
  utmCampaign: 100,
};
type Field = keyof typeof limits;
export type Submission = Partial<Record<Field, string>> & {
  firstName: string;
  requestedCode: string;
  preferredStart?: number;
  preferredEnd?: number;
};
export type Context = {
  requestKey: string;
  source: "website" | "demo" | "test";
  web?: {
    page: string;
    landingPage?: string;
    ctaPage?: string;
    destination: "MOCK" | "TEST" | "LIVE";
    property?: string;
  };
  consent?: { version: string; at: Date };
};
type Outcome =
  | { status: "accepted"; reference: string }
  | { status: "invalid" | "conflict" | "unavailable" };
type Receipt = Outcome & { correlationId: string };
const states = new Set(
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(
    " ",
  ),
);

export function validState(code: string) {
  return states.has(code);
}

export function businessDate(time: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(time);
}

function parse(input: unknown, ctx: Context) {
  if (ctx.web) {
    const { page, landingPage, ctaPage, destination } = ctx.web;
    const probe = destination === "TEST" && page === "telegram-test.html";
    if (
      (!probe && !validRoute(page)) ||
      ((landingPage !== undefined || ctaPage !== undefined) &&
        (!validRoute(landingPage) || !validRoute(ctaPage)))
    )
      return;
  }
  if (
    !input ||
    typeof input !== "object" ||
    Object.getPrototypeOf(input) !== Object.prototype ||
    Object.keys(input).some(
      (k) =>
        !Object.hasOwn(limits, k) &&
        k !== "preferredStart" &&
        k !== "preferredEnd",
    ) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      ctx.requestKey,
    ) ||
    !["website", "demo", "test"].includes(ctx.source)
  )
    return;
  const submitted = input as Record<string, unknown>;
  const fields: Partial<Record<Field, string>> = {};
  for (const key of Object.keys(limits) as Field[]) {
    const raw = submitted[key];
    if (raw === undefined) continue;
    if (
      typeof raw !== "string" ||
      raw.length > limits[key] ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw) ||
      (key !== "comments" && /[\r\n\t]/.test(raw))
    )
      return;
    const value = raw.trim();
    if (!value) continue;
    if (
      ctx.web?.landingPage &&
      key.startsWith("utm") &&
      !campaignValue(key, value)
    )
      return;
    fields[key] = value;
  }
  const { firstName, requestedCode, preferredDate, ...rest } = fields;
  if (
    !firstName ||
    !requestedCode ||
    (process.env.APP_ENV === "production" &&
      heldServices.includes(requestedCode)) ||
    !/^[a-z0-9-]+$/.test(requestedCode) ||
    (!rest.phone && !rest.email)
  )
    return;
  if (rest.phone) {
    const digits = rest.phone.replace(/[\s().-]/g, "");
    if (!/^(?:\+?1)?[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return;
    rest.phone = "+1" + digits.slice(-10);
  }
  if (rest.email) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rest.email)) return;
    const [local, domain] = rest.email.split("@");
    rest.email = local + "@" + domain.toLowerCase();
  }
  if (rest.state) {
    rest.state = rest.state.toUpperCase();
    if (!states.has(rest.state)) return;
  }
  if (rest.zip && !/^\d{5}(-\d{4})?$/.test(rest.zip)) return;
  const date = preferredDate
    ? new Date(preferredDate + "T00:00:00Z")
    : undefined;
  if (
    date &&
    (!Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0, 10) !== preferredDate ||
      preferredDate?.startsWith("0000"))
  )
    return;
  const { preferredStart: start, preferredEnd: end } = submitted;
  if (start !== undefined || end !== undefined) {
    if (
      !date ||
      typeof start !== "number" ||
      typeof end !== "number" ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= end ||
      end > 1440
    )
      return;
  }
  if (
    ctx.consent &&
    (!/^[a-z0-9._-]{1,64}$/i.test(ctx.consent.version) ||
      !(ctx.consent.at instanceof Date) ||
      !Number.isFinite(ctx.consent.at.valueOf()))
  )
    return;
  return {
    firstName,
    requestedCode,
    ...rest,
    preferredDate: date,
    preferredStart: start as number | undefined,
    preferredEnd: end as number | undefined,
    requestKey: ctx.requestKey,
    source: ctx.source,
    consentVersion: ctx.consent?.version,
    consentAt: ctx.consent?.at,
  };
}

function stripUnknownCampaign(data: NonNullable<ReturnType<typeof parse>>) {
  for (const key of [
    "utmSource",
    "utmMedium",
    "utmCampaign",
    "utmTerm",
    "utmContent",
  ] as const)
    if (!campaignValue(key, data[key])) delete data[key];
  return data;
}

export function normalize(input: unknown, ctx: Context) {
  const data = parse(input, ctx);
  return data && stripUnknownCampaign(data);
}

export async function acceptLead(
  db: Database,
  input: unknown,
  ctx: Context,
): Promise<Receipt> {
  const correlationId = randomUUID();
  function finish(outcome: Outcome): Receipt {
    console.info(
      JSON.stringify({
        event: "lead.intake",
        correlationId,
        result: outcome.status,
      }),
    );
    return { ...outcome, correlationId };
  }
  const data = parse(input, ctx);
  if (!data) return finish({ status: "invalid" });
  const digest = createHash("sha256")
    .update(
      JSON.stringify(
        ctx.web ? { ...data, consentAt: undefined, web: ctx.web } : data,
      ),
    )
    .digest("hex");
  // V1 passed through unreviewed campaign text. Preserve its exact replay
  // digest for lost receipts across upgrades but never store the text again.
  stripUnknownCampaign(data);
  try {
    // Serialize only requests with this key. READ COMMITTED sees the prior commit after waiting.
    const outcome = await db.$transaction(
      async (tx): Promise<Outcome> => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${data.requestKey}::text,0))`;
        const existing = await tx.lead.findUnique({
          where: { requestKey: data.requestKey },
          select: { digest: true, reference: true },
        });
        if (existing)
          return existing.digest === digest
            ? { status: "accepted", reference: existing.reference }
            : { status: "conflict" };
        if (
          !(await tx.service.findFirst({
            where: { code: data.requestedCode, active: true },
            select: { code: true },
          }))
        )
          return { status: "invalid" };
        const reference =
          "CB-" + randomUUID().replaceAll("-", "").slice(-16).toUpperCase();
        const { id: leadId } = await tx.lead.create({
          data: { ...data, digest, reference },
          select: { id: true },
        });
        if (ctx.web)
          await tx.websiteSubmission.create({
            data: { leadId, ...ctx.web },
            select: { leadId: true },
          });
        await tx.outboxEvent.create({ data: { leadId }, select: { id: true } });
        await tx.auditEvent.create({
          data: { leadId, correlationId },
          select: { id: true },
        });
        return { status: "accepted", reference };
      },
      { isolationLevel: "ReadCommitted" },
    );
    return finish(outcome);
  } catch {
    return finish({ status: "unavailable" });
  }
}
