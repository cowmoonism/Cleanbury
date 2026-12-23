import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { audit, digest, lock, staff, type Tx } from "./runtime.ts";
import type { StaffRole } from "../../../generated/prisma/client.ts";
import { manages } from "./policy.ts";
import { ownerAddresses, ownerScope } from "./owners.ts";

export function mailbox(email: string) {
  if (ownerScope(process.env)) {
    if (
      typeof email !== "string" ||
      !ownerAddresses(process.env).includes(email.toLowerCase())
    )
      throw Error();
    return email.toLowerCase();
  }
  if (
    typeof email !== "string" ||
    !/^[a-z0-9._+-]{1,64}@example\.invalid$/i.test(email)
  )
    throw Error("Invalid mailbox");
  return email.toLowerCase();
}
export async function issue(
  tx: Tx,
  email: string,
  role: StaffRole,
  issuer?: string,
) {
  if (await tx.user.findUnique({ where: { email }, select: { id: true } }))
    throw Error();
  const token = randomBytes(32).toString("base64url");
  await tx.staffInvite.updateMany({
    where: { email, closedAt: null, expiresAt: { lte: new Date() } },
    data: { closedAt: new Date() },
  });
  const { id } = await tx.staffInvite.create({
    data: {
      digest: digest(token),
      email,
      role,
      issuer,
      expiresAt: new Date(Date.now() + 3600000),
    },
    select: { id: true },
  });
  return { id, token };
}
export async function bootstrap(address: string) {
  const email = mailbox(address);
  const { db, mail } = staff();
  const token = await db.$transaction(async (tx) => {
    await lock(tx);
    if (
      (await tx.user.count()) ||
      (await tx.staffInvite.count({
        where: { closedAt: null, expiresAt: { gt: new Date() } },
      }))
    )
      throw Error();
    const invite = await issue(tx, email, "OWNER");
    await audit(tx, "bootstrap", true, undefined, invite.id);
    return invite.token;
  });
  await mail.send({ recipient: email, purpose: "invite", token });
}

export async function accept(
  email: string,
  token: string,
  name: string,
  password: string,
  correlation: string,
) {
  if (
    !name?.trim() ||
    name.length > 80 ||
    password.length < 15 ||
    password.length > 128 ||
    !token
  )
    throw Error();
  const { db } = staff();
  const hash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await lock(tx);
    const where = {
      email,
      digest: digest(token),
      closedAt: null,
      expiresAt: { gt: new Date() },
    };
    const invite = await tx.staffInvite.findFirstOrThrow({
      where,
      select: { role: true, id: true, issuer: true },
    });
    if (ownerScope(process.env)) {
      const owners = ownerAddresses(process.env);
      if (invite.role !== "OWNER" || !owners.includes(email)) throw Error();
      if (invite.issuer) {
        // Only the isolated reservation process can issue this invitation.
        const sponsor = await tx.user.findFirstOrThrow({
          where: {
            id: invite.issuer,
            role: "OWNER",
            enabled: true,
            emailVerified: true,
            twoFactorEnabled: true,
          },
          select: { email: true },
        });
        if (
          owners.length !== 2 ||
          !owners.includes(sponsor.email) ||
          sponsor.email === email ||
          (await tx.user.count({ where: { role: "OWNER" } })) !== 1
        )
          throw Error();
      } else if (email !== owners[0] || (await tx.user.count())) throw Error();
    } else if (invite.issuer) {
      const issuer = await tx.user.findFirstOrThrow({
        where: { id: invite.issuer, enabled: true },
        select: { role: true },
      });
      if (!manages(issuer.role, invite.role)) throw Error();
    } else if (invite.role !== "OWNER" || (await tx.user.count()))
      throw Error();
    if (
      (
        await tx.staffInvite.updateMany({
          where,
          data: { closedAt: new Date() },
        })
      ).count !== 1
    )
      throw Error();
    const id = randomUUID();
    await tx.user.create({
      data: {
        id,
        name: name.trim(),
        email,
        emailVerified: true,
        enabled: true,
        role: invite.role,
        accounts: {
          create: {
            id: randomUUID(),
            accountId: id,
            providerId: "credential",
            password: hash,
          },
        },
      },
      select: { id: true },
    });
    await audit(tx, "accept", true, id, invite.id, correlation);
  });
}
