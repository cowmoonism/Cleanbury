import "server-only";
import type { Settings } from "../../prisma/settings.ts";

// This candidate cannot enable hosted finance. Unknown profiles fail closed.
export function financeEnabled(e: Settings = process.env) {
  return (
    e.APP_ENV === "test" &&
    e.TEST_OWNER_SCOPE !== "yes" &&
    e.CRM_RELEASE_PROFILE === "finance-test"
  );
}
