import type { Settings } from "../../prisma/settings.ts";
import { ownerAddresses } from "./staff/owners.ts";
import { localOrigins, production, staticPreview } from "./origins.ts";
import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
export function local(e: Settings) {
  return e.APP_ENV === "development" || e.APP_ENV === "test";
}
export function launch(e: Settings) {
  const hosted = e.RENDER_EXTERNAL_URL;
  const verify = e.LAUNCH_MODE === "verify";
  const website = verify ? hosted : production.website;
  if (
    e.APP_ENV !== "production" ||
    e.RENDER !== "true" ||
    !["verify", "public"].includes(e.LAUNCH_MODE || "") ||
    !website ||
    !hosted ||
    hosted === staticPreview ||
    !/^https:\/\/cleanbury-live(?:-[a-z0-9]+)?\.onrender\.com$/.test(hosted) ||
    e.WEBSITE_BASE_URL !== website ||
    e.CRM_BASE_URL !== website ||
    e.AUTH_BASE_URL !== website ||
    e.MIGRATION_DATABASE_URL ||
    e.CMS_DATABASE_URL ||
    e.OWNER_INVITE_SHA256 ||
    e.MOCK_RESULT ||
    e.TELEGRAM_LEADS_CHAT_ID ||
    e.CI ||
    e.TELEGRAM_BOT_TOKEN ||
    e.WORKER_DATABASE_URL ||
    e.PUBLIC_CONTENT_APPROVED !== "yes"
  )
    throw Error("Launch disabled");
  return {
    website,
    crm: website,
    verify,
    index: !verify && e.INDEX_PUBLIC === "yes",
  };
}
export function appOrigins(e: Settings) {
  return local(e) ? localOrigins(e) : launch(e);
}
export function ownerOnly(e: Settings) {
  if (local(e)) return false;
  launch(e);
  if (e.OWNER_CRM !== "enabled" || !ownerAddresses(e).length)
    throw Error("Owner disabled");
  return true;
}
export const staffActions = [
  "factor-start",
  "factor-cancel",
  "factor-confirm",
  "activity",
  "accept",
  "login",
  "enroll",
  "totp",
  "backup",
  "password",
  "logout",
  "revoke",
  "revoke-all",
];
export const liveAreas = [
  "leads",
  "customers",
  "properties",
  "jobs",
  "catalog",
  "dashboard",
  "notifications",
  "dispatch",
];
// An isolated test can exercise the same restricted routes without hosted credentials.
export function deskEnabled(e: Settings) {
  if (e.CRM_V2 !== "enabled") return false;
  const limitedTest = e.APP_ENV === "test" && e.TEST_OWNER_SCOPE === "yes";
  if (local(e) && !limitedTest) return true;
  if (e.OWNER_OPERATOR !== "enabled" || e.OWNER_DESK_SCOPE !== "manual")
    return false;
  if (limitedTest) return true;
  if (e.LAUNCH_MODE !== "public") return false;
  try {
    return ownerOnly(e);
  } catch {
    return false;
  }
}
export function portalAllowed(path: string, desk = false) {
  return (
    (desk &&
      (path === "crm/day" ||
        /^crm\/booking\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(
          path,
        ))) ||
    ["", "login", "mfa", "invite", "settings/security"].includes(path) ||
    /^crm(?:\/(?:leads|customers|properties|jobs|dashboard|catalog|notifications|dispatch|technicians)(?:\/[0-9a-f-]{36})?)?$/.test(
      path,
    )
  );
}
function signature(body: string, key: string) {
  return createHmac("sha256", key).update(body).digest("hex");
}
export function challenge(key: string, now = Date.now()) {
  const text = now + "." + randomUUID();
  return text + "." + signature(text, key);
}
export function validChallenge(value: string, key: string, now = Date.now()) {
  const parts = value.split(".");
  if (!/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(value)) return false;
  const age = now - Number(parts[0]);
  return (
    age >= 1500 &&
    age <= 3600000 &&
    timingSafeEqual(
      Buffer.from(parts[2]),
      Buffer.from(signature(parts[0] + "." + parts[1], key)),
    )
  );
}
export const heldServices = ["sanitize"];
// A deployment probe must not open intake to ordinary visitors.
export function intakeMode(e: Settings, proof: string | null) {
  if (local(e)) return "mock";
  if (e.INTAKE_ENABLED === "true")
    return e.LAUNCH_MODE === "verify" ? "synthetic" : "public";
  const match = /^probe-([0-9a-f]{64})$/.exec(e.INTAKE_ENABLED ?? "");
  if (
    match &&
    proof &&
    /^[0-9a-f]{64}$/.test(proof) &&
    timingSafeEqual(
      Buffer.from(match[1], "hex"),
      createHash("sha256").update(proof).digest(),
    )
  )
    return "synthetic";
  return "closed";
}
export function serviceFilter(e: Settings) {
  return e.APP_ENV === "production"
    ? { active: true, code: { notIn: heldServices } }
    : { active: true };
}
