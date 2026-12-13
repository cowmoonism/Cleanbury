import { createHmac } from "node:crypto";

const totp = "/two-factor/verify-totp";
const recovery = "/two-factor/verify-backup-code";
const enable = "/two-factor/enable";
const routes = new Set([
  "/sign-in/email",
  "/sign-up/email",
  "/sign-out",
  "/get-session",
  "/list-sessions",
  "/revoke-session",
  "/revoke-sessions",
  "/request-password-reset",
  "/reset-password",
  enable,
  totp,
  recovery,
]);
const deny = () => Response.json({ message: "Access denied" }, { status: 403 });

// Only the application handler is returned to the test transport. Native session
// creation alone never grants privileged access. Keep the response private until
// the database has accepted both the code and the specific new session.
export function sessionPolicy(native, pool, key, events) {
  async function sessionFrom(cookie) {
    return native.api.getSession({ headers: new Headers({ cookie }) });
  }

  async function grant(session, enrollment, code) {
    const db = await pool.connect();
    const { userId, id } = session;
    try {
      await db.query("BEGIN");
      const user = await db.query(
        'SELECT u.id FROM "user" u JOIN staff ON u.id=staff.user_id WHERE u.id=$1 AND u."twoFactorEnabled" IS TRUE AND staff.enabled FOR UPDATE',
        [userId],
      );
      let accepted = user.rowCount === 1;
      if (accepted && code !== undefined) {
        // Cover the pinned verifier's previous/current/next 30-second windows.
        // A keyed digest prevents offline enumeration of six-digit codes in SQL.
        const digest = createHmac("sha256", key)
          .update(userId + ":" + code)
          .digest("hex");
        const claimed = await db.query(
          `INSERT INTO spent_totp (digest, expires_at) VALUES ($1,now()+interval '2 minutes')
           ON CONFLICT (digest) DO UPDATE SET expires_at=EXCLUDED.expires_at
           WHERE spent_totp.expires_at <= now()`,
          [digest],
        );
        accepted = claimed.rowCount === 1;
      }
      if (accepted) {
        if (enrollment) {
          await db.query('DELETE FROM session WHERE "userId"=$1 AND id<>$2', [
            userId,
            id,
          ]);
        }
        await db.query(
          "INSERT INTO verified_session (session_id) VALUES ($1)",
          [id],
        );
      } else {
        await db.query('DELETE FROM session WHERE "userId"=$1 AND id=$2', [
          userId,
          id,
        ]);
      }
      await db.query("COMMIT");
      return accepted;
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally {
      db.release();
    }
  }

  async function handler(request) {
    const url = new URL(request.url);
    const path = url.pathname.slice("/api/auth".length);
    if (
      url.origin !== "https://auth.example.invalid" ||
      !url.pathname.startsWith("/api/auth/") ||
      !routes.has(path)
    )
      return deny();
    const verify = path === totp || path === recovery;
    if (!verify && path !== enable) return native.handler(request);
    if (
      request.method !== "POST" ||
      request.headers.get("content-type") !== "application/json"
    )
      return deny();
    const input = await request
      .clone()
      .json()
      .catch(() => null);
    if (!input || input.trustDevice || input.disableSession || input.method)
      return deny();
    const before = await sessionFrom(request.headers.get("cookie") || "");
    if (path === enable && !before) return deny();
    if (before && (before.user.twoFactorEnabled || path === recovery))
      return deny();
    const response = await native.handler(request);
    if (!verify || !response.ok) return response;
    const cookie = response.headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ");
    const current = await sessionFrom(cookie);
    if (
      !current ||
      (before &&
        (before.user.id !== current.user.id ||
          before.session.id === current.session.id))
    )
      return deny();
    const ok = await grant(
      current.session,
      Boolean(before),
      path === totp ? input.code : undefined,
    );
    events.push({
      event: ok
        ? path === totp
          ? "totp-verified"
          : "recovery-used"
        : "factor-rejected",
      userId: current.user.id,
    });
    return ok ? response : deny();
  }
  return { handler, sessionFrom };
}
