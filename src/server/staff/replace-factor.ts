import "server-only";
import { randomBytes } from "node:crypto";
import { createOTP } from "@better-auth/utils/otp";
import {
  hashPassword,
  verifyPassword,
  symmetricDecrypt,
  symmetricEncrypt,
} from "better-auth/crypto";
import { recoveryOnly } from "../release.ts";
import {
  audit,
  consumeTotp,
  digest,
  invalidate,
  lock,
  rotationKey,
  staff,
  type current,
} from "./runtime.ts";

// Use the deployed audit vocabulary. Self-replacement has matching actor/target.
export const rotationEvents: Record<string, string> = {
  "factor-start": "enroll",
  "factor-cancel": "cancel",
  "factor-confirm": "reset-factor",
};

type Actor = NonNullable<Awaited<ReturnType<typeof current>>>;
const lifetime = 300000;

export async function replaceFactor(
  me: Actor,
  action: string,
  b: Record<string, string>,
  correlation: string,
) {
  if (!me.verified || me.user.role !== "OWNER" || recoveryOnly()) throw Error();
  const { db, native } = staff();
  const { secretConfig: key } = await native.$context;
  const userId = me.user.id;
  const identifier = rotationKey(userId);
  const bind = (ticket: string) =>
    digest([identifier, me.id, ticket].join(":"));
  return db.$transaction(async (tx) => {
    await lock(tx);
    const now = Date.now();
    await tx.session.findFirstOrThrow({
      where: {
        id: me.id,
        userId,
        verifiedAt: { not: null },
        expiresAt: { gt: new Date(now) },
        createdAt: { gt: new Date(now - 28800000) },
        seenAt: { gt: new Date(now - 1800000) },
        user: {
          role: "OWNER",
          email: me.user.email,
          emailVerified: true,
          enabled: true,
          twoFactorEnabled: true,
        },
      },
      select: { id: true },
    });
    const pending = {
      id: bind(b.ticket || ""),
      identifier,
      expiresAt: { gt: new Date(now) },
    };
    if (action === "factor-cancel") {
      if ((await tx.verification.deleteMany({ where: pending })).count !== 1)
        throw Error();
      await audit(tx, "cancel", true, userId, userId, correlation);
      return { ok: true };
    }
    if (!/^\d{6}$/.test(b.code)) throw Error();
    const factor = await tx.twoFactor.findFirstOrThrow({
      where: {
        userId,
        verified: true,
        OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date(now) } }],
      },
      select: { id: true, secret: true },
    });
    const account = await tx.account.findFirstOrThrow({
      where: { userId, providerId: "credential" },
      select: { id: true, password: true },
    });
    const hash = account.password;
    if (!hash) throw Error();
    if (action === "factor-start") {
      if (!(await verifyPassword({ hash, password: b.password })))
        throw Error();
      const old = await symmetricDecrypt({ key, data: factor.secret });
      if (
        !(await createOTP(old).verify(b.code)) ||
        !(await consumeTotp(tx, userId, b.code))
      )
        throw Error();
      const ticket = randomBytes(32).toString("base64url");
      const secret = randomBytes(24).toString("base64url");
      const codes = Array.from({ length: 10 }, () =>
        randomBytes(12).toString("hex").match(/.{6}/g)!.join("-"),
      );
      const id = bind(ticket);
      const value = await symmetricEncrypt({
        key,
        data: JSON.stringify({
          id,
          previous: digest(factor.secret),
          secret,
          codes,
        }),
      });
      await tx.verification.deleteMany({ where: { identifier } });
      await tx.verification.create({
        data: { id, identifier, value, expiresAt: new Date(now + lifetime) },
      });
      await audit(tx, "enroll", true, userId, userId, correlation);
      return {
        ok: true,
        ticket,
        uri: createOTP(secret).url("Cleanbury", me.user.email),
        codes,
      };
    }
    if (
      action !== "factor-confirm" ||
      b.saved !== "yes" ||
      b.next.trim().length < 15 ||
      b.next.length > 128
    )
      throw Error();
    const row = await tx.verification.findFirstOrThrow({
      where: pending,
      select: { value: true },
    });
    const setup = JSON.parse(await symmetricDecrypt({ key, data: row.value }));
    if (
      setup.id !== pending.id ||
      setup.previous !== digest(factor.secret) ||
      !(await createOTP(setup.secret).verify(b.code)) ||
      !(await consumeTotp(tx, userId, b.code)) ||
      (await verifyPassword({ hash, password: b.next }))
    )
      throw Error();
    const password = await hashPassword(b.next);
    if (
      (
        await tx.verification.deleteMany({
          where: { ...pending, expiresAt: { gt: new Date() } },
        })
      ).count !== 1
    )
      throw Error();
    // The active factor is never disabled, even briefly. Roll back the entire
    // replacement if a credential, audit event or revocation cannot be saved.
    await tx.account.update({
      where: { id: account.id, userId, password: hash },
      data: { password },
      select: { id: true },
    });
    await tx.twoFactor.update({
      where: { id: factor.id, userId, secret: factor.secret, verified: true },
      data: {
        secret: await symmetricEncrypt({ key, data: setup.secret }),
        backupCodes: await symmetricEncrypt({
          key,
          data: JSON.stringify(setup.codes),
        }),
        failedVerificationCount: 0,
        lockedUntil: null,
      },
      select: { id: true },
    });
    await invalidate(tx, userId);
    for (const event of ["reset-factor", "password", "revoke-all"])
      await audit(tx, event, true, userId, userId, correlation);
    return { ok: true };
  });
}
