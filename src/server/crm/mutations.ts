import { expandedDesk } from "../release.ts";
import { v2 } from "./operator.ts";
import { noteText } from "./note-text.ts";
import "server-only";
import { changeSite, complete, proof } from "./site.ts";
import { uniqueServices } from "./money.ts";
import { heldServices } from "../launch.ts";
import { openStages } from "../../crm/time.ts";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { normalize, validState } from "../lead.ts";
import { transitions, type Entity, type Data } from "../../crm/shared.ts";
import type { Tx } from "../staff/runtime.ts";
import type { LeadStatus, JobStage } from "../../../generated/prisma/client.ts";

export class Invalid extends Error {}
export class Conflict extends Invalid {}
export function check(
  ok: unknown,
  message = "Check the submitted fields.",
): asserts ok {
  if (!ok) throw new Invalid(message);
}
export function id(s: string) {
  check(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(s));
  return s;
}
export function fields(b: Data, names: string) {
  const valid = names.split(" ");
  check(Object.keys(b).every((k) => valid.includes(k)));
}
function date(s: string) {
  if (!s) return null;
  const d = new Date(s + "T00:00:00Z");
  check(
    /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(d.getTime()) &&
      d.toISOString().slice(0, 10) === s &&
      d.getUTCFullYear() >= 1,
  );
  return d;
}
function minutes(s: string) {
  if (!s) return undefined;
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(s));
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
}
const contactKeys = "firstName lastName phone email",
  locationKeys = "street unit city state zip";
function contact(b: Data) {
  const v = normalize(
    {
      firstName: b.firstName,
      lastName: b.lastName,
      phone: b.phone,
      email: b.email,
      requestedCode: "duct",
    },
    { source: "demo", requestKey: randomUUID() },
  );
  check(v, "Enter a name and valid email or US phone number.");
  return {
    firstName: v.firstName,
    lastName: v.lastName || null,
    phone: v.phone || null,
    email: v.email || null,
  };
}
function address(b: Data) {
  const {
    street,
    city,
    state,
    zip,
    unit,
    sizeSqFt,
    hvac,
    dryer,
    chimney,
    access,
  } = b;
  const region = state?.toUpperCase();
  if (access) noteText(access);
  check(
    street &&
      street.length <= 160 &&
      city &&
      city.length <= 80 &&
      validState(region) &&
      /^\d{5}(-\d{4})?$/.test(zip) &&
      (!unit || unit.length <= 50),
    "A street, city, state and ZIP code are required.",
  );
  check(!sizeSqFt || /^[1-9]\d{0,7}$/.test(sizeSqFt));
  check(
    [hvac, dryer, chimney].every((v) => !v || v.length <= 300) &&
      (!access || access.length <= 500),
  );
  return {
    street,
    city,
    state: region,
    zip,
    unit: unit || null,
    sizeSqFt: sizeSqFt ? Number(sizeSqFt) : null,
    hvac: hvac || null,
    dryer: dryer || null,
    chimney: chimney || null,
    access: access || null,
  };
}
function ref(prefix: string) {
  return prefix + "-" + randomBytes(8).toString("hex").toUpperCase();
}
// Only server operations supply linked record IDs, never a note request field.
// Validate prose before appending UUIDs whose digit runs can resemble card numbers.
export function recordNoteBody(
  body: string,
  linkedIds: readonly string[] = [],
) {
  noteText(body);
  const text = [body, ...linkedIds.map(id)].join(" · ");
  check(text.length <= 2000);
  return text;
}

export async function mutate(
  tx: Tx,
  actor: string,
  role: string,
  entity: Entity,
  action: string,
  b: Data,
  correlationId: string,
  linkedIds: readonly string[] = [],
) {
  const audit = async (kind: Entity, target: string, event: string) =>
    tx.activity.create({
      data: {
        actor,
        entity: kind,
        target,
        action: event,
        success: true,
        correlationId,
      },
      select: { id: true },
    });
  const active = async (key: string) =>
    tx.customer.findFirstOrThrow({
      where: { id: id(key), archivedAt: null },
      select: { id: true },
    });
  async function person(existing?: string) {
    if (existing) {
      await active(existing);
      return existing;
    }
    const data = contact(b);
    const matches = await tx.customer.findMany({
      where: {
        OR: [
          ...(data.email
            ? [{ email: { equals: data.email, mode: "insensitive" as const } }]
            : []),
          ...(data.phone ? [{ phone: data.phone }] : []),
        ],
        ...(action === "edit" ? { id: { not: id(b.id) } } : {}),
      },
      select: { id: true },
      take: 1,
    });
    check(
      !matches.length || b.reviewed === "yes",
      "Possible duplicate contact. Review existing customers before confirming a distinct record.",
    );
    const c =
      action === "edit"
        ? await tx.customer.update({
            where: { id: id(b.id), archivedAt: null },
            data,
            select: { id: true },
          })
        : await tx.customer.create({ data, select: { id: true } });
    await audit("customers", c.id, action === "edit" ? "edited" : "created");
    return c.id;
  }
  async function place(customerId: string, existing?: string) {
    if (existing) {
      await tx.property.findFirstOrThrow({
        where: { customerId, id: id(existing), archivedAt: null },
        select: { id: true },
      });
      return existing;
    }
    if (action === "edit" || action === "confirmSite") {
      const k = id(b.id);
      const changed = await changeSite(
        tx,
        actor,
        k,
        customerId,
        b.version,
        action === "edit" ? address(b) : undefined,
      );
      const event = await audit(
        "properties",
        k,
        action === "edit" ? "edited" : "snapshot",
      );
      if (changed || action === "confirmSite")
        await tx.recordNote.create({
          data: {
            activityId: event.id,
            body: changed
              ? "Address changed. Future appointments need confirmation."
              : "Service address confirmed at property revision " + b.version,
          },
        });
      return k;
    }
    const data = address(b);
    if (expandedDesk()) {
      const normalizeSite = (s: string | null) =>
        s?.trim().toLowerCase().replace(/\s+/g, " ") || "";
      const candidates = await tx.property.findMany({
        where: {
          customerId,
          state: data.state,
          zip: { startsWith: data.zip.slice(0, 5) },
          archivedAt: null,
        },
        select: { street: true, unit: true, city: true },
      });
      check(
        !candidates.some((p) =>
          (["street", "unit", "city"] as const).every(
            (k) => normalizeSite(p[k]) === normalizeSite(data[k]),
          ),
        ),
        "This property already exists. Select the existing address.",
      );
    }
    if (action === "convert")
      check(
        complete(data),
        "Please enter the complete service address before confirming this appointment.",
      );
    const prop = await tx.property.create({
      data: {
        customerId,
        ...data,
        ...(action === "convert" ? proof(actor, 1) : {}),
      },
      select: { id: true },
    });
    await audit(
      "properties",
      prop.id,
      action === "edit" ? "edited" : "created",
    );
    return prop.id;
  }
  async function job(
    customerId: string,
    propertyId: string,
    codes: string[],
    leadId?: string,
    intent?: { createdBy: string; requestKey: string; digest: string },
  ) {
    check(
      role !== "DISPATCHER" &&
        codes.length > 0 &&
        codes.length <= 12 &&
        ((process.env.APP_ENV !== "production" && !v2()) ||
          !codes.some((code) => heldServices.includes(code))) &&
        new Set(codes).size === codes.length,
    );
    uniqueServices(codes);
    const at = new Date();
    const selected = await tx.service.findMany({
      where: { code: { in: codes }, active: true },
      select: {
        code: true,
        name: true,
        prices: {
          where: { effectiveFrom: { lte: at } },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
          select: {
            effectiveFrom: true,
            kind: true,
            cents: true,
            currency: true,
          },
        },
      },
    });
    check(selected.length === codes.length, "Select active services.");
    const lines = selected.map((entry) => {
      check(
        entry.prices[0],
        "A selected service has no active price revision.",
      );
      return { name: entry.name, serviceCode: entry.code, ...entry.prices[0] };
    });
    const saved = await tx.job.create({
      data: { reference: ref("JB"), customerId, propertyId, leadId, ...intent },
      select: { id: true },
    });
    await tx.jobLine.createMany({
      data: lines.map((line) => ({ ...line, jobId: saved.id })),
    });
    await audit("jobs", saved.id, "created");
    await audit("jobs", saved.id, "snapshot");
    return saved.id;
  }
  const where = { id: b.id ? id(b.id) : undefined };
  if (action === "note") {
    fields(b, "id body");
    const key = id(b.id);
    const body = recordNoteBody(b.body, linkedIds);
    const found =
      entity === "customers"
        ? await tx.customer.count({ where: { ...where, archivedAt: null } })
        : entity === "properties"
          ? await tx.property.count({
              where: {
                ...where,
                customer: { archivedAt: null },
                archivedAt: null,
              },
            })
          : entity === "leads"
            ? await tx.lead.count({ where })
            : await tx.job.count({ where });
    check(found === 1);
    const event = await audit(entity, key, "note");
    await tx.recordNote.create({
      data: { activityId: event.id, body },
    });
    return key;
  }
  if (entity === "leads" && action === "create") {
    fields(
      b,
      contactKeys +
        " " +
        locationKeys +
        " requestedCode preferredDate preferredStart preferredEnd comments requestKey",
    );
    const { requestKey, preferredStart, preferredEnd, ...other } = b;
    const data = normalize(
      {
        ...other,
        preferredStart: minutes(preferredStart),
        preferredEnd: minutes(preferredEnd),
      },
      { source: "demo", requestKey },
    );
    check(
      data,
      "Check the contact, service and date. A time window needs a date and both times in order.",
    );
    const { consentAt, consentVersion, ...input } = data;
    check(!consentAt && !consentVersion);
    const digest = createHash("sha256")
      .update(JSON.stringify([actor, input]))
      .digest("hex");
    await tx.service.findFirstOrThrow({
      where: { code: data.requestedCode, active: true },
      select: { code: true },
    });
    const entry = await tx.lead.create({
      data: { ...input, source: "manual", digest, reference: ref("CB") },
      select: { id: true },
    });
    await audit(entity, entry.id, "created");
    return entry.id;
  }
  if (entity === "customers") {
    if (action === "restore" && expandedDesk()) {
      fields(b, "id version");
      if (!["OWNER", "ADMINISTRATOR"].includes(role)) throw Error();
      const key = id(b.id);
      const record = await tx.customer.findUniqueOrThrow({
        where: { id: key },
        select: { archivedAt: true, updatedAt: true, email: true, phone: true },
      });
      if (!record.archivedAt || record.updatedAt.toISOString() !== b.version)
        throw new Conflict("Customer changed. Refresh the profile.");
      check(
        !(await tx.customer.count({
          where: {
            archivedAt: null,
            OR: [
              ...(record.email
                ? [
                    {
                      email: {
                        equals: record.email,
                        mode: "insensitive" as const,
                      },
                    },
                  ]
                : []),
              ...(record.phone ? [{ phone: record.phone }] : []),
            ],
          },
        })),
        "An active contact matches this record. Review duplicates first.",
      );
      await tx.customer.update({
        where: {
          id: key,
          updatedAt: record.updatedAt,
          archivedAt: record.archivedAt,
        },
        data: { archivedAt: null },
        select: { id: true },
      });
      const event = await audit(entity, key, "edited");
      await tx.recordNote.create({
        data: { activityId: event.id, body: "Customer restored from archive." },
      });
      return key;
    }
    if (action === "archive") {
      fields(b, "id");
      check(role === "OWNER" || role === "ADMINISTRATOR");
      const key = id(b.id);
      check(
        !(await tx.job.count({
          where: { customerId: key, stage: { in: ["OPEN", "IN_PROGRESS"] } },
        })),
        "Resolve open jobs before archiving.",
      );
      await tx.customer.update({
        where: { id: key, archivedAt: null },
        data: { archivedAt: new Date() },
        select: { id: true },
      });
      await audit(entity, key, "archived");
      return key;
    }
    check(action === "edit" || action === "create");
    fields(
      b,
      contactKeys + " reviewed" + (action === "edit" ? " id version" : ""),
    );
    if (action === "edit" && (expandedDesk() || b.version)) {
      const current = await tx.customer.findFirstOrThrow({
        where: { id: id(b.id), archivedAt: null },
        select: { updatedAt: true },
      });
      if (current.updatedAt.toISOString() !== b.version)
        throw new Conflict(
          "This customer changed. Keep a copy of your edits and review the latest contact details before saving.",
        );
    }
    return person();
  }
  const propertyKeys = locationKeys + " sizeSqFt hvac dryer chimney access";
  if (entity === "properties") {
    check(["create", "edit", "confirmSite"].includes(action));
    fields(
      b,
      action === "confirmSite"
        ? "id version customerId"
        : propertyKeys +
            " customerId" +
            (action === "edit" ? " id version" : ""),
    );
    await active(b.customerId);
    return place(b.customerId);
  }
  if (entity === "jobs" && action === "create") {
    fields(b, "customerId propertyId codes leadId requestKey");
    check(role !== "DISPATCHER" && b.codes);
    const requestKey = id(b.requestKey);
    const digest = createHash("sha256")
      .update(
        JSON.stringify([
          "jobs.create",
          actor,
          b.customerId,
          b.propertyId,
          b.leadId || null,
          b.codes.split(",").sort(),
        ]),
      )
      .digest("hex");
    const saved = await tx.job.findUnique({
      where: { createdBy_requestKey: { createdBy: actor, requestKey } },
      select: { id: true, digest: true },
    });
    if (saved) {
      if (saved.digest !== digest)
        throw new Conflict(
          "This job request already exists with different details. Review the original job.",
        );
      return saved.id;
    }
    await active(b.customerId);
    check(b.propertyId);
    await place(b.customerId, b.propertyId);
    if (b.leadId)
      await tx.lead.findFirstOrThrow({
        where: {
          id: id(b.leadId),
          status: "CONVERTED",
          customerId: b.customerId,
          propertyId: b.propertyId,
        },
        select: { id: true },
      });
    check(b.codes);
    return job(
      b.customerId,
      b.propertyId,
      b.codes.split(","),
      b.leadId || undefined,
      { createdBy: actor, requestKey, digest },
    );
  }
  const key = id(b.id);
  if (entity === "leads" && ["edit", "assign", "convert"].includes(action)) {
    const existing = await tx.lead.findUniqueOrThrow({
      where: { id: key },
      select: {
        status: true,
        work: { select: { version: true, working: true } },
      },
    });
    if (["CONVERTED", "LOST"].includes(existing.status)) throw Error();
    if (String(existing.work?.version || 0) !== b.version)
      throw new Conflict(
        "This lead has been updated. Please review the latest information before saving.",
      );
    if (action === "edit") {
      fields(b, "id version " + contactKeys + " " + locationKeys);
      const clean = normalize(
        {
          firstName: b.firstName,
          lastName: b.lastName,
          email: b.email,
          phone: b.phone,
          street: b.street,
          unit: b.unit,
          city: b.city,
          state: b.state,
          zip: b.zip,
          requestedCode: "duct",
        },
        { source: "demo", requestKey: randomUUID() },
      );
      check(
        clean,
        "Enter a name and valid phone or email. Check the address fields.",
      );
      const working = {
        ...(existing.work?.working as Data),
        ...contact(b),
        street: clean.street || "",
        unit: clean.unit || "",
        city: clean.city || "",
        state: clean.state || "",
        zip: clean.zip || "",
      };
      await tx.leadWork.upsert({
        where: { leadId: key },
        create: { leadId: key, working },
        update: { working, version: { increment: 1 } },
      });
      await audit(entity, key, "edited");
      return key;
    }
  }
  if (action === "status") {
    fields(b, "id status from");
    const lead = entity === "leads";
    const old = lead
      ? (
          await tx.lead.findUniqueOrThrow({
            where: { id: key },
            select: { status: true },
          })
        ).status
      : (
          await tx.job.findUniqueOrThrow({
            where: { id: key },
            select: { stage: true },
          })
        ).stage;
    check(
      transitions[old]?.includes(b.status),
      "This status change is unavailable. Refresh the record.",
    );
    if (!lead && old !== b.from)
      throw new Conflict(
        "This job changed. Refresh before changing its status.",
      );
    if (lead && b.status === "LOST")
      await tx.leadWork.updateMany({
        where: { leadId: key },
        data: { followUp: null, version: { increment: 1 } },
      });
    if (v2() && !lead && ["CANCELLED", "COMPLETED"].includes(b.status)) {
      check(
        !(await tx.workAddition.count({
          where: { jobId: key, decision: "Proposed" },
        })),
        "Review pending additions first.",
      );
      const count = await tx.visit.count({
        where: { jobId: key, stage: "COMPLETED" },
      });
      check(
        b.status === "COMPLETED" ? count > 0 : !count,
        "Check approved visits before closing the job.",
      );
    }
    if (!lead && ["CANCELLED", "COMPLETED"].includes(b.status))
      check(
        !(await tx.visit.count({
          where: { jobId: key, stage: { in: openStages } },
        })),
        "Resolve open visits first.",
      );
    if (lead)
      await tx.lead.update({
        where: { id: key, status: old as LeadStatus },
        data: { status: b.status as LeadStatus },
        select: { id: true },
      });
    else
      await tx.job.update({
        where: { id: key, stage: old as JobStage },
        data: {
          stage: b.status as JobStage,
          ...(v2() ? { revision: { increment: 1 } } : {}),
        },
        select: { id: true },
      });
    await audit(entity, key, b.status);
    return key;
  }
  check(entity === "leads");
  if (action === "createJob") {
    fields(b, "id");
    const origin = await tx.lead.findFirstOrThrow({
      where: { id: key, status: "CONVERTED" },
      select: { customerId: true, propertyId: true, requestedCode: true },
    });
    check(origin.customerId && origin.propertyId);
    await active(origin.customerId);
    await place(origin.customerId, origin.propertyId);
    await job(
      origin.customerId,
      origin.propertyId,
      [origin.requestedCode],
      key,
    );
    return key;
  }
  if (action === "assign") {
    fields(b, "id assigneeId followUp version");
    await tx.lead.findFirstOrThrow({
      where: { id: key, status: { in: ["NEW", "CONTACTED", "QUALIFIED"] } },
      select: { id: true },
    });
    if (b.assigneeId)
      await tx.user.findFirstOrThrow({
        where: {
          id: b.assigneeId,
          enabled: true,
          role: { in: ["OWNER", "ADMINISTRATOR", "MANAGER", "DISPATCHER"] },
        },
        select: { id: true },
      });
    const values = {
      assigneeId: b.assigneeId || null,
      followUp: date(b.followUp),
    };
    await tx.leadWork.upsert({
      where: { leadId: key },
      create: { leadId: key, ...values },
      update: { ...values, version: { increment: 1 } },
    });
    await audit(entity, key, "assignment");
    return key;
  }
  check(action === "convert");
  fields(
    b,
    "id version customerId propertyId reviewed confirmed makeJob " +
      contactKeys +
      " " +
      propertyKeys,
  );
  check(b.confirmed === "yes" && (!b.propertyId || b.customerId));
  const original = await tx.lead.findFirstOrThrow({
    where: { id: key, status: "QUALIFIED", customerId: null },
    select: { requestedCode: true },
  });
  const customerId = await person(b.customerId);
  const propertyId = await place(customerId, b.propertyId);
  await tx.lead.update({
    where: { id: key, status: "QUALIFIED", customerId: null },
    data: { customerId, propertyId, status: "CONVERTED" },
    select: { id: true },
  });
  await tx.leadWork.updateMany({
    where: { leadId: key },
    data: { followUp: null, version: { increment: 1 } },
  });
  await audit(entity, key, "converted");
  if (b.makeJob === "yes")
    await job(customerId, propertyId, [original.requestedCode], key);
  return key;
}
