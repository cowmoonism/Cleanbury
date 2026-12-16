import { handle } from "../../../../server/staff/handler.ts";
import { earlyResponse } from "../../../../server/request-budget.ts";
export const runtime = "nodejs";
export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  const early = earlyResponse("staff", request);
  if (early) return early;
  return handle(request, (await context.params).action);
}
