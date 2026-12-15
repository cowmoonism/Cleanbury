export type Settings = Record<string, string | undefined>;
export function databaseUrl(
  env: Settings,
  user:
    | "cb_runtime"
    | "cb_migrate"
    | "cb_auth"
    | "cb_crm"
    | "cb_cms"
    | "cb_worker" = "cb_runtime",
) {
  try {
    const stage = env.APP_ENV;
    const url = new URL(
      (user === "cb_worker"
        ? env.WORKER_DATABASE_URL
        : user === "cb_cms"
          ? env.CMS_DATABASE_URL
          : user === "cb_crm"
            ? env.CRM_DATABASE_URL
            : user === "cb_auth"
              ? env.AUTH_DATABASE_URL
              : user === "cb_runtime"
                ? env.DATABASE_URL
                : env.MIGRATION_DATABASE_URL) ?? "",
    );
    if (
      !stage ||
      !["test", "development", "staging", "production"].includes(stage) ||
      !["postgresql:", "postgres:"].includes(url.protocol) ||
      url.username !== user ||
      url.hash ||
      Object.keys(env).some(
        (k) =>
          /^NEXT_PUBLIC_.*(DATABASE|PASSWORD|SECRET|TOKEN|PRIVATE_KEY)/i.test(
            k,
          ) && env[k],
      )
    )
      throw Error();
    if (stage === "test" || stage === "development") {
      const allowed =
        stage === "test"
          ? ["/cleanbury_domain_test", "/cleanbury_restore_test"]
          : ["/cleanbury_dev"];
      if (
        url.hostname !== "127.0.0.1" ||
        url.port !== "55432" ||
        url.search ||
        !allowed.includes(url.pathname) ||
        (stage === "development" && !url.password)
      )
        throw Error();
    } else if (
      url.pathname !== "/cleanbury_" + stage ||
      !url.password ||
      !url.hostname ||
      url.search !== "?sslmode=verify-full"
    )
      throw Error();
    return url.href;
  } catch {
    throw new Error("Invalid server database configuration");
  }
}
