import type pg from "pg";

// Called only inside the migration operator's locked reservation transaction.
// The sponsor identifies the existing Owner, not an authenticated web actor.
export async function reservePeer(
  db: pg.Client,
  owners: string[],
  digest: string,
) {
  if (
    owners.length !== 2 ||
    owners[0] === owners[1] ||
    !/^[0-9a-f]{64}$/.test(digest)
  )
    throw Error();
  const result = await db.query(
    `WITH invitation AS (
       INSERT INTO "StaffInvite"(id,digest,email,role,issuer,"expiresAt")
       SELECT gen_random_uuid(),$1,$2,'OWNER',u.id,now()+interval '30 minutes'
       FROM "User" u
       WHERE u.email=$3 AND u.role='OWNER' AND u.enabled
         AND u."emailVerified" AND u."twoFactorEnabled"
         AND (SELECT count(*) FROM "User" WHERE role='OWNER')=1
         AND NOT EXISTS (SELECT FROM "User" WHERE email=$2)
         AND NOT EXISTS (SELECT FROM "StaffInvite" WHERE "closedAt" IS NULL)
       RETURNING id
     )
     INSERT INTO "SecurityEvent"(action,success,target,"correlationId")
     SELECT 'invite',true,id,gen_random_uuid() FROM invitation`,
    [digest, owners[1], owners[0]],
  );
  if (result.rowCount !== 1) throw Error();
}
