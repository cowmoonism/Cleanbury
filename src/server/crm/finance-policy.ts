import "server-only";
import { company } from "../../crm/items.ts";
import { methods } from "../../crm/finance.ts";

// Review data only. No value in this file can authorize issuance, tax calculation or delivery.
type Decision =
  | { state: "Not configured" | "Disabled" }
  | { state: "Configured"; value: string }
  | { state: "Approved"; value: string; record: string };

const pending = { state: "Not configured" } as const;
const disabled = { state: "Disabled" } as const;
const sample = (value: string): Decision => ({ state: "Configured", value });

export const decisions: Record<string, Decision> = {
  "Legal company name": pending,
  "Business address": sample(company.address),
  "Business email": sample(company.email),
  "Business phone": sample(company.phone),
  "Invoice numbering": sample("INV-YYYY-NNNN"),
  "Receipt numbering": sample("RCT-YYYY-NNNN"),
  "Payment terms": pending,
  "Payment methods": sample(methods.join(", ")),
  "Sales tax rules": pending,
  "Tax-inclusive or exclusive": pending,
  "Taxable and exempt items": pending,
  Deposits: disabled,
  "Discount permissions": pending,
  "Refund permissions": pending,
  "Correction policy": pending,
  "Staff financial permissions": pending,
  "Technician financial access": disabled,
  "Customer notes policy": pending,
  "Document warranty wording": pending,
  "Email sender": pending,
  "Email provider": disabled,
};
export function reviewPolicy(policy = decisions) {
  return Object.keys(decisions).map((label) => {
    const entry = policy[label] ?? pending;
    if ("value" in entry && !entry.value.trim()) throw Error();
    if (entry.state === "Approved" && !entry.record.trim()) throw Error();
    return {
      label,
      state: entry.state,
      sample: entry.state === "Configured" ? entry.value : "",
    };
  });
}
