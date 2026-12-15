import { randomUUID } from "node:crypto";
import { connect, type Database } from "../../../server/database.ts";
import { current, staff, lock, audit } from "../../../server/staff/runtime.ts";
import { board } from "../../../server/crm/board.ts";
import {
  plans,
  writeSchedule,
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
    if (size > 16384) {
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
        v.length <= 2000 &&
        !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v),
    );
    body[key] = v.trim();
  }
  return body;
}
export async function POST(req: Request) {
  const correlation = randomUUID();
  let actor: string | undefined, target: string | undefined;
  try {
    const { origin } = staff();
    if (
      req.headers.get("origin") !== origin ||
      req.headers.get("host") !== new URL(origin).host ||
      new URL(req.url).search ||
      req.headers.get("content-type") !== "application/json"
    )
      throw Error();
    const session = await current(req.headers);
    actor = session?.user.id;
    if (!session?.verified) throw Error();
    const { area, action, ...data } = await parse(req);
    if (/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(data.id))
      target = data.id;
    if (
      area !== "dispatch" &&
      (!isArea(area) || !allowed(session.user.role, area))
    )
      throw Error();
    const db = (pool.crmPool ??= connect(process.env, "cb_crm"));
    const result = await db.$transaction(async (tx) => {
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
      if (area === "dispatch") {
        if (!plans(role) && role !== "TECHNICIAN") throw Error();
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
    return reply(result);
  } catch (error) {
    try {
      await audit(staff().db, "denied", false, actor, target, correlation);
    } catch {
      return reply({ error: "Service unavailable." }, 503);
    }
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

export function GET() {
  return reply({}, 404);
}
