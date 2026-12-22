import "server-only";
import type { Settings } from "../../prisma/settings.ts";

import { deskEnabled, local } from "./launch.ts";

// Owner identity, verified session and route allowlists remain independent gates.
export function restrictedCRM(e: Settings = process.env) {
  return !local(e) || (e.APP_ENV === "test" && e.TEST_OWNER_SCOPE === "yes");
}
export function operationsProfile(e: Settings = process.env) {
  return (
    (e.CRM_RELEASE_PROFILE === "operations" ||
      e.CRM_RELEASE_PROFILE === "recovery") &&
    (e.APP_ENV === "test" || e.APP_ENV === "production") &&
    e.OWNER_OPERATOR === "enabled" &&
    e.OWNER_DESK_SCOPE === "manual" &&
    deskEnabled(e)
  );
}
// Only operational features use this capability. It never authorizes staff,
// images, CMS, billing or any other controller.
export function expandedDesk(e: Settings = process.env) {
  return (
    operationsProfile(e) ||
    (!restrictedCRM(e) &&
      (e.CRM_RELEASE_PROFILE === undefined || financeEnabled(e)))
  );
}
export function recoveryOnly(e: Settings = process.env) {
  const p = e.CRM_RELEASE_PROFILE;
  return !(
    p === undefined ||
    p === "restricted" ||
    financeEnabled(e) ||
    (p === "operations" && operationsProfile(e))
  );
}
export function recoveryRead(area: string, action: string) {
  if (area === "timeline") return ["read", "pins", "history"].includes(action);
  if (area === "operations")
    return [
      "overview",
      "detail",
      "customers",
      "clients",
      "job",
      "reminders",
      "reminderTargets",
    ].includes(action);
  if (area === "dispatch")
    return ["read", "suggest", "jobLookup"].includes(action);
  return (
    action === "read" &&
    [
      "dashboard",
      "customers",
      "properties",
      "leads",
      "jobs",
      "catalog",
      "notifications",
    ].includes(area)
  );
}

// This candidate cannot enable hosted finance. Unknown profiles fail closed.
export function financeEnabled(e: Settings = process.env) {
  return (
    e.APP_ENV === "test" &&
    e.TEST_OWNER_SCOPE !== "yes" &&
    e.CRM_RELEASE_PROFILE === "finance-test"
  );
}
