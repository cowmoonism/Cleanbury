export const zone = "America/New_York";
const fmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export const local = (d: Date) => fmt.format(d);
export const today = () => local(new Date()).slice(0, 10);
export function validDay(s: string) {
  const d = new Date(s + "T00:00Z");
  return (
    /^(19|20|21)\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(+d) &&
    d.toISOString().startsWith(s)
  );
}
export function add(day: string, n: number) {
  const d = new Date(day + "T00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (day: string) => new Date(day + "T00:00Z").getUTCDay();
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export function minute(s: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
    ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
    : NaN;
}
// Sample both sides of a local clock change and require exactly one round trip.
export function instant(day: string, time: string) {
  if (!validDay(day) || !Number.isFinite(minute(time))) return null;
  const wall = Date.parse(day + "T" + time + "Z");
  const offsets = new Set(
    [-1, 1].map((n) => {
      const sample = wall + n * 86400000;
      return (
        Date.parse(local(new Date(sample)).replace(" ", "T") + "Z") - sample
      );
    }),
  );
  const hits = [...offsets]
    .map((o) => new Date(wall - o))
    .filter((d) => local(d) === day + " " + time);
  return hits.length === 1 ? hits[0] : null;
}
export function period(day: string, mode: string) {
  const start =
    mode === "month"
      ? day.slice(0, 8) + "01"
      : mode === "week"
        ? add(day, -((weekday(day) + 6) % 7))
        : day;
  const end =
    mode === "month"
      ? add(add(start, 32).slice(0, 8) + "01", 0)
      : add(start, mode === "week" ? 7 : mode === "upcoming" ? 30 : 1);
  return { start, end };
}
export type Rule = {
  id: string;
  day: string;
  weekday: number;
  kind: string;
  start: number;
  end: number;
};
export function hours(rules: Rule[], day: string) {
  const weekly = rules
    .filter(
      (r) =>
        ["WEEKLY", "OFF"].includes(r.kind) &&
        r.weekday === weekday(day) &&
        r.day <= day,
    )
    .sort((a, b) => b.day.localeCompare(a.day))[0];
  const shift =
    rules.find((r) => r.kind === "EXTRA" && r.day === day) ?? weekly;
  const blocks = rules.filter((r) => r.kind === "BLOCK" && r.day === day);
  return { shift: shift?.kind === "OFF" ? undefined : shift, blocks };
}
export const nextStages: Record<string, string[]> = {
  SCHEDULED: ["CONFIRMED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS", "CANCELLED"],
  CONFIRMED: ["EN_ROUTE", "ARRIVED", "IN_PROGRESS", "NO_SHOW", "CANCELLED"],
  EN_ROUTE: ["ARRIVED", "IN_PROGRESS", "NO_SHOW", "CANCELLED"],
  ARRIVED: ["IN_PROGRESS", "NO_SHOW", "CANCELLED"],
  IN_PROGRESS: ["PAUSED"],
  PAUSED: ["IN_PROGRESS"],
  SUBMITTED: [],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};
export const openStages = Object.keys(nextStages).filter(
  (s) => s === "SUBMITTED" || nextStages[s].length,
);
export const fieldSteps = ["EN_ROUTE", "ARRIVED", "IN_PROGRESS", "PAUSED"];
