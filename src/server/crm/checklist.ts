import type { Item, Report, Template } from "../../crm/field.ts";
import { answers, unfinishedCodes } from "../../crm/field.ts";
import { today, validDay } from "../../crm/time.ts";
import { check } from "./mutations.ts";
import { noteText } from "./note-text.ts";
import type { Tx } from "../staff/runtime.ts";

const initial: Record<string, [string, string, string]> = {
  duct: [
    "Air Duct Cleaning",
    "Record the areas covered",
    "Note inaccessible openings",
  ],
  dryer: [
    "Dryer Vent Cleaning",
    "Record the vent route serviced",
    "Note any access limits",
  ],
  chimney: [
    "Chimney Cleaning",
    "Identify the chimney serviced",
    "Record visible conditions",
  ],
  "hvac-cleaning": [
    "HVAC Cleaning",
    "Identify the equipment in scope",
    "Note excluded components",
  ],
  camera: [
    "Chimney Inspection",
    "Record inspected areas",
    "Document visible observations",
  ],
  sanitize: [
    "Air Duct Sanitizing",
    "Confirm the authorized scope",
    "Record treatment details or omissions",
  ],
  deodorize: [
    "Air Duct Deodorizing",
    "Record areas treated",
    "Record any omissions",
  ],
  "fresh-home": [
    "Fresh Home Bundle",
    "Document the duct service",
    "Document the dryer vent service",
  ],
};
// The agreed name includes the quantity. A correction can reuse its checks
// only when every service and its quantity still match in the same order.
export function sameChecklist(
  list: Template[],
  scope: { serviceCode: string; name: string }[],
) {
  return (
    list.length === scope.length &&
    list.every(
      (t, i) => t.code === scope[i].serviceCode && t.name === scope[i].name,
    )
  );
}
export async function templates(
  tx: Tx,
  lines?: { serviceCode: string; name: string }[],
): Promise<Template[]> {
  const codes =
    lines ??
    Object.entries(initial).map(([serviceCode, [name]]) => ({
      serviceCode,
      name,
    }));
  const latest = await tx.fieldTemplate.findMany({
    where: { code: { in: codes.map((c) => c.serviceCode) } },
    orderBy: { version: "desc" },
    distinct: ["code"],
  });
  return codes.map(({ serviceCode: code, name }) => {
    const entry = latest.find((e) => e.code === code);
    const [, first, second] = initial[code] ?? [
      name,
      "Record completed scope",
      "Note exceptions",
    ];
    return {
      code,
      name,
      version: entry?.version ?? 1,
      items: entry
        ? (entry.items as Item[])
        : [
            { label: first, required: true, photo: false },
            { label: second, required: false, photo: false },
          ],
    };
  });
}
function exact(v: unknown, keys: string) {
  check(
    v &&
      typeof v === "object" &&
      Object.getPrototypeOf(v) === Object.prototype &&
      Object.keys(v).sort().join(" ") === keys.split(" ").sort().join(" "),
  );
}
function text(s: string, max = 500) {
  check(
    typeof s === "string" &&
      s.length <= max &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s),
  );
}
export function validateItems(items: Item[]) {
  check(Array.isArray(items) && items.length > 0 && items.length <= 16);
  for (const i of items) {
    exact(i, "label required photo");
    text(i.label, 120);
    check(
      i.label.trim() &&
        typeof i.required === "boolean" &&
        typeof i.photo === "boolean",
    );
  }
}
export function validateReport(
  r: Report,
  templates: Template[],
  pictures: string[],
  final: boolean,
  previous: string[] = [],
) {
  exact(
    r,
    "results services notes problems incomplete suggestions" +
      (r?.serviceDate !== undefined ? " serviceDate" : ""),
  );
  check(
    (!final && (r.serviceDate === undefined || r.serviceDate === "")) ||
      (typeof r.serviceDate === "string" &&
        validDay(r.serviceDate) &&
        r.serviceDate <= today()),
    "Enter the actual service date in Eastern time. Future dates are unavailable.",
  );
  for (const v of [r.notes, r.problems, r.incomplete]) {
    text(v, 1000);
    if (v.trim()) noteText(v);
  }
  const list = templates.flatMap((t) => t.items);
  check(
    Array.isArray(r.results) && r.results.length === list.length,
    "Reload the current checklist.",
  );
  check(
    Array.isArray(r.services) &&
      new Set(r.services).size === r.services.length &&
      r.services.every((c) => templates.some((t) => t.code === c)),
  );
  if (
    final &&
    templates.some(
      (t) => !previous.includes(t.code) && !r.services.includes(t.code),
    )
  )
    check(r.incomplete.trim(), "Explain any unfinished services.");
  const owned = (value: string) =>
    check(
      value === "" || pictures.includes(value),
      "Choose a photo from this visit.",
    );
  for (const [n, a] of r.results.entries()) {
    exact(a, "result comment photo");
    text(a.comment);
    if (a.comment.trim()) noteText(a.comment);
    owned(a.photo);
    check(a.result === "" || answers.includes(a.result));
    if (!final) continue;
    if (list[n].required)
      check(a.result, "Answer each required checklist item.");
    if (a.result && a.result !== "Done")
      check(a.comment.trim(), "Explain any skipped or incomplete item.");
    if (a.result === "Not done")
      check(r.incomplete.trim(), "Record the reason for unfinished work.");
    if (list[n].photo) check(a.photo, "Attach the requested photo.");
  }
  if (final) {
    const unfinished = unfinishedCodes(templates, r);
    check(
      !r.services.some((code) => unfinished.has(code)),
      "Uncheck services with required items marked Not done. Record what remains and arrange a return.",
    );
  }
  check(Array.isArray(r.suggestions) && r.suggestions.length <= 8);
  for (const s of r.suggestions) {
    exact(s, "service issue comment photo");
    text(s.service, 120);
    text(s.issue);
    text(s.comment);
    if (s.comment.trim()) noteText(s.comment);
    if (s.issue.trim()) noteText(s.issue);
    owned(s.photo);
    if (final)
      check(
        s.service.trim() && s.issue.trim() && s.comment.trim(),
        "Complete each recommendation.",
      );
  }
}
