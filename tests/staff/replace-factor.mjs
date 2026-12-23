import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

export async function exerciseRotation({
  origin,
  browser,
  client,
  post,
  pageStatus,
  query,
  fresh,
  totp,
  peer,
  other,
  email,
  password,
  factor,
  enrolledCode,
  replay,
  logs,
}) {
  const { id } = (await query('SELECT id FROM "User" WHERE email=$1', [email]))
    .rows[0];
  const next = fresh();
  const aka = (setup) => new URL(setup.uri).searchParams.get("secret");
  // Advance only this synthetic user's replay window without a wall-clock sleep.
  async function unused() {
    const code = totp(factor.secret);
    const mark = createHmac("sha256", replay)
      .update(id + ":" + code)
      .digest("hex");
    await query(
      `UPDATE "SpentCode" SET "expiresAt"=now()-interval '1 second' WHERE digest=$1`,
      [mark],
    );
    return code;
  }
  const attempt = (setup) => ({
    ticket: setup.ticket,
    code: totp(aka(setup)),
    next,
    saved: "yes",
  });
  await post(peer, "factor-start", { password, code: enrolledCode }, 403);
  await post(
    peer,
    "factor-start",
    { password: next, code: await unused() },
    403,
  );
  const canceled = await post(peer, "factor-start", {
    password,
    code: await unused(),
  });
  await post(peer, "factor-cancel", { ticket: canceled.ticket });
  await post(peer, "factor-confirm", attempt(canceled), 403);
  const expired = await post(peer, "factor-start", {
    password,
    code: await unused(),
  });
  await query(
    `UPDATE "Verification" SET "expiresAt"=now()-interval '1 second' WHERE identifier LIKE 'replace-factor:%'`,
  );
  await post(peer, "factor-confirm", attempt(expired), 403);

  const parallel = await client();
  await post(parallel, "login", { email, password });
  await post(parallel, "backup", { code: factor.codes[0] });
  const page = await browser.newPage({
    storageState: await peer.storageState(),
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(12000);
  await page.goto(origin + "/admin/settings/security");
  await page.waitForLoadState("networkidle");
  const panel = page.locator(".factor-change");
  const click = (name) =>
    panel.getByRole("button", { name, exact: true }).click();
  await click("Change authenticator");
  await panel.locator('[name="password"]').fill(password);
  await panel.locator('[name="code"]').fill(await unused());
  const start = page.waitForResponse((r) => r.url().endsWith("/factor-start"));
  await click("Verify current access");
  const response = await start;
  assert.equal(response.status(), 200);
  assert.match(response.headers()["cache-control"], /no-store/);
  const setup = await response.json();
  assert.equal(new Set(setup.codes).size, 10);
  assert.ok(aka(setup) !== factor.secret);
  const pending = (
    await query(
      `SELECT value FROM "Verification" WHERE identifier LIKE 'replace-factor:%'`,
    )
  ).rows;
  assert.equal(pending.length, 1);
  assert.ok(!pending[0].value.includes(setup.codes[0]));
  assert.equal(await panel.locator("svg").count(), 0);
  await click("Show new setup");
  await panel.locator("svg").waitFor();
  assert.equal(await panel.locator("li").count(), 10);
  assert.ok(await panel.evaluate((p) => p.scrollWidth <= p.clientWidth));
  await post(other, "factor-confirm", attempt(setup), 403);
  await post(parallel, "factor-confirm", attempt(setup), 403);
  await post(peer, "factor-confirm", { ...attempt(setup), saved: "no" }, 403);
  await pageStatus(peer, "/admin", 200);
  await panel.locator('[name="saved"]').check();
  await panel.locator('[name="next"]').fill(next);
  await panel.locator('[name="repeat"]').fill(next);
  await panel.locator('[name="code"]').fill(totp(aka(setup)));
  // Simulate a committed change followed by loss of the response.
  let committed = false;
  await page.route("**/api/staff/factor-confirm", async (route) => {
    committed = (await route.fetch()).status() === 200;
    await route.abort();
  });
  await click("Confirm and sign out");
  await panel.getByText(/couldn’t confirm the result/).waitFor();
  assert.ok(committed);
  assert.equal(await panel.locator("svg,li").count(), 0);
  await page.close();
  await post(peer, "factor-confirm", attempt(setup), 403);
  await pageStatus(parallel, "/admin", 307);
  await pageStatus(other, "/admin", 200);
  const renewed = await client();
  await post(renewed, "login", { email, password }, 403);
  assert.ok(
    (await post(renewed, "login", { email, password: next })).challenge,
  );
  await post(renewed, "backup", { code: factor.codes[1] }, 403);
  await post(renewed, "totp", { code: totp(factor.secret) }, 403);
  await post(renewed, "totp", { code: totp(aka(setup), 1) });
  await pageStatus(renewed, "/admin/crm/dashboard", 200);
  await post(renewed, "logout");
  await post(renewed, "login", { email, password: next });
  await post(renewed, "backup", { code: setup.codes[0] });
  await pageStatus(renewed, "/admin", 200);
  await post(renewed, "revoke-all", { password: next });
  const events = await query(
    `SELECT * FROM "SecurityEvent" WHERE actor=$1 AND target=$1 AND success AND action='reset-factor'`,
    [id],
  );
  assert.equal(events.rowCount, 1);
  for (const value of [
    password,
    next,
    setup.ticket,
    aka(setup),
    setup.codes[0],
  ]) {
    assert.ok(
      !logs().includes(value) && !JSON.stringify(events.rows).includes(value),
    );
  }
  await renewed.dispose();
  await parallel.dispose();
  console.log(
    "PASS mobile Owner rotation, cancellation, expiry, session isolation, lost response, new TOTP and recovery",
  );
}
