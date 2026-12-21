export const categories = [
  "General",
  "Phone Call",
  "Customer Preference",
  "Property",
  "Access Instructions",
  "Dispatcher",
  "Technician",
  "Job",
  "Follow-up",
  "Important",
  "Financial",
  "Management Only",
];
export const privateCategories = ["Financial", "Management Only"];
export const noteRoles = [
  "OWNER",
  "ADMINISTRATOR",
  "MANAGER",
  "DISPATCHER",
  "TECHNICIAN",
];
export const visibilityLevels = [
  "Office Only",
  "Operational Team",
  "Owner Only",
];

export type Note = {
  key: string;
  at: string;
  author: string | null;
  role: string | null;
  category: string;
  source: string;
  property: string | null;
  job: string | null;
  lead: string | null;
  visit: string | null;
  location: string | null;
  reference: string | null;
  leadRef: string | null;
  start: string | null;
  body: string;
  visibility: string;
  pinned: boolean;
  archived: boolean;
  edited: boolean;
  own: boolean;
  version: number;
  noteId: string | null;
};
export type Feed = {
  total?: number;
  rows: Note[];
  more: boolean;
  owner: boolean;
  field: boolean;
  closed: boolean;
};
export type Changes = {
  changes: {
    author: string;
    role: string;
    at: string;
    body: string | null;
    version: number;
    action: string;
  }[];
};
export type Summary = {
  id: string;
  address: string;
  properties: number;
  jobs: number;
  open: number;
  last: string | null;
  next: string | null;
  service: string[];
  pinned: boolean;
  finance?: { status: string; balance: string; received: string };
};
