import { quotedServices } from "../../../server/catalog.ts";
import { operations, enabled } from "../../../server/crm/operations.ts";
import { restrictedCRM } from "../../../server/crm/operator.ts";
import {
  operationsProfile,
  recoveryOnly,
  recoveryRead,
  financeEnabled,
} from "../../../server/release.ts";
import { liveAreas } from "../../../server/launch.ts";
import { earlyResponse } from "../../../server/request-budget.ts";
import { critical, access } from "../../../crm/finance.ts";
import { limit } from "../../../server/staff/handler.ts";
import { verifyPassword } from "better-auth/crypto";
import { scan } from "../../../server/scan.ts";
import type { Upload } from "../../../server/crm/field-storage.ts";
import { randomUUID } from "node:crypto";
import { connect, type Database } from "../../../server/database.ts";
import { current, staff, lock, audit } from "../../../server/staff/runtime.ts";
import { board } from "../../../server/crm/board.ts";
import {
  plans,
  writeSchedule,
  SlotConflict,
  Conflict,
} from "../../../server/crm/schedule.ts";
import { retry } from "../../../server/crm/deliveries.ts";
import { read } from "../../../server/crm/query.ts";
import { mutate, Invalid, check } from "../../../server/crm/mutations.ts";
import { isArea, allowed, type Data } from "../../../crm/shared.ts";
export const runtime = "nodejs";
const pool = globalThis as typeof globalThis & { crmPool?: Database };
function reply(value: object, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "referrer-policy": "no-referrer",
    },
  });
}
async function parse(req: Request) {
  const reader = req.body?.getReader();
  check(reader);
  const data: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 131072) {
      await reader.cancel();
      throw new Invalid("Request too large.");
    }
    data.push(value);
  }
  const body: Data = JSON.parse(Buffer.concat(data).toString("utf8"));
  check(body && Object.getPrototypeOf(body) === Object.prototype);
  for (const [key, v] of Object.entries(body)) {
    check(
      /^[a-z][A-Za-z]*$/.test(key) &&
        typeof v === "string" &&
        v.length <=
          ((body.area === "operations" &&
            body.action === "book" &&
            key === "reminders") ||
          (body.area === "finance" && key === "lines")
            ? 100000
            : (body.area === "field" || body.area === "dispatch") &&
                ["report", "items"].includes(key)
              ? 100000
              : 2000) &&
        !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v),
    );
    body[key] = key === "password" ? v : v.trim();
  }
  return body;
}
export async function POST(req: Request) {
  const early = earlyResponse("crm", req);
  if (early) return early;
  const correlation = randomUUID();
  let actor: string | undefined, target: string | undefined;
  try {
    const { origin } = staff();
    const image = req.headers.has("x-category");
    if (
      req.headers.get("origin") !== origin ||
      req.headers.get("host") !== new URL(origin).host ||
      new URL(req.url).search ||
      (!image && req.headers.get("content-type") !== "application/json")
    )
      throw Error();
    const session = await current(req.headers);
    actor = session?.user.id;

    const { area, action, ...data }: Data = image
      ? {
          area: "field",
          action: "photo",
          id: req.headers.get("x-visit") || "",
          version: req.headers.get("x-version") || "",
          requestKey: req.headers.get("x-request-key") || "",
        }
      : await parse(req);
    if (!session?.verified) {
      if (
        !session &&
        financeEnabled() &&
        area === "finance" &&
        action === "pdf"
      )
        return reply({ error: "Sign in again to download this file." }, 401);
      throw Error();
    }
    if (action === "preflight" || (!image && action === "photo")) throw Error();
    if (/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(data.id))
      target = data.id;
    if (
      area !== "timeline" &&
      area !== "items" &&
      area !== "operations" &&
      area !== "finance" &&
      area !== "field" &&
      area !== "dispatch" &&
      (!isArea(area) || !allowed(session.user.role, area))
    )
      throw Error();
    if (
      restrictedCRM() &&
      ((!liveAreas.includes(area) &&
        !(area === "timeline" && operationsProfile()) &&
        !(area === "operations" && enabled())) ||
        image ||
        session.user.role !== "OWNER")
    )
      throw Error();
    if (recoveryOnly() && !recoveryRead(area, action))
      return reply({ error: "Read-only recovery. Changes are paused." }, 403);
    if ((area === "finance" || area === "items") && !financeEnabled())
      throw Error();
    if (area === "finance") {
      if (!access(session.user.role)) throw Error();
      if (action === "pdf" && !(await limit("pdf-" + actor, 12))) {
        await audit(
          staff().db,
          "finance-pdf",
          false,
          actor,
          target,
          correlation,
        );
        return Response.json(
          { error: "PDF limit reached. Retry in one minute." },
          {
            status: 429,
            headers: {
              "Cache-Control": "private, no-store",
              "Retry-After": "60",
            },
          },
        );
      }
      if (critical.includes(action)) {
        if (
          data.confirm !== "yes" ||
          !data.password ||
          !(await limit("finance-" + actor, 24))
        )
          throw Error();
        const { password } = await staff().db.account.findFirstOrThrow({
          where: { userId: session.user.id, providerId: "credential" },
          select: { password: true },
        });
        if (
          !password ||
          !(await verifyPassword({ hash: password, password: data.password }))
        )
          throw Error();
        delete data.password;
        delete data.confirm;
      }
    }
    const db = (pool.crmPool ??= connect(process.env, "cb_crm"));
    const execute = (attempt: string, file?: Upload) =>
      db.$transaction(async (tx) => {
        // Serialize with staff revocation and conversion. Never use client role or actor fields.
        await lock(tx);
        const now = new Date();
        const live = await tx.session.findFirstOrThrow({
          where: {
            id: session.id,
            userId: session.user.id,
            verifiedAt: { not: null },
            expiresAt: { gt: now },
            createdAt: { gt: new Date(now.getTime() - 28800000) },
            seenAt: { gt: new Date(now.getTime() - 1800000) },
            user: { enabled: true, twoFactorEnabled: true },
          },
          select: { user: { select: { role: true } } },
        });
        const role = live.user.role;
        if (restrictedCRM() && role !== "OWNER") throw Error();
        if (area === "timeline")
          return (await import("../../../server/crm/timeline.ts")).timeline(
            tx,
            session.user.id,
            role,
            action,
            data,
            correlation,
          );
        if (area === "items") {
          if (role !== "OWNER") throw Error();
          return (await import("../../../server/crm/items.ts")).items(
            tx,
            session.user.id,
            action,
            data,
          );
        }
        if (area === "operations")
          return operations(tx, session.user.id, role, action, data);
        if (
          enabled() &&
          area === "leads" &&
          ["convert", "status"].includes(action)
        )
          throw new Invalid("Use contact history or Book job.");
        if (
          enabled() &&
          ((area === "jobs" &&
            action === "create" &&
            data.codes
              ?.split(",")
              .some(
                (c) =>
                  quotedServices.has(c) ||
                  ["fresh-home", "deodorize"].includes(c),
              )) ||
            (area === "leads" && action === "createJob"))
        )
          throw new Invalid("Use Book job to review this service.");
        if (
          enabled() &&
          area === "jobs" &&
          action === "status" &&
          data.status !== "IN_PROGRESS"
        )
          throw new Invalid("Use Owner job closeout.");
        if (area === "finance")
          return (await import("../../../server/crm/finance.ts")).finance(
            tx,
            session.user.id,
            role,
            action,
            data,
          );
        if (area === "field")
          return (await import("../../../server/crm/portal.ts")).portal(
            tx,
            session.user.id,
            session.id,
            role,
            attempt,
            data,
            file,
          );
        if (area === "dispatch") {
          if (!plans(role) && role !== "TECHNICIAN") throw Error();
          if (action === "jobLookup" || action === "suggest")
            return (await import("../../../server/crm/availability.ts")).lookup(
              tx,
              session.user.id,
              role,
              action,
              data,
            );
          if (action === "read") return board(tx, session.user.id, role, data);
          return {
            id: await writeSchedule(
              tx,
              session.user.id,
              role,
              action,
              data,
              correlation,
            ),
          };
        }
        if (!allowed(role, area)) throw Error();
        if (action === "read") return read(tx, role, area, data);
        if (area === "notifications") {
          if (action !== "retry" || role !== "OWNER") throw Error();
          return { id: await retry(tx, session.user.id, data, correlation) };
        }
        if (area === "dashboard" || area === "catalog") throw Error();
        return {
          id: await mutate(
            tx,
            session.user.id,
            role,
            area,
            action,
            data,
            correlation,
          ),
        };
      });
    let file: Upload | undefined;
    if (image) {
      await execute("preflight");
      file = await (
        await import("../../../server/crm/field-storage.ts")
      ).sanitize(req);
    }
    const started = Date.now();
    const result = await execute(action, file);
    if (
      area === "finance" &&
      [
        "pdf",
        "list",
        "options",
        "detail",
        "receiptOptions",
        "saleHistory",
      ].includes(action)
    ) {
      await audit(
        staff().db,
        ["receiptOptions", "saleHistory"].includes(action)
          ? "finance-options"
          : "finance-" + action,
        true,
        actor,
        target,
        correlation,
      );
      // Load the PDF library once on an authorized document review. Chromium
      // still starts on demand and keeps its bounded idle lifetime.
      if (action === "detail" && financeEnabled())
        void import("../../../server/crm/pdf.ts").catch(() => {
          // The print request retries the import and owns error feedback.
        });
      if ("print" in result && result.print)
        return (await import("../../../server/crm/pdf.ts")).pdf(
          result.print as Parameters<
            typeof import("../../../server/crm/pdf.ts").pdf
          >[0],
          result.payment as Parameters<
            typeof import("../../../server/crm/pdf.ts").pdf
          >[1],
          Date.now() - started,
        );
    }
    if (
      area === "field" &&
      ["detail", "picture", "board", "templates"].includes(action)
    )
      await audit(
        staff().db,
        "field-" + action,
        true,
        actor,
        target,
        correlation,
      );
    if (result instanceof Uint8Array) await scan(result);
    if (result instanceof Uint8Array)
      return new Response(result, {
        headers: {
          "content-type": "image/webp",
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
          "cross-origin-resource-policy": "same-origin",
          "content-disposition": "inline; filename=visit.webp",
        },
      });
    return reply(result);
  } catch (error) {
    try {
      await audit(staff().db, "denied", false, actor, target, correlation);
    } catch {
      return reply({ error: "Service unavailable." }, 503);
    }
    if (unavailable(error))
      return reply(
        {
          error:
            "Connection interrupted. Review the record and retry the same action.",
        },
        503,
      );
    if (error instanceof SlotConflict)
      return reply({ error: error.message, conflict: "slot" }, 409);
    if (error instanceof Conflict) return reply({ error: error.message }, 409);
    if (error instanceof Invalid) return reply({ error: error.message }, 400);
    return reply(
      {
        error:
          "Unable to complete this request. Check your access and refresh the record.",
      },
      403,
    );
  }
}

function unavailable(error: unknown) {
  if (!(error instanceof Error)) return false;
  const e = error as Error & {
    code?: string;
    meta?: { driverAdapterError?: { cause?: { originalCode?: string } } };
  };
  if (e.name !== "PrismaClientKnownRequestError") return false;
  if (["P1001", "P1002", "P1017", "P2024"].includes(e.code || "")) return true;
  return (
    e.code === "P2039" &&
    ["57P01", "57P02", "57P03", "08003", "08006"].includes(
      e.meta?.driverAdapterError?.cause?.originalCode || "",
    )
  );
}

export function GET() {
  return reply({}, 404);
}
