import type { Settings } from "../../prisma/settings.ts";

const domain = "cleanburycleaning.com";
export const production = {
  website: "https://" + domain,
  www: "https://www." + domain,
  crm: "https://crm." + domain,
} as const;
export const staticPreview = "https://cleanbury-preview.onrender.com";
export const demoOrigin = "http://127.0.0.1:17849";

function loopback(value: string | undefined) {
  if (
    !value ||
    !/^https?:\/\/127\.0\.0\.1:[1-9]\d{3,4}$/.test(value) ||
    new URL(value).origin !== value
  )
    throw Error("Invalid loopback origin");
  return value;
}

// Deployment policy is separate from permission to start the staff application.
export function origins(env: Settings) {
  const {
    APP_ENV: stage,
    AUTH_BASE_URL: auth,
    CRM_BASE_URL: crm,
    WEBSITE_BASE_URL: web,
  } = env;
  if (
    stage === "production" &&
    auth === production.crm &&
    crm === auth &&
    web === production.website
  )
    return production;
  if (stage === "test" || stage === "development") {
    const local = loopback(auth);
    if ((crm && crm !== local) || (web && web !== local))
      throw Error("Mismatched local origins");
    return { website: local, crm: local };
  }
  throw Error("Unapproved application origin");
}
export function localOrigins(env: Settings) {
  if (env.APP_ENV !== "test" && env.APP_ENV !== "development")
    throw Error("Local access only");
  return origins(env);
}
export function websiteMetadata(
  website: string,
  title: string,
  description: string,
  mainEntity?: Record<string, unknown>,
) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    mainEntity,
    ...(website.startsWith("https://")
      ? {
          isPartOf: {
            "@type": "WebSite",
            url: new URL(website).origin + "/",
            name: "Cleanbury",
          },
          ...(new URL(website).pathname !== "/"
            ? {
                breadcrumb: {
                  "@type": "BreadcrumbList",
                  itemListElement: [
                    {
                      "@type": "ListItem",
                      position: 1,
                      name: "Home",
                      item: new URL(website).origin + "/",
                    },
                    {
                      "@type": "ListItem",
                      position: 2,
                      name: title,
                      item: website,
                    },
                  ],
                },
              }
            : {}),
        }
      : {}),
    description,
    url: website,
  })
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
}
