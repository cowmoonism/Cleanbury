export const areas = [
  "dashboard",
  "leads",
  "customers",
  "properties",
  "jobs",
  "catalog",
  "notifications",
] as const;
export type Area = (typeof areas)[number];
export type Entity = Exclude<Area, "dashboard" | "catalog" | "notifications">;
export function isArea(name: string): name is Area {
  return areas.some((a) => a === name);
}
export function allowed(role: string, area: Area) {
  if (area === "notifications")
    return ["OWNER", "ADMINISTRATOR"].includes(role);
  if (["OWNER", "ADMINISTRATOR", "MANAGER"].includes(role)) return true;
  return role === "DISPATCHER" && area !== "jobs";
}
export const transitions: Record<string, string[]> = {
  NEW: ["CONTACTED", "LOST"],
  CONTACTED: ["QUALIFIED", "LOST"],
  QUALIFIED: ["LOST"],
  CONVERTED: [],
  LOST: [],
  OPEN: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};
export function priceText(kind: string, cents: number | null) {
  const amount =
    cents === null
      ? ""
      : "$" +
        (BigInt(cents) / 100n).toLocaleString("en-US") +
        "." +
        (BigInt(cents) % 100n).toString().padStart(2, "0");
  switch (kind) {
    case "FIXED":
      return amount + " package";
    case "STARTING":
      return "From " + amount;
    case "PLUS_PARTS":
      return "From " + amount + " + parts";
    case "PARTS_LABOR":
      return "Filter + labor";
    case "CONDITION_QUOTE":
      return "Condition-based quote";
    default:
      return "Custom quote";
  }
}
export const labels = {
  dashboard: "Dashboard",
  leads: "Leads",
  customers: "Customers",
  properties: "Properties",
  jobs: "Jobs",
  catalog: "Service catalog",
  notifications: "Notifications",
};
export const pageSize = 10;
export function readable(code: string) {
  const value = code.replaceAll("_", " ").toLowerCase();
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// Legacy event messages can contain machine references. Keep the original audit text on the server.
export function displayText(value: string) {
  return value
    .replace(
      /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi,
      "linked record",
    )
    .replace(/\bJB-[0-9a-f]{16}\b/gi, "job")
    .replace(/\bCB-[0-9a-f]{16}\b/gi, "inquiry")
    .replace(/\bAUTO[-_][\w-]+\b/gi, "automatic entry");
}
export type Data = Record<string, string>;
export type Choice = { id: string; label: string; owner?: string };
export type View = {
  summaries?: import("./notes.ts").Summary[];
  visits?: {
    own?: boolean;
    serviceDate?: string;
    id: string;
    start: string;
    stage: string;
    address: string;
    jobId?: string;
  }[];
  title: string;
  subtitle?: string;
  columns?: string[];
  rows?: { id: string; cells: string[]; status?: string }[];
  total?: number;
  schedule?: [string, number][];
  metrics?: { label: string; count: number; area: Area; filter?: string }[];
  fields?: Data;
  facts?: [string, string][];
  related?: {
    area: Area;
    id: string;
    label: string;
    stage?: string;
    propertyId?: string;
    service?: string;
    archived?: boolean;
  }[];
  history?: {
    actor: string;
    action: string;
    time: string;
    note?: string;
    area: Area;
    id: string;
  }[];
  prices?: { name: string; price: string; version: string }[];
  services?: Choice[];
  people?: Choice[];
  places?: Choice[];
  team?: Choice[];
};
