// Build a deterministic merge file. No credentials, account API or publish action.
import { writeFileSync, readFileSync } from "node:fs";
import { events } from "../src/analytics/contract.ts";
import { container, framePath, origin } from "../src/analytics/preferences.ts";
const target = "docs/cleanbury-gtm.json";
const measurement = "G-TPCECDJ61S";
const parameter = (key: string, value: string, type = "TEMPLATE") => ({
  type,
  key,
  value,
});
const variableName = (field: string) => "CB1 - " + field;
const ref = (field: string) => "{{" + variableName(field) + "}}";
const table = (key: string, rows: Record<string, string>) => ({
  type: "LIST",
  key,
  list: Object.entries(rows).map(([name, value]) => ({
    type: "MAP",
    map: [parameter("parameter", name), parameter("parameterValue", value)],
  })),
});
const equality = (left: string, right: string) => ({
  type: "EQUALS",
  parameter: [parameter("arg0", left), parameter("arg1", right)],
});
const core = ["page_location", "page_title", "page_referrer"];
const config = [
  ...core,
  "campaign_source",
  "campaign_medium",
  "campaign_name",
  "campaign_content",
  "campaign_term",
];
const mapping = (names: readonly string[]) =>
  Object.fromEntries(names.map((name) => [name, ref(name)]));
const keys = [...new Set([...config, ...Object.values(events).flat()])];
const names = [
  "config",
  ...(Object.keys(events) as (keyof typeof events)[]),
] as const;
const output = {
  exportFormatVersion: 2,
  containerVersion: {
    container: {
      name: "Cleanbury",
      publicId: container,
      usageContext: ["WEB"],
    },
    builtInVariable: [{ name: "Page URL", type: "PAGE_URL" }],
    variable: [
      {
        variableId: "1",
        name: variableName("stream"),
        type: "c",
        parameter: [parameter("value", measurement)],
      },
      ...keys.map((key, i) => ({
        variableId: String(i + 2),
        name: variableName(key),
        type: "v",
        parameter: [
          parameter("name", key),
          parameter("dataLayerVersion", "1", "INTEGER"),
          parameter("setDefaultValue", "false", "BOOLEAN"),
        ],
      })),
    ],
    trigger: names.map((name, i) => ({
      triggerId: String(100 + i),
      name: "CB1 - Only " + name,
      type: i ? "CUSTOM_EVENT" : "PAGEVIEW",
      ...(i ? { customEventFilter: [equality("{{_event}}", name)] } : {}),
      filter: [equality("{{Page URL}}", origin + framePath)],
    })),
    tag: names.map((name, i) => ({
      tagId: String(200 + i),
      name: "CB1 - GA4 " + name,
      type: name === "config" ? "googtag" : "gaawe",
      parameter:
        name === "config"
          ? [
              parameter("tagId", ref("stream")),
              table("configSettingsTable", {
                send_page_view: "false",
                allow_google_signals: "false",
                allow_ad_personalization_signals: "false",
                cookie_domain: "none",
                cookie_prefix: "cb",
                cookie_path: framePath,
                cookie_expires: "15552000",
                cookie_update: "false",
                ...mapping(config),
              }),
            ]
          : [
              parameter("measurementIdOverride", ref("stream")),
              parameter("eventName", name),
              parameter("sendEcommerceData", "false", "BOOLEAN"),
              parameter("enhancedUserId", "false", "BOOLEAN"),
              table("eventSettingsTable", mapping([...core, ...events[name]])),
            ],
      firingTriggerId: [String(100 + i)],
      tagFiringOption: i ? "ONCE_PER_EVENT" : "ONCE_PER_LOAD",
      consentSettings: {
        consentStatus: "NEEDED",
        consentType: {
          type: "LIST",
          list: [{ type: "TEMPLATE", value: "analytics_storage" }],
        },
      },
    })),
  },
};
const json = JSON.stringify(output, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8").replaceAll("\r\n", "\n") !== json)
    throw Error("GTM merge file differs from contract");
} else writeFileSync(target, json);
