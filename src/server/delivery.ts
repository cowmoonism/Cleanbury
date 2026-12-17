import "server-only";
import { demoOrigin, localOrigins } from "./origins.ts";
import { endpoint } from "./telegram-channel.ts";
import { validState } from "./lead.ts";
import type pg from "pg";
import type { Settings } from "../../prisma/settings.ts";
export type Claim = {
  event: string;
  token: string;
  attempt: number;
  lead: string;
  ref: string;
  service: string;
  city: string | null;
  region: string | null;
  source: string;
  submitted: Date;
  status: string;
};
type Result = {
  code:
    | "DELIVERED"
    | "DENIED"
    | "RATE_LIMIT"
    | "UNAVAILABLE"
    | "AMBIGUOUS"
    | "TIMEOUT";
  seconds?: number;
  receipt?: string;
};
type Transport = (job: Claim) => Promise<Result>;

export function telegram(
  env: Settings,
  send: typeof fetch = fetch,
  timeout = 8000,
): Transport {
  const {
    TELEGRAM_BOT_TOKEN: token,
    TELEGRAM_LEADS_CHAT_ID: chat,
    CRM_BASE_URL: base,
  } = env;
  const live = env.APP_ENV === "production";
  if (
    (!live && env.APP_ENV !== "development") ||
    env.TELEGRAM_NOTIFICATIONS_ENABLED !== "true" ||
    !token ||
    !/^\d{6,16}:[a-zA-Z0-9_-]{30,80}$/.test(token) ||
    !chat ||
    !/^-[1-9]\d{5,15}$/.test(chat) ||
    !base ||
    (live
      ? env.RENDER !== "true" ||
        env.INTAKE_DESTINATION !== "LIVE" ||
        env.MOCK_RESULT ||
        env.CI ||
        env.DATABASE_URL ||
        env.AUTH_DATABASE_URL ||
        env.MIGRATION_DATABASE_URL ||
        env.CRM_DATABASE_URL ||
        env.CMS_DATABASE_URL ||
        env.AUTH_KEYRING ||
        env.INTAKE_KEY ||
        !(
          base === "https://cleanburycleaning.com" ||
          /^https:\/\/cleanbury-live(-[a-z0-9]+)?\.onrender\.com$/.test(base)
        )
      : env.INTAKE_DESTINATION !== "TEST" ||
        base !== localOrigins(env).crm ||
        base !== demoOrigin)
  )
    throw Error("Invalid local test destination");
  return async (job) => {
    if (
      !/^CB-[0-9A-F]{16}$/.test(job.ref) ||
      !/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(
        job.lead,
      )
    )
      return { code: "DENIED" };
    // Plain text. Never forward customer fields or untrusted markup.
    const service = /^[A-Za-z0-9 &()-]{1,120}$/.test(job.service)
      ? job.service
      : "See CRM";
    const city = live
      ? (["Glastonbury", "Springfield", "Providence", "Boston"].find(
          (c) => c.toLowerCase() === job.city?.trim().toLowerCase(),
        ) ?? (job.city ? "See CRM" : "Not provided"))
      : job.city &&
          /^[a-zA-Z]+(?:[ '-][a-zA-Z]+){0,4}$/.test(job.city) &&
          job.city.length <= 64 &&
          !/\b(street|road|lane|avenue|drive|suite|apt|blvd)\b/i.test(job.city)
        ? job.city
        : "Not provided";
    const region =
      job.region && validState(job.region) ? job.region : "Not provided";
    if (
      job.source !== "website" ||
      !["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"].includes(
        job.status,
      ) ||
      !(job.submitted instanceof Date) ||
      !Number.isFinite(+job.submitted)
    )
      return { code: "DENIED" };
    const when = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      dateStyle: "medium",
      timeStyle: "long",
    }).format(job.submitted);
    const body = {
      chat_id: chat,
      protect_content: true,
      link_preview_options: { is_disabled: true },
      text: [
        live
          ? "Cleanbury · Website request"
          : "TEST ONLY · SYNTHETIC WEBSITE LEAD",
        "Lead ID: " + job.ref,
        "Service: " + service,
        "City / State: " + city + ", " + region,
        "Source: Website",
        "Received: " + when + " (America/New_York)",
        "Status: " + job.status,
        live
          ? "Owner sign-in and MFA required."
          : "CRM link requires staff sign-in on the demo computer.",
      ].join("\n"),
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "Open Lead in CRM",
              url: base + "/admin/crm/leads/" + job.lead,
            },
          ],
        ],
      },
    };
    const signal = AbortSignal.timeout(timeout);
    try {
      const r = await send(endpoint(token, "sendMessage"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
        redirect: "error",
      });
      const data = await r.json().catch(() => null);
      if (
        r.ok &&
        data?.ok === true &&
        String(data.result?.chat?.id) === chat &&
        Number.isSafeInteger(data.result?.message_id) &&
        data.result.message_id > 0
      )
        return { code: "DELIVERED", receipt: String(data.result.message_id) };
      if (r.status === 429 || data?.error_code === 429) {
        const parameter = data?.parameters?.retry_after;
        const header = r.headers.get("retry-after")?.trim() ?? "";
        const delay = /^\d+$/.test(header)
          ? Number(header)
          : Math.ceil((Date.parse(header) - Date.now()) / 1000);
        const seconds = Math.max(
          Number.isInteger(parameter) && parameter > 0 ? parameter : 0,
          delay > 0 ? delay : 0,
        );
        // Above the database's one-day retry budget, require operator review.
        return { code: "RATE_LIMIT", seconds: Math.min(seconds || 60, 86401) };
      }
      if (r.status === 408) return { code: "TIMEOUT" };
      if (r.status >= 400 && r.status < 500) return { code: "DENIED" };
      if (r.status >= 500 && data?.ok === false) return { code: "UNAVAILABLE" };
      return { code: "AMBIGUOUS" };
    } catch (error) {
      if (signal.aborted) return { code: "TIMEOUT" };
      const cause = (error as { cause?: { code?: string } })?.cause?.code;
      if (
        cause &&
        [
          "ENOTFOUND",
          "EAI_AGAIN",
          "ECONNREFUSED",
          "UND_ERR_CONNECT_TIMEOUT",
        ].includes(cause)
      )
        return { code: "UNAVAILABLE" };
      return { code: "AMBIGUOUS" };
    }
  };
}
export function mock(mode: string): Transport {
  if (!["success", "fail", "temporary", "ambiguous"].includes(mode))
    throw Error("Unknown synthetic outcome");
  return async (job) =>
    mode === "fail"
      ? { code: "DENIED" }
      : mode === "ambiguous"
        ? { code: "AMBIGUOUS" }
        : mode === "temporary" && job.attempt === 1
          ? { code: "UNAVAILABLE" }
          : { code: "DELIVERED", receipt: "1" };
}
export async function processOne(
  db: pg.Pool,
  destination: "MOCK" | "TEST" | "LIVE",
  deliver: Transport,
  probe?: string,
  report?: (state: string, outcome: Result, wait: number) => void,
) {
  if ((destination === "TEST") !== !!probe)
    throw Error("Invalid delivery scope");
  const { rows } = await db.query<Claim>(
    "SELECT * FROM public.claim_delivery($1,$2::uuid)",
    [destination, probe ?? null],
  );
  const callback =
    !rows[0] && destination === "MOCK" && process.env.CRM_V2 === "enabled";
  if (!rows[0] && !callback) return false;
  const client = callback ? await db.connect() : undefined;
  let job = rows[0];
  let outcome: Result, wait: number, state: string;
  const began = Date.now();
  try {
    if (client) {
      // MOCK only. Keep the claim's callback row lock through the local result
      // so cancellation or rescheduling cannot commit between claim and send.
      // Website sends always use a committed lease before any network I/O.
      await client.query("BEGIN");
      job = (await client.query<Claim>("SELECT * FROM public.claim_callback()"))
        .rows[0];
      if (!job) {
        // An expired claim can have been marked ambiguous without a new job.
        await client.query("COMMIT");
        return false;
      }
    }
    outcome = await deliver(job);
    wait = Math.max(
      outcome.seconds ?? 0,
      Math.min(3600, 5 * 2 ** Math.min(10, job.attempt - 1)) +
        Math.floor(Math.random() * 5),
    );
    const result = await (client ?? db).query(
      "SELECT public.finish_delivery($1,$2,$3,$4,$5) AS state",
      [job.event, job.token, outcome.code, wait, outcome.receipt ?? null],
    );
    state = result.rows[0].state;
    if (client) await client.query("COMMIT");
  } catch (error) {
    if (client) await client.query("ROLLBACK");
    throw error;
  } finally {
    client?.release();
  }
  console.info(
    JSON.stringify({
      event: "delivery.attempt",
      destination,
      id: job.event,
      attempt: job.attempt,
      state,
      category: outcome.code,
      durationMs: Date.now() - began,
    }),
  );
  report?.(state, outcome, wait);
  return true;
}
