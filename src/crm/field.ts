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
  results: Answer[];
  services: string[];
  notes: string;
  problems: string;
  incomplete: string;
  suggestions: Suggestion[];
};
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
export type Board = { visits: Stop[]; notices: string[]; truncated: boolean };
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
