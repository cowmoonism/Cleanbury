export const company = {
  name: "Cleanbury Professional Cleaning Services",
  address: "2389 Main St, Suite 100, Glastonbury, CT 06033",
  phone: "(860) 854-3909",
  email: "CleanburyCleaning@gmail.com",
  website: "cleanburycleaning.com",
  instructions: "Test document only. Please do not send payment.",
  thanks: "Thank you for choosing Cleanbury.",
};

export const itemTypes = [
  "Service",
  "Product",
  "Material",
  "Other approved charge",
];
export const itemKinds = [
  "FIXED",
  "STARTING",
  "PLUS_PARTS",
  "QUOTE",
  "CONDITION_QUOTE",
  "PARTS_LABOR",
];
export type InvoiceItem = {
  id: string;
  name: string;
  type: string;
  category: string;
  description: string;
  cents: number | null;
  kind: string;
  tax: string;
  serviceCode: string | null;
  version: number;
  priceRevision?: string;
  unit: string;
  sku: string;
  cost: number | null;
  archived: boolean;
};
export type ItemChange = InvoiceItem & { actor: string; at: string };
export const descriptions: Record<string, string> = {
  duct: "Cleaning of accessible air ducts within the agreed system scope.",
  dryer: "Standard dryer exhaust vent cleaning for the agreed vent run.",
  chimney: "Chimney cleaning for the agreed flue and accessible areas.",
  "fresh-home":
    "Air duct cleaning and dryer vent cleaning under the Fresh Home Bundle.",
  deodorize: "Odor control only for the agreed duct area.",
  deep: "Additional dryer vent cleaning based on the observed buildup and agreed scope.",
  "bird-guard":
    "Installation of a dryer vent bird guard. Parts are priced separately.",
  camera: "Camera inspection of the agreed chimney flue.",
  cap: "Replacement of the chimney cap. Parts are priced separately.",
  filter: "HVAC filter replacement using the agreed filter and labor.",
  waterproof: "Chimney waterproofing for the agreed exterior area.",
  blower: "Cleaning of the agreed HVAC blower motor assembly.",
  "chimney-repair": "Chimney repair within the approved repair scope.",
  coil: "Evaporator coil cleaning for the specified HVAC unit.",
  "commercial-duct": "Air duct cleaning for the quoted commercial system.",
  "dryer-install": "Dryer vent installation along the approved route.",
  "dryer-repair": "Repair of the specified dryer vent section.",
  "duct-repair": "Air duct repair at the agreed location.",
  fireplace: "Cleaning of the accessible fireplace areas in the agreed scope.",
  hvac: "HVAC cleaning limited to the components listed in the agreed scope.",
  inspection: "Inspection of the specified chimney within the agreed scope.",
  "residential-duct": "Air duct cleaning for the agreed residential system.",
  uv: "Installation of the specified UV light unit.",
};
