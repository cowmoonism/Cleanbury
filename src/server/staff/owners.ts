import type { Settings } from "../../../prisma/settings.ts";

// The original deployment address is required. A bad optional address
// must never lock out the existing account or enable a broader directory.
export function ownerAddresses(e: Settings) {
  const valid = (value?: string): value is string =>
    !!value &&
    value.length <= 254 &&
    /^[a-z0-9._+-]{1,64}@[a-z0-9.-]+\.[a-z]{2,24}$/.test(value) &&
    (e.APP_ENV === "test"
      ? value.endsWith("@example.invalid")
      : !value.endsWith(".invalid"));
  const first = e.OWNER_EMAIL;
  const second = e.CO_OWNER_EMAIL;
  if (!valid(first)) return [];
  return valid(second) && first !== second ? [first, second] : [first];
}

export function ownerScope(e: Settings) {
  return (
    e.APP_ENV === "production" ||
    (e.APP_ENV === "test" && e.TEST_OWNER_SCOPE === "yes" && !!e.OWNER_EMAIL)
  );
}
