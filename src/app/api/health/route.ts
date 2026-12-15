import { database, ready } from "../../../server/database.ts";
import { launch } from "../../../server/launch.ts";
export const dynamic = "force-dynamic";
export async function GET(): Promise<Response> {
  if (process.env.APP_ENV === "production") {
    try {
      launch(process.env);
      if (!(await ready(database()))) throw Error();
    } catch {
      return Response.json(
        { status: "unavailable" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  }
  return Response.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
