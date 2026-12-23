export const categories = [
  "Before",
  "After",
  "Equipment",
  "Damage",
  "Inspection",
  "Other",
];
export const answers = ["Done", "Not done", "Not applicable"];
export type Item = { label: string; required: boolean; photo: boolean };
export type Template = {
  code: string;
  name: string;
  version: number;
  items: Item[];
};
export type Answer = { result: string; comment: string; photo: string };
export type Suggestion = {
  service: string;
  issue: string;
  comment: string;
  photo: string;
};
export type Report = {
  // Absent on earlier revisions. A draft may leave the Eastern date blank.
  serviceDate?: string;
  results: Answer[];
  services: string[];
  notes: string;
  problems: string;
  incomplete: string;
  suggestions: Suggestion[];
};

// Match the flattened answers against the template saved with this report.
export function unfinishedCodes(templates: Template[], report: Report) {
  const unfinished = new Set<string>();
  let offset = 0;
  for (const template of templates) {
    for (const item of template.items) {
      const answer = report.results[offset++];
      if (item.required && answer?.result === "Not done")
        unfinished.add(template.code);
    }
  }
  return unfinished;
}
export type Picture = {
  id: string;
  category: string;
  at: string;
  ticket: string;
};
export type Log = {
  version: number;
  actor: string;
  action: string;
  stage: string;
  time: string;
  reason: string;
};
export type Revision = {
  version: number;
  report: Report;
  photos: Picture[];
  templates: Template[];
  time: string;
  decision: string;
  reason: string;
};
export type Stop = {
  id: string;
  version: number;
  stage: string;
  number: string;
  start: string;
  end: string;
  services: string[];
  address: string;
  crew: string[];
};
export type Sheet = Stop & {
  workTimes?: {
    arrivalRecordedAt: string | null;
    startRecordedAt: string | null;
  };
  quick?: boolean;
  ownSubmission: boolean;
  instructions: string;
  customer: string;
  phone: string;
  email: string;
  log: Log[];
  photos: Picture[];
  templates: Template[];
  report: Report;
  revisions: Revision[];
  expires: number;
};
export type Board = {
  visits: Stop[];
  notices: string[];
  truncated: boolean;
  total: number;
  page: number;
};
export function emptyReport(templates: Template[]): Report {
  return {
    results: templates.flatMap((t) =>
      t.items.map(() => ({ result: "", comment: "", photo: "" })),
    ),
    services: [],
    notes: "",
    problems: "",
    incomplete: "",
    suggestions: [],
  };
}
export const caption = (v: string) =>
  v === "SUBMITTED"
    ? "Submitted for review"
    : v
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/^./, (s) => s.toUpperCase());

export function outstandingTasks(templates: Template[], report: Report) {
  return templates
    .flatMap((t) => t.items)
    .filter((item, n) => {
      const answer = report.results[n];
      return (
        (item.required && !answer.result) ||
        (item.photo && !answer.photo) ||
        (answer.result && answer.result !== "Done" && !answer.comment.trim())
      );
    });
}
