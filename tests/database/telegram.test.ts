import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { telegram, type Claim } from "../../src/server/delivery.ts";
import { verifyChannel } from "../../src/server/telegram-channel.ts";
import {
  demoOrigin,
  origins,
  localOrigins,
  production,
  staticPreview,
  websiteMetadata,
} from "../../src/server/origins.ts";

test("Telegram rejects internal callbacks and respects the longest 429 pause", async () => {
  const env = {
    APP_ENV: "development",
    INTAKE_DESTINATION: "TEST",
    AUTH_BASE_URL: demoOrigin,
    CRM_BASE_URL: demoOrigin,
    TELEGRAM_NOTIFICATIONS_ENABLED: "true",
    TELEGRAM_BOT_TOKEN: "111111:" + randomBytes(32).toString("hex"),
    TELEGRAM_LEADS_CHAT_ID: "-10000000000",
  };
  const job: Claim = {
    event: randomUUID(),
    token: randomUUID(),
    attempt: 1,
    lead: randomUUID(),
    ref: "CB-1234567890ABCDEF",
    service: "Staff callback",
    city: null,
    region: null,
    source: "internal",
    status: "CONTACTED",
    submitted: new Date(),
  };
  let requests = 0;
  const send = telegram(env, async () => {
    requests++;
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": "120" },
    });
  });
  assert.deepEqual(await send(job), { code: "DENIED" });
  assert.equal(requests, 0);
  const website = { ...job, source: "website", service: "Air Duct Cleaning" };
  assert.deepEqual(await send(website), { code: "RATE_LIMIT", seconds: 120 });
  for (const [body, header, seconds] of [
    [5, 90, 90],
    [125, 30, 125],
    [0, 0, 60],
    [86405, 20, 86401],
  ]) {
    const transport = telegram(env, async () =>
      Response.json(
        { ok: false, parameters: { retry_after: body } },
        { status: 429, headers: { "Retry-After": String(header) } },
      ),
    );
    assert.deepEqual(await transport(website), { code: "RATE_LIMIT", seconds });
  }
});

test("explicit origins and safe structured data", () => {
  const env = { APP_ENV: "development", AUTH_BASE_URL: demoOrigin };
  assert.equal(localOrigins(env).crm, demoOrigin);
  const live = {
    APP_ENV: "production",
    WEBSITE_BASE_URL: production.website,
    AUTH_BASE_URL: production.crm,
    CRM_BASE_URL: production.crm,
  };
  assert.equal(origins(live), production);
  assert.throws(() => localOrigins(live));
  for (const website of [
    staticPreview,
    production.www,
    production.crm,
    production.website + "/",
    production.website + ".invalid",
  ]) {
    assert.throws(() => origins({ ...live, WEBSITE_BASE_URL: website }));
    assert.throws(() => origins({ ...env, WEBSITE_BASE_URL: website }));
  }
  for (const origin of [
    demoOrigin + "/",
    "http://localhost:17849",
    production.crm,
    staticPreview,
  ])
    assert.throws(() => origins({ ...env, AUTH_BASE_URL: origin }));
  assert.throws(() => origins({ ...live, APP_ENV: "staging" }));
  const title = "</script><script>alert(1)</script>";
  const json = websiteMetadata(demoOrigin, title, "&");
  assert.doesNotMatch(json, /[<>&]/);
  assert.equal(JSON.parse(json).name, title);
});

test("private group command and channel post discovery, no webhook or acknowledgement changes", async () => {
  const marker = "/cleanbury_abcdef123456@ExampleBot";
  const env = {
    APP_ENV: "development",
    INTAKE_DESTINATION: "TEST",
    TELEGRAM_NOTIFICATIONS_ENABLED: "true",
    TELEGRAM_BOT_TOKEN: "111111:" + randomBytes(32).toString("hex"),
    CLEANBURY_TEST_MARKER: marker,
  };
  const chat = { id: -10012345678, type: "supergroup" };
  const user = { id: 111111, is_bot: true, username: "examplebot" };
  const message = { chat, text: marker, from: { is_bot: false } };
  const data: Record<string, unknown> = {
    getMe: user,
    getWebhookInfo: { url: "" },
    getUpdates: [{ message }],
    getChat: { ...chat, permissions: { can_send_messages: true } },
    getChatMember: { user, status: "member" },
  };
  const api =
    (replace: Record<string, unknown> = {}): typeof fetch =>
    async (url, options) => {
      const method = String(url).split("/").at(-1)!;
      assert.equal(options?.redirect, "error");
      assert.ok(Object.hasOwn(data, method));
      if (method === "getUpdates")
        assert.deepEqual(JSON.parse(String(options.body)), {
          limit: 100,
          timeout: 0,
        });
      return Response.json({
        ok: true,
        result: { ...data, ...replace }[method],
      });
    };
  assert.equal(await verifyChannel(env, api()), String(chat.id));
  for (const invalid of [
    { getMe: { ...user, id: 123 } },
    { getMe: { ...user, can_read_all_group_messages: true } },
    { getMe: { ...user, username: "OtherBot" } },
    { getWebhookInfo: { url: "https://invalid.example/" } },
    { getUpdates: [{ message: { ...message, text: "wrong" } }] },
    {
      getUpdates: [
        { message },
        { message: { ...message, chat: { ...chat, id: -123456789 } } },
      ],
    },
    { getChat: { ...chat, username: "public" } },
    { getChat: { ...chat, linked_chat_id: 123 } },
    { getChat: { ...chat, permissions: { can_send_messages: false } } },
    { getChatMember: { user, status: "administrator" } },
  ])
    await assert.rejects(verifyChannel(env, api(invalid)));
  await assert.rejects(
    verifyChannel(env, async (url) => {
      throw Error(String(url));
    }),
    /^Error: getMe connection or response error$/,
  );
  const channel = { ...chat, type: "channel" };
  const role = {
    user,
    status: "administrator",
    can_post_messages: true,
    can_manage_chat: true,
  };
  const channelEnv = {
    ...env,
    CLEANBURY_TEST_MARKER: "CLEANBURY-abcdef123456",
  };
  const settings = {
    getUpdates: [
      {
        channel_post: { chat: channel, text: channelEnv.CLEANBURY_TEST_MARKER },
      },
    ],
    getChat: channel,
    getChatMember: role,
  };
  assert.equal(await verifyChannel(channelEnv, api(settings)), String(chat.id));
  for (const override of [
    { can_delete_messages: true },
    { can_post_messages: false },
  ])
    await assert.rejects(
      verifyChannel(
        channelEnv,
        api({ ...settings, getChatMember: { ...role, ...override } }),
      ),
    );
});
