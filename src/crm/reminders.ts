import { instant } from "./time.ts";

export const reasons = [
  "Customer requested a callback",
  "Call tomorrow",
  "Confirm appointment",
  "Confirm access",
  "Follow up on estimate",
  "Follow up after service",
  "Other follow-up",
];
export const choices = {
  Keep: "Keep reminder",
  Complete: "Mark as completed",
  Reschedule: "Reschedule",
  Cancel: "Cancel reminder",
};
export const buckets = ["Overdue", "Due Today", "Upcoming", "Completed"];

export function futureReminder(day: string, time: string, now = Date.now()) {
  const value = instant(day, time);
  return value && +value > now ? value : null;
}

export function reminderChange(
  mode: string,
  due: Date,
  day: string,
  time: string,
  now = Date.now(),
) {
  switch (mode) {
    case "Keep":
      return {};
    case "Complete":
      return { state: "Completed" };
    case "Cancel":
      return { state: "Cancelled" };
    case "Snooze":
      return {
        state: "Snoozed",
        due: new Date(Math.max(+due, now) + 15 * 60000),
      };
    case "Reschedule": {
      const next = futureReminder(day, time, now);
      return next ? { state: "Open", due: next } : null;
    }
    default:
      return null;
  }
}
export type Decision = {
  id: string;
  version: number;
  mode: string;
  day?: string;
  time?: string;
};
// Older callers omit the decision set. They can only keep outstanding work.
export function reviewDecisions(
  input: string | undefined,
  active: { id: string; version: number }[],
): Decision[] | null {
  if (input === undefined)
    return active.map(({ id, version }) => ({ id, version, mode: "Keep" }));
  let list: unknown;
  try {
    list = JSON.parse(input);
  } catch {
    return null;
  }
  if (!Array.isArray(list) || list.length !== active.length) return null;
  const expected = new Map(active.map((c) => [c.id, c.version]));
  for (const c of list) {
    if (
      !c ||
      typeof c.id !== "string" ||
      !expected.has(c.id) ||
      expected.get(c.id) !== c.version ||
      typeof c.mode !== "string" ||
      !Object.hasOwn(choices, c.mode) ||
      !Object.keys(c).every((k) =>
        ["id", "version", "mode", "day", "time"].includes(k),
      ) ||
      (c.mode === "Reschedule" &&
        (typeof c.day !== "string" || typeof c.time !== "string"))
    )
      return null;
    expected.delete(c.id);
  }
  return list;
}
