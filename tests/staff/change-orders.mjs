import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// All non-catalog values below describe isolated, fictional work.
export async function changeOrders(op, id, query) {
  const get = () => op("job", { id });
  const snapshot = async () =>
    (
      await query(
        'SELECT md5(content::text) AS cms, (SELECT md5(jsonb_agg(p ORDER BY p."serviceCode",p."effectiveFrom")::text) FROM "ServicePrice" p) AS prices FROM "PublishedSite"',
        [],
      )
    ).rows;
  const start = await snapshot();
  const original = await get();
  const base = (await get()).choices;
  const line = (c) => base.find((l) => l.code === c);
  const send = (payload, status = 200) => op("changeOrder", payload, status);
  const make = async (codes, total, data = {}) => {
    const j = await get();
    return {
      id,
      version: String(j.revision),
      requestKey: randomUUID(),
      siteVersion: String(j.property.version),
      slots: JSON.stringify(
        j.visits
          .filter((x) => !["CANCELLED", "NO_SHOW"].includes(x.stage))
          .map((v) => [v.id, v.version]),
      ),
      codes,
      total: String(total),
      quote: JSON.stringify(
        codes.split(",").map((c) => line(c)?.revision || "missing"),
      ),
      consent: "yes",
      decision: "Approved",
      reason: "Synthetic scope review",
      approvalMethod: "In person",
      sizeSqFt: "950",
      hvac: "1",
      dryer: "Standard",
      chimney: "One wood-burning",
      ...data,
    };
  };
  const accept = async (codes, total, data = {}) => {
    const payload = await make(codes, total, data);
    await send(payload);
    const job = await get(),
      q = job.provisional;
    assert.equal(q.total, total);
    assert.equal(q.approved.method, payload.approvalMethod);
    assert.equal(q.history.at(-1).actor, q.approved.actor);
    assert.ok(q.approved.at);
    assert.deepEqual(
      job.items.map((l) => l.serviceCode),
      codes.split(","),
    );
    return payload;
  };
  assert.ok(!line("sanitize") && !line("other"));
  await send(
    await make("sanitize", 25000, { custom: "250", explanation: "Blocked" }),
    400,
  );
  await send(await make("duct,residential-duct", 44000), 400);
  await send(await make("fresh-home,dryer", 37800), 400);
  await send(await make("fresh-home", 27900, { hvac: "2" }), 400);
  await send(await make("fresh-home", 27900, { policy: "Senior" }), 400);
  await send(
    await make("duct-repair", 25000, {
      custom: "250",
      explanation: "EnviroCON",
    }),
    400,
  );
  for (const custom of ["", "0", "-1", "1.234", "3e2"])
    await send(
      await make("duct-repair", 100, { custom, explanation: "QA" }),
      400,
    );
  await send(await make("duct", 22000, { consent: "" }), 400);
  assert.equal((await get()).revision, original.revision);
  await accept("duct", 22000);
  await accept("duct", 20800, {
    policy: "Senior",
    materials: "10",
    materialNote: "Synthetic accessory",
  });
  await accept("duct", 22000);
  const payload = await make("duct,dryer", 31900);
  const stale = { ...payload, requestKey: randomUUID() };
  const results = await Promise.allSettled([send(payload), send(stale)]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const ok = results[0].status === "fulfilled" ? payload : stale;
  await send(results[0].status === "fulfilled" ? stale : payload, 409);
  // Ignore the accepted response and retry the identical intent.
  await send(ok);
  await send({ ...ok, reason: "different request" }, 409);
  assert.equal(
    (await get()).provisional.history.length,
    (original.provisional.history?.length || 0) + 4,
  );
  await accept("duct", 22000);
  const split = await make("duct,chimney,camera", 43800, {
    decision: "Partial",
    declinedCodes: "camera",
    approvedTotal: "33900",
  });
  for (const denied of [
    { approvedTotal: "43800" },
    { declinedCodes: "duct" },
    { declinedCodes: "camera,chimney" },
    { decision: "Approved" },
  ])
    await send({ ...split, ...denied, requestKey: randomUUID() }, 400);
  await send(split);
  await send(split);
  const mixed = await get();
  assert.deepEqual(
    mixed.items.map((l) => l.serviceCode),
    ["duct", "chimney"],
  );
  assert.equal(mixed.provisional.total, 33900);
  const evidence = mixed.provisional.history.at(-1);
  assert.equal(evidence.decision, "Partial");
  assert.equal(evidence.proposed.total, 43800);
  assert.equal(evidence.proposed.approved, undefined);
  assert.equal(evidence.accepted.total, 33900);
  assert.equal(evidence.accepted.approved.actor, evidence.actor);
  await accept("fresh-home", 27900);
  await accept("fresh-home,deodorize", 37800, { odor: "yes" });
  const previous = await get();
  await send(
    await make("duct-repair", 35000, {
      decision: "Declined",
      custom: "350",
      explanation: "Synthetic proposed repair",
    }),
  );
  const declined = await get();
  assert.equal(declined.provisional.total, previous.provisional.total);
  assert.deepEqual(declined.items, previous.items);
  assert.equal(declined.provisional.history.at(-1).decision, "Declined");
  await accept("duct", 43000, {
    hvac: "2",
    sizeSqFt: "2400",
    custom: "430",
    explanation: "Two systems and additional area",
  });
  await accept("duct-repair", 22555, {
    custom: "225.55",
    explanation: "Agreed repair",
  });
  await accept("duct-repair", 32033, {
    custom: "270.33",
    explanation: "Additional section",
    materials: "50",
    materialNote: "Replacement part",
  });
  await send(
    await make("duct-repair,dryer,filter", 50000, {
      rates: JSON.stringify({ "duct-repair": "251", filter: "100" }),
      materials: "50",
      materialNote: "Filter",
      explanation: "Full proposal",
      decision: "Declined",
    }),
  );
  await accept("duct-repair,dryer", 35000, {
    custom: "251",
    explanation: "Partial approval, filter excluded",
  });
  await accept("dryer", 13500, {
    custom: "135",
    overrides: "dryer",
    explanation: "Longer route",
  });
  await accept("duct,dryer", 31900);
  const final = await get();
  assert.deepEqual(await snapshot(), start);
  assert.equal(final.provisional.history.at(-1).before.total, 13500);
  assert.equal(final.provisional.history.at(-1).proposed.total, 31900);
  console.log(
    "PASS A-N commercial changes, replays, concurrency, refusals, partial acceptance, held offer, immutable CMS",
  );
  return final;
}
