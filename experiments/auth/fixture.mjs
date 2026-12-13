// Test-only evaluation. Nothing here is imported by src or exposed by Next.
import { randomBytes, randomUUID, createHash } from "node:crypto";
import pg from "pg";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { hashPassword } from "better-auth/crypto";
import { twoFactor } from "better-auth/plugins";
import { sessionPolicy } from "./session-policy.mjs";

export async function fixture() {
  const url = new URL(process.env.AUTH_TEST_DATABASE_URL || "http://invalid");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.pathname !== "/cleanbury_auth_test" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "AUTH_TEST_DATABASE_URL must name the dedicated loopback cleanbury_auth_test database",
    );
  }
  const pool = new pg.Pool({ connectionString: url.href, max: 5 });
  // Refuse existing data. CI creates a fresh disposable database for each run.
  const existing = await pool.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
  );
  if (existing.rowCount) {
    await pool.end();
    throw new Error("Auth test database must be empty");
  }
  const mail = [];
  const events = [];
  const options = {
    appName: "Cleanbury isolated security experiment",
    baseURL: "https://auth.example.invalid",
    secret: randomBytes(48).toString("base64url"),
    database: pool,
    trustedOrigins: ["https://auth.example.invalid"],
    databaseHooks: {
      session: {
        create: {
          async before({ userId }) {
            const staff = await pool.query(
              "SELECT user_id FROM staff WHERE user_id=$1 AND enabled",
              [userId],
            );
            if (!staff.rowCount) return false;
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      resetPasswordTokenExpiresIn: 300,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        mail.push({ kind: "reset", email: user.email, token });
      },
    },
    session: {
      expiresIn: 3600,
      freshAge: 300,
      cookieCache: { enabled: false },
    },
    advanced: {
      useSecureCookies: true,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
      },
      ipAddress: { ipAddressHeaders: ["x-test-peer"] },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/two-factor/*": { window: 60, max: 20 },
      },
    },
    plugins: [twoFactor({ issuer: "Cleanbury test" })],
    logger: {
      level: "error",
      log: (level) => events.push({ event: "auth-diagnostic", level }),
    },
  };
  const migrations = await getMigrations(options);
  await migrations.runMigrations();
  await pool.query(`CREATE TABLE staff (user_id text PRIMARY KEY REFERENCES "user"(id), role text NOT NULL CHECK (role IN ('admin','technician')), enabled boolean NOT NULL DEFAULT true);
    CREATE TABLE invitation (digest text PRIMARY KEY, email text NOT NULL, expires_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false, used boolean NOT NULL DEFAULT false);
    CREATE TABLE test_job (id text PRIMARY KEY, technician_id text NOT NULL REFERENCES "user"(id));
    CREATE TABLE verified_session (session_id text PRIMARY KEY REFERENCES session(id) ON DELETE CASCADE);
    CREATE TABLE spent_totp (digest text PRIMARY KEY, expires_at timestamptz NOT NULL);`);
  const replayKey = randomBytes(32);
  const createHandler = () =>
    sessionPolicy(betterAuth(options), pool, replayKey, events);
  const auth = createHandler();
  const digest = (token) => createHash("sha256").update(token).digest("hex");
  async function provision(email, password, role, client = pool) {
    const id = randomUUID();
    await client.query(
      'INSERT INTO "user" (id,name,email,"emailVerified","createdAt","updatedAt") VALUES ($1,$2,$3,true,now(),now())',
      [id, "Synthetic identity", email],
    );
    await client.query(
      'INSERT INTO account (id,"accountId","providerId","userId",password,"createdAt","updatedAt") VALUES ($1,$2,\'credential\',$2,$3,now(),now())',
      [randomUUID(), id, await hashPassword(password)],
    );
    await client.query("INSERT INTO staff (user_id,role) VALUES ($1,$2)", [
      id,
      role,
    ]);
    return id;
  }
  async function authorize(cookie, role, jobId) {
    const session = await auth.sessionFrom(cookie);
    if (!session) return 401;
    const {
      rows: [staff],
    } = await pool.query(
      `SELECT staff.*, v.session_id AS assurance FROM staff
       JOIN session s ON s."userId"=staff.user_id AND s.id=$2 AND s."expiresAt">now()
       LEFT JOIN verified_session v ON v.session_id=s.id WHERE staff.user_id=$1`,
      [session.user.id, session.session.id],
    );
    if (!staff?.enabled || (role && staff.role !== role)) return 403;
    if (
      staff.role === "admin" &&
      (!session.user.twoFactorEnabled || !staff.assurance)
    )
      return 403;
    if (jobId && staff.role !== "admin") {
      const job = await pool.query(
        "SELECT id FROM test_job WHERE id=$1 AND technician_id=$2",
        [jobId, session.user.id],
      );
      if (!job.rowCount) return 403;
    }
    return 200;
  }
  async function invite(cookie, email) {
    if ((await authorize(cookie, "admin")) !== 200)
      throw new Error("Forbidden");
    if (!/^[a-z0-9.+-]+@example\.invalid$/.test(email))
      throw new Error("Synthetic identities only");
    const token = randomBytes(32).toString("base64url");
    await pool.query(
      "INSERT INTO invitation (digest,email,expires_at) VALUES ($1,$2,now()+interval '15 minutes')",
      [digest(token), email],
    );
    // Delivery only to the intended inbox. Possession proves control of that mailbox.
    mail.push({ kind: "invitation", email, token });
    return { accepted: true }; // Never return the bearer token to the inviter/client.
  }
  async function accept({ token, email, password, ...extra }) {
    if (
      Object.keys(extra).length ||
      typeof password !== "string" ||
      password.length < 12 ||
      password.length > 128 ||
      typeof token !== "string" ||
      !/^[\w-]{43}$/.test(token) ||
      typeof email !== "string" ||
      email.length > 254
    )
      throw new Error("Invalid invitation");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "UPDATE invitation SET used=true WHERE digest=$1 AND email=$2 AND NOT used AND NOT revoked AND expires_at>now() RETURNING email",
        [digest(token), email],
      );
      if (!result.rowCount) throw new Error("Invalid invitation");
      const id = await provision(email, password, "technician", client);
      await client.query("COMMIT");
      events.push({ event: "invitation-accepted", userId: id });
      return id;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  // Synthetic operator reset. Lock the account until staff identity is rechecked.
  async function resetFactor(cookie, userId) {
    if ((await authorize(cookie, "admin")) !== 200)
      throw new Error("Forbidden");
    const actor = await auth.sessionFrom(cookie);
    if (!actor || actor.user.id === userId) throw new Error("Forbidden");
    const db = await pool.connect();
    try {
      await db.query("BEGIN");
      await db.query('UPDATE "user" SET "twoFactorEnabled"=false WHERE id=$1', [
        userId,
      ]);
      await db.query("UPDATE staff SET enabled=false WHERE user_id=$1", [
        userId,
      ]);
      await db.query('DELETE FROM session WHERE "userId"=$1', [userId]);
      await db.query('DELETE FROM "twoFactor" WHERE "userId"=$1', [userId]);
      await db.query("DELETE FROM verification WHERE value=$1", [userId]);
      await db.query("COMMIT");
      events.push({ event: "factor-reset", actor: actor.user.id, userId });
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally {
      db.release();
    }
  }
  return {
    auth,
    createHandler,
    resetFactor,
    pool,
    mail,
    events,
    provision,
    authorize,
    invite,
    accept,
    digest,
  };
}

let peerId = 0;
export function client(auth) {
  const cookies = new Map();
  // RFC 5737 documentation addresses; one mock proxy peer per browser client.
  const peer = `192.0.2.${++peerId}`;
  return {
    get cookie() {
      return [...cookies].map(([key, value]) => `${key}=${value}`).join("; ");
    },
    async call(path, body, extraHeaders = {}) {
      const response = await auth.handler(
        new Request(`https://auth.example.invalid/api/auth${path}`, {
          method: body === undefined ? "GET" : "POST",
          headers: {
            origin: "https://auth.example.invalid",
            "content-type": "application/json",
            cookie: this.cookie,
            "x-test-peer": peer,
            ...extraHeaders,
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      );
      for (const header of response.headers.getSetCookie()) {
        const pair = header.split(";")[0];
        const index = pair.indexOf("=");
        if (pair.slice(index + 1))
          cookies.set(pair.slice(0, index), pair.slice(index + 1));
        else cookies.delete(pair.slice(0, index));
      }
      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
      return { status: response.status, data, headers: response.headers };
    },
  };
}
