import { local } from "./launch.ts";

// One Web process. Fixed buckets avoid trusting client-supplied IP headers or
// allocating per-user state. Durable identity and intake limits still apply.
const policies = {
  services: { burst: 24, perSecond: 4, bytes: 0 },
  intake: { burst: 12, perSecond: 2, bytes: 16384 },
  staff: { burst: 12, perSecond: 1, bytes: 4096 },
  crm: { burst: 24, perSecond: 4, bytes: 131072 },
};
type Route = keyof typeof policies;

export function requestBudget(now = () => performance.now()) {
  const buckets = new Map<Route, { tokens: number; last: number }>();
  return (route: Route, headers: Headers) => {
    const { burst, perSecond, bytes } = policies[route];
    const time = now();
    const bucket = buckets.get(route) ?? { tokens: burst, last: time };
    const elapsed = Math.max(0, time - bucket.last);
    bucket.tokens = Math.min(
      burst,
      bucket.tokens + (elapsed * perSecond) / 1000,
    );
    bucket.last = Math.max(time, bucket.last);
    buckets.set(route, bucket);
    if (bucket.tokens < 1)
      return Response.json(
        {},
        {
          status: 429,
          headers: { "Retry-After": "1", "Cache-Control": "no-store" },
        },
      );
    bucket.tokens--;
    const length = headers.get("content-length");
    if (length !== null && (!/^\d+$/.test(length) || Number(length) > bytes))
      return Response.json(
        {},
        {
          status: 413,
          headers: { "Cache-Control": "no-store" },
        },
      );
  };
}
const check = requestBudget();
export function earlyResponse(route: Route, req: Request) {
  if (!local(process.env)) return check(route, req.headers);
}
