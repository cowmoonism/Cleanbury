import assert from "node:assert/strict";
import pg from "pg";
const url = new URL(process.env.DATABASE_URL);
assert.ok(
  ["localhost", "127.0.0.1"].includes(url.hostname) &&
    url.pathname === "/cleanbury_test" &&
    !url.search &&
    !url.hash &&
    ["postgres:", "postgresql:"].includes(url.protocol),
);
const pool = new pg.Pool({ connectionString: url.href, max: 1 });
try {
  assert.equal(
    (
      await pool.query(
        'SELECT count(*)::int AS count FROM "_prisma_migrations" WHERE finished_at IS NOT NULL',
      )
    ).rows[0].count,
    1,
  );
  await pool.query("BEGIN");
  await pool.query('INSERT INTO "FoundationProbe" (id) VALUES (1)');
  assert.equal(
    (await pool.query('SELECT id FROM "FoundationProbe"')).rows[0].id,
    1,
  );
  await pool.query("ROLLBACK");
  assert.equal(
    (await pool.query('SELECT * FROM "FoundationProbe"')).rowCount,
    0,
  );
  // Fresh database only. No production connection or destructive reset is accepted.
  await pool.query("CREATE DATABASE cleanbury_auth_test");
  console.log(
    "PASS: migration applied, transaction rolled back, isolated auth database created",
  );
} finally {
  await pool.end();
}
