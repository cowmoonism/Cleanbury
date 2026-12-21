import "server-only";
import type { Settings } from "../../prisma/settings.ts";
import { local } from "./launch.ts";

// This candidate cannot enable hosted finance. Unknown profiles fail closed.
export function financeEnabled(e: Settings = process.env) {
  return (
    local(e) &&
    e.TEST_OWNER_SCOPE !== "yes" &&
    e.CRM_RELEASE_PROFILE === "finance-test"
  );
}
