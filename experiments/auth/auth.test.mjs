import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createHmac } from "node:crypto";
import { fixture, client } from "./fixture.mjs";

// RFC 6238 generator used only by tests; secrets never leave process memory.
function totp(uri, step = 0) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const secret = new URL(uri).searchParams.get("secret");
  const bits = [...secret.toUpperCase()]
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + step));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    "0",
  );
}

test(
  "isolated Better Auth and Cleanbury boundary evaluation",
  { timeout: 120000 },
  async (t) => {
    const f = await fixture();
    t.after(() => f.pool.end());
    const password = randomBytes(24).toString("base64url");
    const invalidPassword = randomBytes(24).toString("base64url");
    const adminEmail = "admin@example.invalid";
    const adminId = await f.provision(adminEmail, password, "admin");
    const techId = await f.provision(
      "tech@example.invalid",
      password,
      "technician",
    );
    const admin = client(f.auth);
    const tech = client(f.auth);
    let recoveryCode;

    await t.test(
      "public and alternate account creation denied; safe invalid login and brute force",
      async () => {
        const anonymous = client(f.auth);
        for (const path of [
          "/sign-up/email",
          "/sign-in/social",
          "/admin/create-user",
          "/organization/create",
        ]) {
          const result = await anonymous.call(path, {
            email: "intruder@example.invalid",
            password,
            name: "Synthetic",
            provider: "google",
          });
          assert.ok(result.status >= 400, path);
        }
        const bad1 = await anonymous.call("/sign-in/email", {
          email: adminEmail,
          password: invalidPassword,
        });
        const bad2 = await anonymous.call("/sign-in/email", {
          email: "missing@example.invalid",
          password: invalidPassword,
        });
        assert.equal(bad1.status, 401);
        assert.deepEqual(bad1.data, bad2.data);
        let last;
        for (let i = 0; i < 6; i++)
          last = await anonymous.call("/sign-in/email", {
            email: adminEmail,
            password: invalidPassword,
          });
        assert.equal(last.status, 429);
        assert.equal(await f.authorize("", "admin"), 401);
      },
    );
    await t.test(
      "login, cookie policy, server authorization, MFA enrollment and old session rotation",
      async () => {
        const login = await admin.call("/sign-in/email", {
          email: adminEmail,
          password,
        });
        assert.equal(login.status, 200);
        const initialCookie = admin.cookie;
        assert.equal(
          (await admin.call("/sign-in/email", { email: adminEmail, password }))
            .status,
          200,
        );
        assert.ok(
          admin.cookie !== initialCookie,
          "Credential login must issue a new session identifier",
        );
        const cookieHeader = login.headers.getSetCookie().join(";");
        for (const attr of [/HttpOnly/i, /Secure/i, /SameSite=Lax/i])
          assert.ok(
            attr.test(cookieHeader),
            "Missing session cookie attribute",
          );
        assert.equal(await f.authorize(admin.cookie, "admin"), 403);
        const old = admin.cookie;
        const enable = await admin.call("/two-factor/enable", { password });
        assert.equal(enable.status, 200);
        recoveryCode = enable.data.backupCodes[0];
        const invalid = await admin.call("/two-factor/verify-totp", {
          code: "invalid",
        });
        assert.ok(invalid.status >= 400);
        const verified = await admin.call("/two-factor/verify-totp", {
          code: totp(enable.data.totpURI),
        });
        assert.equal(verified.status, 200);
        assert.ok(admin.cookie !== old, "Enrollment must rotate the session");
        assert.equal(await f.authorize(old, "admin"), 401);
        assert.equal(await f.authorize(admin.cookie, "admin"), 200);
        assert.equal(
          (
            await tech.call("/sign-in/email", {
              email: "tech@example.invalid",
              password,
            })
          ).status,
          200,
        );
        assert.equal(await f.authorize(tech.cookie, "admin"), 403);
        await f.pool.query("INSERT INTO test_job VALUES ($1,$2)", [
          "assigned",
          techId,
        ]);
        await f.pool.query("INSERT INTO test_job VALUES ($1,$2)", [
          "other",
          adminId,
        ]);
        assert.equal(
          await f.authorize(tech.cookie, undefined, "assigned"),
          200,
        );
        assert.equal(await f.authorize(tech.cookie, undefined, "other"), 403);
        const escalation = await tech.call("/update-user", {
          role: "admin",
          twoFactorEnabled: true,
        });
        assert.equal(escalation.status, 403);
        assert.equal(await f.authorize(tech.cookie, "admin"), 403);
        const stored = await f.pool.query(
          'SELECT secret,"backupCodes" FROM "twoFactor" WHERE "userId"=$1',
          [adminId],
        );
        assert.ok(!JSON.stringify(stored.rows).includes(recoveryCode));
      },
    );
    await t.test(
      "invitation authorization, mailbox binding, expiry, revocation, role injection and concurrent single use",
      async () => {
        await assert.rejects(
          f.invite("", "invite@example.invalid"),
          /Forbidden/,
        );
        await assert.rejects(
          f.invite(tech.cookie, "invite@example.invalid"),
          /Forbidden/,
        );
        async function invitation(email) {
          await f.invite(admin.cookie, email);
          return f.mail.at(-1).token;
        }
        const token = await invitation("invite@example.invalid");
        await assert.rejects(
          f.accept({
            token: randomBytes(32).toString("base64url"),
            email: "invite@example.invalid",
            password,
          }),
          /Invalid invitation/,
        );
        await assert.rejects(
          f.accept({ token, email: "other@example.invalid", password }),
        );
        await assert.rejects(
          f.accept({
            token,
            email: "invite@example.invalid",
            password,
            role: "admin",
          }),
        );
        const attempts = await Promise.allSettled([
          f.accept({ token, email: "invite@example.invalid", password }),
          f.accept({ token, email: "invite@example.invalid", password }),
        ]);
        assert.equal(
          attempts.filter((a) => a.status === "fulfilled").length,
          1,
        );
        const accounts = await f.pool.query(
          'SELECT staff.role, u."emailVerified" FROM "user" u JOIN staff ON staff.user_id=u.id WHERE u.email=$1',
          ["invite@example.invalid"],
        );
        assert.deepEqual(accounts.rows, [
          { role: "technician", emailVerified: true },
        ]);
        await assert.rejects(
          f.accept({ token, email: "invite@example.invalid", password }),
        );
        for (const kind of ["expired", "revoked"]) {
          const email = `${kind}@example.invalid`;
          const value = await invitation(email);
          if (kind === "expired")
            await f.pool.query(
              "UPDATE invitation SET expires_at=now()-interval '1 minute' WHERE digest=$1",
              [f.digest(value)],
            );
          else
            await f.pool.query(
              "UPDATE invitation SET revoked=true WHERE digest=$1",
              [f.digest(value)],
            );
          await assert.rejects(f.accept({ token: value, email, password }));
        }
      },
    );
    await t.test(
      "challenge cannot access API; recovery code is single-use; logout revokes",
      async () => {
        const challenge = client(f.auth);
        const login = await challenge.call("/sign-in/email", {
          email: adminEmail,
          password,
        });
        assert.equal(login.data.twoFactorRedirect, true);
        assert.equal(await f.authorize(challenge.cookie, "admin"), 401);
        assert.equal(
          (
            await challenge.call("/two-factor/verify-backup-code", {
              code: recoveryCode,
            })
          ).status,
          200,
        );
        assert.equal(await f.authorize(challenge.cookie, "admin"), 200);
        const old = challenge.cookie;
        assert.equal((await challenge.call("/sign-out", {})).status, 200);
        assert.equal(await f.authorize(old, "admin"), 401);
        await challenge.call("/sign-in/email", { email: adminEmail, password });
        assert.ok(
          (
            await challenge.call("/two-factor/verify-backup-code", {
              code: recoveryCode,
            })
          ).status >= 400,
        );
      },
    );
    await t.test(
      "session expiry, deactivation and immediate permission/object changes without cache",
      async () => {
        await f.pool.query(
          "UPDATE staff SET role='technician' WHERE user_id=$1",
          [adminId],
        );
        assert.equal(await f.authorize(admin.cookie, "admin"), 403);
        await f.pool.query("UPDATE staff SET role='admin' WHERE user_id=$1", [
          adminId,
        ]);
        await f.pool.query("UPDATE staff SET enabled=false WHERE user_id=$1", [
          techId,
        ]);
        assert.equal(await f.authorize(tech.cookie), 403);
        await f.pool.query("UPDATE staff SET enabled=true WHERE user_id=$1", [
          techId,
        ]);
        await f.pool.query("UPDATE test_job SET technician_id=$1 WHERE id=$2", [
          adminId,
          "assigned",
        ]);
        assert.equal(
          await f.authorize(tech.cookie, undefined, "assigned"),
          403,
        );
        await f.pool.query(
          'UPDATE session SET "expiresAt"=now()-interval \'1 minute\' WHERE "userId"=$1',
          [techId],
        );
        assert.equal(await f.authorize(tech.cookie), 401);
      },
    );
    await t.test(
      "concurrent TOTP challenges grant one session and an operator reset revokes both factors and sessions",
      async () => {
        const email = "concurrent@example.invalid";
        const id = await f.provision(email, password, "admin");
        const enrolled = client(f.auth);
        await enrolled.call("/sign-in/email", { email, password });
        const setup = await enrolled.call("/two-factor/enable", { password });
        const uri = setup.data.totpURI;
        const initial = totp(uri);
        assert.equal(
          (await enrolled.call("/two-factor/verify-totp", { code: initial }))
            .status,
          200,
        );
        const peers = [client(f.auth), client(f.createHandler())];
        for (const peer of peers) {
          assert.equal(
            (await peer.call("/sign-in/email", { email, password })).data
              .twoFactorRedirect,
            true,
          );
          assert.equal(await f.authorize(peer.cookie, "admin"), 401);
        }
        // Use the next accepted time step so this exercises a fresh code, even on fast CI.
        const code = totp(uri, 1);
        const responses = await Promise.all(
          peers.map((peer) => peer.call("/two-factor/verify-totp", { code })),
        );
        assert.deepEqual(responses.map((r) => r.status).sort(), [200, 403]);
        assert.equal(
          responses.find((r) => r.status === 403).headers.has("set-cookie"),
          false,
        );
        assert.deepEqual(
          (
            await Promise.all(
              peers.map((peer) => f.authorize(peer.cookie, "admin")),
            )
          ).sort(),
          [200, 401],
        );
        assert.equal(
          (await enrolled.call("/two-factor/disable", { password })).status,
          403,
        );
        await assert.rejects(f.resetFactor(tech.cookie, id), /Forbidden/);
        await assert.rejects(f.resetFactor(enrolled.cookie, id), /Forbidden/);
        await f.resetFactor(admin.cookie, id);
        const disabled = client(f.auth);
        assert.equal(
          (await disabled.call("/sign-in/email", { email, password })).status,
          401,
        );
        assert.equal(await f.authorize(disabled.cookie, "admin"), 401);
        for (const peer of [...peers, enrolled])
          assert.equal(await f.authorize(peer.cookie, "admin"), 401);
        assert.equal(
          (
            await f.pool.query('SELECT id FROM "twoFactor" WHERE "userId"=$1', [
              id,
            ])
          ).rowCount,
          0,
        );
        assert.equal(
          (
            await f.pool.query("SELECT enabled FROM staff WHERE user_id=$1", [
              id,
            ])
          ).rows[0].enabled,
          false,
        );
      },
    );
    await t.test(
      "password reset safe responses, redirect checks, expiry, single-use, revocation and MFA retention",
      async () => {
        const reset = client(f.auth);
        const valid = await reset.call("/request-password-reset", {
          email: adminEmail,
          redirectTo: "https://auth.example.invalid/reset",
        });
        const token = f.mail.at(-1).token;
        const unknown = await reset.call("/request-password-reset", {
          email: "absent@example.invalid",
          redirectTo: "https://auth.example.invalid/reset",
        });
        assert.equal(valid.status, 200);
        assert.deepEqual(valid.data, unknown.data);
        assert.ok(
          (
            await client(f.auth).call("/request-password-reset", {
              email: adminEmail,
              redirectTo: "https://attacker.invalid",
            })
          ).status >= 400,
        );
        await f.pool.query(
          "UPDATE verification SET \"expiresAt\"=now()-interval '1 minute' WHERE identifier=$1",
          [`reset-password:${token}`],
        );
        const nextPassword = randomBytes(24).toString("base64url");
        assert.ok(
          (
            await reset.call("/reset-password", {
              token,
              newPassword: nextPassword,
            })
          ).status >= 400,
        );
        await reset.call("/request-password-reset", { email: adminEmail });
        const fresh = f.mail.at(-1).token;
        assert.equal(
          (
            await reset.call("/reset-password", {
              token: fresh,
              newPassword: nextPassword,
            })
          ).status,
          200,
        );
        assert.ok(
          (
            await reset.call("/reset-password", {
              token: fresh,
              newPassword: password,
            })
          ).status >= 400,
        );
        assert.equal(await f.authorize(admin.cookie, "admin"), 401);
        const login = await client(f.auth).call("/sign-in/email", {
          email: adminEmail,
          password: nextPassword,
        });
        assert.equal(login.data.twoFactorRedirect, true);
        assert.equal(
          (await reset.call("/request-password-reset", { email: adminEmail }))
            .status,
          429,
        );
        assert.ok(!JSON.stringify(f.events).includes(fresh));
      },
    );
    await t.test(
      "individual and global native revocation invalidate copied cookies",
      async () => {
        const a = client(f.auth),
          b = client(f.auth);
        await a.call("/sign-in/email", {
          email: "tech@example.invalid",
          password,
        });
        await b.call("/sign-in/email", {
          email: "tech@example.invalid",
          password,
        });
        const sessions = await a.call("/list-sessions");
        assert.equal(sessions.status, 200);
        const bSession = await b.call("/get-session");
        assert.equal(
          (
            await a.call("/revoke-session", {
              token: bSession.data.session.token,
            })
          ).status,
          200,
        );
        assert.equal(await f.authorize(b.cookie), 401);
        assert.equal((await a.call("/revoke-sessions", {})).status, 200);
        assert.equal(await f.authorize(a.cookie), 401);
      },
    );
    await t.test("cross-origin mutations fail", async () => {
      const result = await client(f.auth).call(
        "/sign-in/email",
        { email: "tech@example.invalid", password },
        { origin: "https://attacker.invalid" },
      );
      assert.equal(result.status, 403);
    });
    await t.test(
      "SECURITY GATE: enrollment revokes every pre-MFA session",
      async () => {
        const email = "stale-session@example.invalid";
        await f.provision(email, password, "admin");
        const enrollment = client(f.auth),
          stale = client(f.auth);
        await enrollment.call("/sign-in/email", { email, password });
        await stale.call("/sign-in/email", { email, password });
        assert.equal(await f.authorize(stale.cookie, "admin"), 403);
        const enable = await enrollment.call("/two-factor/enable", {
          password,
        });
        assert.equal(
          (
            await enrollment.call("/two-factor/verify-totp", {
              code: totp(enable.data.totpURI),
            })
          ).status,
          200,
        );
        assert.equal(
          await f.authorize(stale.cookie, "admin"),
          401,
          "A pre-MFA session must not gain privilege merely because the account enabled MFA elsewhere",
        );
      },
    );
    await t.test(
      "SECURITY GATE: a TOTP accepted during enrollment cannot be replayed for a new login",
      async () => {
        const email = "replay@example.invalid";
        await f.provision(email, password, "admin");
        const enrolled = client(f.auth);
        await enrolled.call("/sign-in/email", { email, password });
        const enable = await enrolled.call("/two-factor/enable", { password });
        const code = totp(enable.data.totpURI);
        assert.equal(
          (await enrolled.call("/two-factor/verify-totp", { code })).status,
          200,
        );
        const attacker = client(f.auth);
        assert.equal(
          (await attacker.call("/sign-in/email", { email, password })).data
            .twoFactorRedirect,
          true,
        );
        const replay = await attacker.call("/two-factor/verify-totp", { code });
        assert.equal(replay.status, 403);
        assert.equal(await f.authorize(attacker.cookie, "admin"), 401);
        assert.ok(
          replay.status >= 400,
          "Previously accepted TOTP was reused in a distinct login challenge",
        );
      },
    );
  },
);
