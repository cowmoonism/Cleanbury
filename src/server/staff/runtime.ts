import "server-only";
import { appOrigins, ownerOnly } from "../launch.ts";
import { ownerAddresses, ownerScope } from "./owners.ts";
import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { twoFactor } from "better-auth/plugins";
import { randomUUID, createHash, createHmac } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { connect } from "../database.ts";
import type { Prisma } from "../../../generated/prisma/client.ts";

export type Tx = Prisma.TransactionClient;
export function digest(s: string) {
  return createHash("sha256").update(s).digest("hex");
}
export function fingerprint(key: string, s: string) {
  return createHmac("sha256", key).update(s).digest("hex");
}
export function audit(
  tx: Tx,
  action: string,
  success: boolean,
  actor?: string,
  target?: string,
  correlationId: string = randomUUID(),
) {
  return tx.securityEvent.create({
    data: { action, success, actor, target, correlationId },
    select: { id: true },
  });
}
export async function lock(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(16324057)`;
}
type Mail = {
  recipient: string;
  purpose: "invite" | "reset-password";
  token: string;
};
export interface Delivery {
  send(mail: Mail): Promise<void>;
}

function eligibleUser() {
  return ownerScope(process.env)
    ? {
        enabled: true,
        role: "OWNER" as const,
        emailVerified: true,
        email: { in: ownerAddresses(process.env) },
      }
    : { enabled: true };
}

function setup() {
  const prod = ownerOnly(process.env);
  const { crm: origin } = appOrigins(process.env);
  const {
    APP_ENV,
    AUTH_KEYRING: serialized,
    AUTH_REPLAY_KEY: replay,
  } = process.env;
  if (
    (!prod && !["development", "test"].includes(APP_ENV ?? "")) ||
    !serialized ||
    !replay ||
    replay.length < 43
  )
    throw Error("Staff access disabled");
  let keys: { version: number; value: string }[];
  try {
    keys = JSON.parse(serialized);
    if (
      !Array.isArray(keys) ||
      !keys.length ||
      keys.some(
        (k) =>
          !Number.isSafeInteger(k.version) ||
          k.version <= 0 ||
          typeof k.value !== "string" ||
          k.value.length < 43,
      ) ||
      new Set(keys.map((k) => k.version)).size !== keys.length ||
      new Set([replay, ...keys.map((k) => k.value)]).size !== keys.length + 1
    )
      throw Error();
  } catch {
    throw Error("Invalid staff keys");
  }
  const db = connect(process.env, "cb_auth");
  const mail: Delivery = {
    async send({ recipient, purpose, token }) {
      if (prod || !recipient.endsWith("@example.invalid"))
        throw Error("Synthetic mailbox required");
      await mkdir(".local/mail", { recursive: true, mode: 0o700 });
      await writeFile(
        ".local/mail/" + digest(recipient + "|" + purpose) + ".json",
        JSON.stringify({ link: origin + "/admin/" + purpose + "#" + token }),
        { mode: 0o600 },
      );
    },
  };
  const secure = origin.startsWith("https:");
  const native = betterAuth({
    baseURL: origin,
    appName: "Cleanbury",
    secrets: keys,
    trustedOrigins: [origin],
    database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-out") return;
        const challenge = ctx.context.createAuthCookie("two_factor");
        const id = await ctx.getSignedCookie(
          challenge.name,
          ctx.context.secret,
        );
        if (id) {
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(id);
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(
            "2fa-attempts-" + id,
          );
          ctx.setCookie(challenge.name, "", {
            ...challenge.attributes,
            maxAge: 0,
          });
        }
      }),
    },
    databaseHooks: {
      session: {
        create: {
          async before({ userId }) {
            if (
              !(await db.user.findFirst({
                where: { id: userId, ...eligibleUser() },
                select: { id: true },
              }))
            )
              return false;
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: true,
      minPasswordLength: 15,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 600,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, token }) {
        await mail.send({
          recipient: user.email,
          purpose: "reset-password",
          token,
        });
      },
      async onPasswordReset({ user }) {
        await db.$transaction(async (tx) => {
          await lock(tx);
          await invalidate(tx, user.id);
          await audit(tx, "reset", true, user.id, user.id);
        });
      },
    },
    verification: { storeIdentifier: "hashed" },
    session: {
      expiresIn: 28800,
      freshAge: 300,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    advanced: {
      useSecureCookies: secure,
      crossSubDomainCookies: { enabled: false },
      defaultCookieAttributes: { secure, httpOnly: true, sameSite: "lax" },
      ipAddress: { disableIpTracking: true },
    },
    // The outer route enforces shared database limits without trusting forwarded IP headers.
    rateLimit: { enabled: false },
    plugins: [twoFactor({ issuer: "Cleanbury", twoFactorCookieMaxAge: 300 })],
    logger: { disabled: true },
  });
  return { db, native, origin, replay, mail };
}
const shared = globalThis as typeof globalThis & {
  cleanburyStaff?: ReturnType<typeof setup>;
};
export function staff() {
  return (shared.cleanburyStaff ??= setup());
}
export async function invalidate(tx: Tx, userId: string) {
  await tx.session.deleteMany({ where: { userId } });
  await tx.verification.deleteMany({
    where: { OR: [{ value: userId }, { identifier: rotationKey(userId) }] },
  });
}

export const rotationKey = (userId: string) =>
  "replace-factor:" + digest(userId);

export async function consumeTotp(tx: Tx, userId: string, code: string) {
  const mark = fingerprint(staff().replay, userId + ":" + code);
  const count =
    await tx.$executeRaw`INSERT INTO "SpentCode" (digest,"expiresAt") VALUES (${mark},now()+interval '120 seconds')
      ON CONFLICT(digest) DO UPDATE SET "expiresAt"=EXCLUDED."expiresAt" WHERE "SpentCode"."expiresAt"<=now()`;
  return count === 1;
}

export async function current(headers: Headers, verifiedOnly = false) {
  const { native, db } = staff();
  const result = await native.api.getSession({
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  });
  if (!result) return null;
  const now = Date.now();
  const where = {
    id: result.session.id,
    userId: result.user.id,
    expiresAt: { gt: new Date(now) },
    createdAt: { gt: new Date(now - 28800000) },
    seenAt: { gt: new Date(now - 1800000) },
    ...(verifiedOnly ? { verifiedAt: { not: null } } : {}),
    user: {
      ...eligibleUser(),
      ...(verifiedOnly ? { twoFactorEnabled: true } : {}),
    },
  };
  const updated = await db.session.updateMany({
    where,
    data: { seenAt: new Date(now) },
  });
  if (updated.count !== 1) {
    if (verifiedOnly) return null;
    const expired = await db.session.deleteMany({
      where: { id: result.session.id },
    });
    if (expired.count) await audit(db, "expired", true, result.user.id);
    return null;
  }
  const row = await db.session.findFirst({
    where,
    select: {
      id: true,
      verifiedAt: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          role: true,
          twoFactorEnabled: true,
          email: true,
          createdAt: true,
        },
      },
    },
  });
  if (!row) return null;
  // Reserve these synthetic accounts for a 72-hour local demonstration.
  if (
    /^field-demo-[a-f0-9]{12}@example\.invalid$/i.test(row.user.email) &&
    (now - row.user.createdAt.getTime() >= 72 * 3600000 ||
      row.user.role !== "TECHNICIAN")
  ) {
    await db.session.deleteMany({ where: { userId: row.user.id } });
    await audit(db, "expired", true, row.user.id);
    return null;
  }
  return {
    ...row,
    verified: Boolean(row.verifiedAt && row.user.twoFactorEnabled),
  };
}
