import "server-only";
import { staffActions, local } from "../launch.ts";
import { ownerScope } from "./owners.ts";
import { replaceFactor, rotationEvents } from "./replace-factor.ts";
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import {
  staff,
  lock,
  current,
  audit,
  invalidate,
  fingerprint,
  consumeTotp,
} from "./runtime.ts";
import { accept, issue, mailbox } from "./invitations.ts";
import { directory, isRole, manages } from "./policy.ts";

const changePasswordAction = "password";
const fields: Record<string, string> = {
  activity: "",
  "factor-start": "password code",
  "factor-cancel": "ticket",
  "factor-confirm": "ticket code next saved",
  login: "email password",
  accept: "email token name password",
  recover: "email",
  reset: "token password",
  enroll: "password",
  totp: "code",
  backup: "code",
  logout: "",
  [changePasswordAction]: "password next",
  invite: "email role password",
  cancel: "id password",
  role: "id role password",
  activate: "id password",
  deactivate: "id password",
  "reset-factor": "id password",
  revoke: "id",
  "revoke-all": "password",
};
const paths: Record<string, string> = {
  login: "sign-in/email",
  logout: "sign-out",
  enroll: "two-factor/enable",
  totp: "two-factor/verify-totp",
  backup: "two-factor/verify-backup-code",
  recover: "request-password-reset",
  reset: "reset-password",
  [changePasswordAction]: "change-password",
};
function reply(data: object, status = 200, cookies: string[] = []) {
  const result = Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
  for (const line of cookies) result.headers.append("set-cookie", line);
  return result;
}
const deny = (status = 403) => reply({ ok: false }, status);
export async function limit(bucket: string, max: number) {
  const { db, replay } = staff();
  const key = fingerprint(replay, bucket);
  const [row] = await db.$queryRaw<
    { hits: number }[]
  >`INSERT INTO "Throttle" (key,hits,"expiresAt") VALUES (${key},1,now()+interval '60 seconds')
 ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN "Throttle"."expiresAt"<=now() THEN 1 ELSE "Throttle".hits+1 END,
 "expiresAt"=CASE WHEN "Throttle"."expiresAt"<=now() THEN EXCLUDED."expiresAt" ELSE "Throttle"."expiresAt" END RETURNING hits`;
  return row.hits <= max;
}
type Actor = NonNullable<Awaited<ReturnType<typeof current>>>;
type Input = Record<string, string>;

async function manage(
  me: Actor,
  action: string,
  b: Input,
  correlation: string,
) {
  const { db, mail } = staff();
  if (!me.verified) throw Error();
  const id = me.user.id;
  const invitation = await db.$transaction(async (tx) => {
    await lock(tx);
    const live = await tx.session.findFirstOrThrow({
      where: {
        id: me.id,
        userId: id,
        verifiedAt: { not: null },
        expiresAt: { gt: new Date() },
        user: { enabled: true, twoFactorEnabled: true },
      },
      select: { user: { select: { role: true } } },
    });
    const role = live.user.role;
    if (action === "revoke") {
      if (
        (await tx.session.deleteMany({ where: { id: b.id, userId: id } }))
          .count !== 1
      )
        throw Error();
      await audit(tx, action, true, id, id, correlation);
      return;
    }
    const password = (
      await tx.account.findFirstOrThrow({
        where: { userId: id, providerId: "credential" },
        select: { password: true },
      })
    ).password;
    if (
      !password ||
      !(await verifyPassword({ hash: password, password: b.password }))
    )
      throw Error();
    if (action === "revoke-all") {
      await invalidate(tx, id);
      await audit(tx, action, true, id, id, correlation);
      return;
    }
    if (!directory(role)) throw Error();
    if (action === "invite") {
      if (!isRole(b.role) || !manages(role, b.role)) throw Error();
      const email = mailbox(b.email);
      const invite = await issue(tx, email, b.role, id);
      await audit(tx, action, true, id, invite.id, correlation);
      return { recipient: email, token: invite.token };
    }
    if (action === "cancel") {
      const target = await tx.staffInvite.findUniqueOrThrow({
        where: { id: b.id },
        select: { role: true },
      });
      if (!manages(role, target.role)) throw Error();
      await tx.staffInvite.update({
        where: { id: b.id, closedAt: null },
        data: { closedAt: new Date() },
        select: { id: true },
      });
    } else {
      const target = await tx.user.findUniqueOrThrow({
        where: { id: b.id },
        select: { role: true },
      });
      if (id === b.id || !manages(role, target.role)) throw Error();
      if (action === "role") {
        if (!isRole(b.role) || !manages(role, b.role)) throw Error();
        await tx.user.update({
          where: { id: b.id },
          data: { role: b.role },
          select: { id: true },
        });
      } else if (
        action === "activate" ||
        action === "deactivate" ||
        action === "reset-factor"
      ) {
        if (action === "reset-factor") {
          if (role !== "OWNER") throw Error();
          await tx.twoFactor.deleteMany({ where: { userId: b.id } });
          // Reactivation alone must never let the previous password enroll a new factor.
          await tx.account.update({
            where: {
              providerId_accountId: {
                providerId: "credential",
                accountId: b.id,
              },
            },
            data: {
              password: await hashPassword(
                randomBytes(48).toString("base64url"),
              ),
            },
            select: { id: true },
          });
        }
        await tx.user.update({
          where: { id: b.id },
          data: {
            enabled: action === "activate",
            twoFactorEnabled: action === "reset-factor" ? false : undefined,
          },
          select: { id: true },
        });
      } else throw Error();
      await invalidate(tx, b.id);
      await tx.staffInvite.updateMany({
        where: { issuer: b.id, closedAt: null },
        data: { closedAt: new Date() },
      });
    }
    await audit(tx, action, true, id, b.id, correlation);
  });
  if (invitation) await mail.send({ ...invitation, purpose: "invite" });
  return reply({ ok: true });
}

async function verify(
  me: Actor | null,
  action: string,
  code: string,
  cookies: string[],
  correlation: string,
  started: Date,
) {
  const { db } = staff();
  const headers = new Headers({
    cookie: cookies.map((line) => line.split(";")[0]).join("; "),
  });
  const next = await current(headers);
  if (
    !next ||
    next.verified ||
    (me && (me.id === next.id || me.user.id !== next.user.id))
  )
    throw Error();
  const userId = next.user.id;
  const granted = await db.$transaction(async (tx) => {
    await lock(tx);
    let allowed = true;
    if (action === "totp") {
      allowed = await consumeTotp(tx, userId, code);
    }
    if (me && allowed)
      await tx.session.deleteMany({ where: { userId, id: { not: next.id } } });
    if (allowed)
      allowed =
        (
          await tx.session.updateMany({
            where: {
              id: next.id,
              userId,
              verifiedAt: null,
              user: {
                enabled: true,
                twoFactorEnabled: true,
                // A verification already in flight must not survive a password/factor rotation.
                accounts: {
                  some: {
                    providerId: "credential",
                    updatedAt: { lte: started },
                  },
                },
              },
            },
            data: { verifiedAt: new Date() },
          })
        ).count === 1;
    if (!allowed) await tx.session.deleteMany({ where: { id: next.id } });
    await audit(tx, action, allowed, userId, userId, correlation);
    return allowed;
  });
  return granted ? reply({ ok: true }, 200, cookies) : deny();
}
export async function handle(req: Request, action: string) {
  const correlation = randomUUID();
  let actor: string | undefined;
  try {
    const { db, native, origin, replay } = staff();
    if (
      ((!local(process.env) || ownerScope(process.env)) &&
        !staffActions.includes(action)) ||
      !Object.hasOwn(fields, action) ||
      req.headers.get("origin") !== origin ||
      req.headers.get("host") !== new URL(origin).host ||
      req.headers.get("content-type") !== "application/json" ||
      new URL(req.url).search ||
      Number(req.headers.get("content-length")) > 4096
    ) {
      await audit(db, "denied", false, undefined, undefined, correlation);
      return deny();
    }
    const reader = req.body?.getReader();
    if (!reader) throw Error();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        throw Error();
      }
      chunks.push(value);
    }
    const text = Buffer.concat(chunks).toString("utf8");
    const b: Input = JSON.parse(text);
    const names = fields[action].split(" ").filter(Boolean);
    if (
      !b ||
      Object.getPrototypeOf(b) !== Object.prototype ||
      Object.keys(b).length !== names.length ||
      names.some((n) => typeof b[n] !== "string" || !b[n] || b[n].length > 254)
    )
      throw Error();
    if (
      !local(process.env) &&
      !(await limit("prod:" + action, action === "login" ? 18 : 40))
    )
      return deny(429);
    if (b.email) b.email = mailbox(b.email);
    if (action === "activity") {
      // Only a verified session can acknowledge foreground interaction.
      // No form fields, device identifiers or activity logs are collected.
      const session = await current(req.headers, true).catch(() => undefined);
      if (session === undefined) return deny(503);
      return session?.verified ? reply({ ok: true }) : deny(401);
    }
    const me = await current(req.headers);
    actor = me?.user.id;
    const bucket =
      action +
      ":" +
      ((action === "invite" ? actor : b.email || actor) || "anonymous");
    if (
      !(await limit("total", 240)) ||
      !(await limit(
        bucket,
        action === "recover" ? 3 : action === "login" ? 6 : 20,
      ))
    ) {
      await audit(db, "limit", false, actor, undefined, correlation);
      return deny(429);
    }
    if (Object.hasOwn(rotationEvents, action)) {
      if (!me?.verified || me.user.role !== "OWNER") throw Error();
      if (
        action !== "factor-cancel" &&
        !(await limit("factor:" + action + ":" + me.user.id, 5))
      )
        return deny(429);
      return reply(await replaceFactor(me, action, b, correlation));
    }
    if (action === "accept") {
      await accept(b.email, b.token, b.name, b.password, correlation);
      return reply({ ok: true });
    }
    if (!Object.hasOwn(paths, action)) {
      if (!me) throw Error();
      return await manage(me, action, b, correlation);
    }
    const verifying = action === "totp" || action === "backup";
    if (
      (action === "password" && !me?.verified) ||
      (action === "enroll" && (!me || me.user.twoFactorEnabled)) ||
      (verifying && me && (me.user.twoFactorEnabled || action === "backup")) ||
      (action === "totp" && !/^\d{6}$/.test(b.code)) ||
      (action === "login" && me)
    )
      throw Error();
    const body =
      action === "reset"
        ? { token: b.token, newPassword: b.password }
        : action === "password"
          ? {
              currentPassword: b.password,
              newPassword: b.next,
              revokeOtherSessions: true,
            }
          : b;
    const headers = new Headers({
      "content-type": "application/json",
      origin,
      cookie: req.headers.get("cookie") ?? "",
    });
    const started = new Date();
    const result = await native.handler(
      new Request(origin + "/api/auth/" + paths[action], {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }),
    );
    const cookies = result.headers.getSetCookie();
    if (action === "recover") {
      await audit(
        db,
        "recover",
        result.ok,
        undefined,
        fingerprint(replay, b.email),
        correlation,
      );
      return reply({ ok: true });
    }
    if (!result.ok) throw Error();
    if (verifying)
      return await verify(me, action, b.code, cookies, correlation, started);
    const payload = await result.json();
    if (action === "password" && me) await invalidate(db, me.user.id);
    if (action !== "reset")
      await audit(
        db,
        action,
        true,
        actor || payload?.user?.id,
        b.email ? fingerprint(replay, b.email) : actor,
        correlation,
      );
    if (action === "enroll")
      return reply(
        {
          ok: true,
          uri: payload.totpURI,
          secret: new URL(payload.totpURI).searchParams.get("secret"),
          codes: payload.backupCodes,
        },
        200,
        cookies,
      );
    return reply(
      { ok: true, challenge: Boolean(payload?.twoFactorRedirect) },
      200,
      cookies,
    );
  } catch {
    try {
      await audit(
        staff().db,
        Object.hasOwn(rotationEvents, action)
          ? rotationEvents[action]
          : Object.hasOwn(fields, action) && action !== "activity"
            ? action
            : "denied",
        false,
        actor,
        undefined,
        correlation,
      );
    } catch {
      return deny(503);
    }
    return deny();
  }
}
