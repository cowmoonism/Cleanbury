import type { Data } from "./shared.ts";
export class InvalidInput extends Error {}
export async function api<T>(
  action: string,
  b: Data = {},
  area = "operations",
): Promise<T> {
  let res, r;
  try {
    res = await fetch("/api/crm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ area, action, ...b }),
    });
    r = await res.json();
  } catch {
    throw Error(
      "Connection lost. Your entries are here. Retry to check the original request.",
    );
  }
  if (
    (res.status === 400 ||
      (action === "book" && res.status === 409 && r.conflict === "slot")) &&
    r.error
  )
    throw new InvalidInput(r.error);
  if (!res.ok) throw Error(r.error || "Refresh and check access.");
  return r;
}
