"use client";
import { useState, useEffect, type Dispatch, type SetStateAction } from "react";
import type { Matches, RepeatScope } from "../server/crm/operations.ts";
import { api } from "./order-api.ts";
import { type Data, priceText } from "./shared.ts";
import {
  type Offer,
  preliminary,
  parseRates,
  postal,
  dollars,
  mask,
  selectData,
  specs,
} from "./operations.ts";
import { Pricing, ApprovalMethod, resetRates } from "./order.tsx";
import { discounts } from "./finance.ts";
import { Pins } from "./timeline.tsx";

type Person = Matches[number];
const location = "street unit city state zip " + specs;
function address(site?: Person["properties"][number]) {
  return {
    ...selectData((site || {}) as Data, location),
    access: "",
    propertyId: site?.id || "",
    siteVersion: site?.version || "",
    confirmed: "",
    checked: "",
    review: "",
    custom: "",
    rates: "",
    policy: "",
    odor: "",
    approvalMethod: "",
    overrides: "",
    explanation: "",
    materials: "",
    materialNote: "",
  };
}
function contact(c?: Person, site = "") {
  return {
    customerId: c?.id || "",
    addSite: "",
    customerVersion: c?.updatedAt || "",
    firstName: c?.firstName || "",
    lastName: c?.lastName || "",
    phone: c?.phone || "",
    email: c?.email || "",
    reviewed: "",
    preference: "",
    notes: "",
    ...address(
      c?.properties.find((p) => p.id === site) ||
        (c?.properties.length === 1 && !site ? c.properties[0] : undefined),
    ),
  };
}
export function DirectFields({
  b,
  set,
  customer,
  property,
  repeat,
  onRepeat,
  previous,
}: {
  b: Data;
  set: Dispatch<SetStateAction<Data>>;
  customer: string;
  property: string;
  repeat: string;
  onRepeat: (previous: RepeatScope) => void;
  previous?: RepeatScope;
}) {
  const [q, query] = useState(""),
    [person, choose] = useState<Person>(),
    [matches, list] = useState<Matches>([]),
    [offers, catalog] = useState<Offer[]>([]),
    [error, fail] = useState("");
  const [initial] = useState(b.customerId ?? customer);
  const [source] = useState(b.customerId === undefined ? repeat : "");
  const [loading, pending] = useState(true);
  useEffect(() => {
    let live = true;
    void api<{ matches: Matches; offers: Offer[]; repeat?: RepeatScope }>(
      "clients",
      {
        customerId: source ? "" : initial,
        repeat: source,
      },
    )
      .then((r) => {
        if (!live) return;
        catalog(r.offers);
        const c = r.matches[0];
        if ((initial || source) && !c) {
          fail("Customer is unavailable. Review the profile before booking.");
          return;
        }
        if (c) {
          const site = r.repeat?.propertyId || property;
          choose(c);
          if (r.repeat) onRepeat(r.repeat);
          set((old) =>
            old.customerId
              ? old
              : {
                  ...old,
                  ...contact(c, site),
                  ...(r.repeat
                    ? {
                        codes: r.repeat.codes,
                        quantities: r.repeat.quantities,
                        kind: r.repeat.kind,
                      }
                    : {}),
                },
          );
          if (site && !c.properties.some((p) => p.id === site))
            fail(
              "Property unavailable. Check the selected customer and service address.",
            );
        }
      })
      .catch((e) => {
        if (live) fail(e.message);
      })
      .finally(() => {
        if (live) pending(false);
      });
    return () => {
      live = false;
    };
  }, [initial, property, set, source, onRepeat]);
  useEffect(() => {
    if (!q.trim()) return;
    let live = true;
    const timer = setTimeout(
      () =>
        void api<{ matches: Matches }>("customers", { q })
          .then((r) => {
            if (live) list(r.matches);
          })
          .catch((e) => {
            if (live) fail(e.message);
          }),
      240,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);
  const codes = (b.codes || "").split(",").filter(Boolean);
  async function refreshPrices() {
    try {
      const latest = await api<{ offers: Offer[] }>("clients", {});
      catalog(latest.offers);
      set((old) => ({ ...old, review: "", approvalMethod: "" }));
      fail("");
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const price = preliminary(offers, b);
  const quote = JSON.stringify(price.lines.map((l) => l.revision));
  const total = String(price.total);
  useEffect(() => {
    set((old) =>
      old.total === total && old.quote === quote
        ? old
        : { ...old, total, quote, review: "" },
    );
  }, [total, quote, set]);
  function change(k: string, v: string) {
    set((old) => ({
      ...old,
      ...resetRates(k, v, old, offers),
      review: "",
      ...(["street", "unit", "city", "state", "zip"].includes(k)
        ? { confirmed: "", checked: "" }
        : {}),
      ...(["email", "phone"].includes(k) ? { reviewed: "" } : {}),
      [k]: v,
    }));
  }
  function select(c?: Person) {
    if (
      (b.access ||
        b.notes ||
        b.preference ||
        b.custom ||
        b.rates ||
        b.materials ||
        b.explanation ||
        (!person &&
          (b.firstName || b.lastName || b.phone || b.email || b.street))) &&
      !confirm(
        "Changing the customer clears the address, contact details, individual pricing and notes from this booking. Continue?",
      )
    )
      return;
    query("");
    list([]);
    fail("");
    choose(c);
    set((old) => ({ ...old, ...contact(c) }));
  }
  function input(
    k: string,
    title: string,
    type = "text",
    required = false,
    maxLength = 100,
  ) {
    return (
      <label>
        {title}
        <input
          name={k}
          type={type}
          value={b[k] || ""}
          maxLength={maxLength}
          required={required}
          onChange={(e) => change(k, e.target.value)}
          onBlur={() => {
            if (k === "phone" && b.phone) change(k, mask(b.phone));
          }}
        />
      </label>
    );
  }
  function options(
    k: string,
    title: string,
    values: string[],
    required = false,
  ) {
    return (
      <label>
        {title}
        <select
          name={k}
          value={b[k] || ""}
          required={required}
          onChange={(e) => change(k, e.target.value)}
        >
          <option value="">Choose…</option>
          {values.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  function tick(k: string, title: string, required = true) {
    return (
      <label className="crew">
        <input
          type="checkbox"
          required={required}
          name={k}
          checked={b[k] === "yes"}
          onChange={(e) => change(k, e.target.checked ? "yes" : "")}
        />
        {title}
      </label>
    );
  }
  const warning = b.zip && b.state ? postal(b.zip, b.state) : "";
  const quantities = parseRates(b.quantities);
  const has = (text: string) =>
    codes.some((c) => c.includes(text) || c === "fresh-home");
  if (loading)
    return <p role="status">Checking customer and current prices…</p>;
  if (!offers.length)
    return (
      <p role="alert">
        {error || "No active services. Close this form and try again."}
      </p>
    );
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <fieldset>
        <legend>Customer</legend>
        {person ? (
          <div className="candidate">
            <strong>
              {person.firstName} {person.lastName}
            </strong>
            <span>
              {person.phone} {person.email}
            </span>
            <button className="plain" type="button" onClick={() => select()}>
              Change customer
            </button>
          </div>
        ) : (
          <>
            <label>
              Search existing customer
              <input
                type="search"
                maxLength={120}
                placeholder="Name, phone or email"
                value={q}
                onChange={(e) => {
                  query(e.target.value);
                  list([]);
                }}
              />
            </label>
            {matches.map((c) => (
              <button
                type="button"
                key={c.id}
                className="plain"
                onClick={() => select(c)}
              >
                {c.firstName} {c.lastName} · {c.phone || c.email}
              </button>
            ))}
            <strong>Or create a new customer</strong>
            <div className="pair">
              {input("firstName", "First name", "text", true)}
              {input("lastName", "Last name")}
            </div>
            <div className="pair">
              {input("phone", "Phone", "tel", !b.email)}
              {input("email", "Email", "email", !b.phone, 254)}
            </div>
            <details>
              <summary>Possible duplicate?</summary>
              {tick(
                "reviewed",
                "I reviewed matching contacts and confirmed this is a different customer.",
                false,
              )}
            </details>
          </>
        )}
      </fieldset>
      <fieldset>
        <legend>Service address</legend>
        {!!person?.properties.length && (
          <label>
            Property
            <select
              name="propertyId"
              required
              value={
                b.propertyId ||
                (person.properties.length > 1 && b.addSite !== "yes"
                  ? ""
                  : "new")
              }
              onChange={(e) => {
                const site = person.properties.find(
                  (p) => p.id === e.target.value,
                );
                if (
                  (b.access ||
                    b.custom ||
                    b.rates ||
                    b.materials ||
                    b.explanation ||
                    (!b.propertyId && b.street)) &&
                  !confirm(
                    "Changing the address clears this booking’s access instructions and individual pricing. Continue?",
                  )
                )
                  return;
                set((old) => ({
                  ...old,
                  ...address(site),
                  addSite: site ? "" : "yes",
                }));
              }}
            >
              {person.properties.length > 1 && (
                <option disabled value="">
                  Choose a service address
                </option>
              )}
              <option value="new">+ Add new property</option>
              {person.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {b.propertyId && (
          <strong className="selected-address">
            {[b.street, b.unit, b.city, b.state, b.zip]
              .filter(Boolean)
              .join(", ")}
          </strong>
        )}
        {!b.propertyId &&
          (b.addSite === "yes" || (person?.properties.length || 0) <= 1) && (
            <>
              <div className="pair">
                {input("street", "Street", "text", true, 160)}
                {input("unit", "Unit", "text", false, 50)}
              </div>
              <div className="pair">
                {input("city", "City", "text", true, 80)}
                <div className="pair">
                  {options("state", "State", ["CT", "MA", "RI"], true)}
                  {input("zip", "ZIP", "text", true, 10)}
                </div>
              </div>
            </>
          )}
        {warning &&
          (warning.startsWith("Verify") ? (
            tick("checked", warning)
          ) : (
            <p role="status">{warning}</p>
          ))}
        {tick(
          "confirmed",
          "I confirmed the service address and unit with the customer.",
        )}
        {b.customerId && (
          <Pins customer={b.customerId} property={b.propertyId || ""} />
        )}
      </fieldset>
      <fieldset>
        <legend>Services &amp; pricing</legend>
        <button type="button" className="plain" onClick={refreshPrices}>
          Refresh prices
        </button>
        {price.lines.map((l) => (
          <div key={l.code} className="candidate">
            <strong>
              {l.name} · {l.agreed ? dollars(l.agreed) : "Individual quote"}
            </strong>
            <div className="buttons">
              {l.code !== "fresh-home" && (
                <label>
                  Quantity
                  <input
                    type="number"
                    aria-label={"Quantity · " + l.name}
                    min="1"
                    max="999"
                    required
                    value={quantities[l.code] ?? "1"}
                    onChange={(e) =>
                      change(
                        "quantities",
                        JSON.stringify({
                          ...quantities,
                          [l.code]: e.target.value,
                        }),
                      )
                    }
                  />
                </label>
              )}
              <button
                type="button"
                className="plain"
                aria-label={"Remove " + l.name}
                onClick={() =>
                  change("codes", codes.filter((c) => c !== l.code).join(","))
                }
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <label>
          {codes.length ? "Add another service" : "Select service"}
          <select
            name="service"
            value=""
            required={!codes.length}
            onChange={(e) =>
              change("codes", [...codes, e.target.value].join(","))
            }
          >
            <option disabled value="">
              Choose a service
            </option>
            {offers
              .filter((x) => !codes.includes(x.code))
              .map((x) => (
                <option key={x.code} value={x.code}>
                  {x.name} · {priceText(x.kind, x.cents)}
                </option>
              ))}
          </select>
        </label>
        {options(
          "kind",
          "Property type",
          ["Residential", "Commercial", "Other"],
          true,
        )}
        {b.propertyId ? (
          <span>
            {b.hvac && !/^[1-9]\d?$/.test(b.hvac) && (
              <strong>
                HVAC count unknown. Review the property before applying standard
                HVAC pricing.{" "}
              </strong>
            )}
            {[
              b.sizeSqFt && b.sizeSqFt + " sq ft",
              b.hvac && (/^[1-9]\d?$/.test(b.hvac) ? b.hvac + " HVAC" : b.hvac),
              b.dryer && b.dryer + " dryer vent",
              b.chimney,
            ]
              .filter(Boolean)
              .join(" · ")}{" "}
            <a
              target="_blank"
              rel="noreferrer"
              href={"/admin/crm/properties/" + b.propertyId}
            >
              Review property
            </a>
          </span>
        ) : (
          <>
            {(has("duct") || has("hvac") || has("deodorize")) && (
              <div className="pair">
                {input("sizeSqFt", "Square footage", "number")}
                {input("hvac", "HVAC systems", "number")}
              </div>
            )}
            {has("dryer") &&
              options("dryer", "Dryer vent", ["Standard", "Nonstandard"])}
            {(codes.includes("camera") ||
              codes.some((c) => c.includes("chimney") || c === "fireplace")) &&
              options("chimney", "Chimney", ["One wood-burning", "Other"])}
          </>
        )}
        {codes.includes("deodorize") &&
          tick("odor", "Permitted non-antimicrobial odor control only")}
        {!!codes.length && (
          <>
            <Pricing p={price} b={b} change={change} />
            {((!price.manual && !codes.includes("fresh-home")) || b.policy) &&
              options("policy", "Eligible discount · 10%", discounts)}
            <strong className="amount" role="status">
              {price.error || "Agreed total · " + dollars(price.total)}
              {!price.error &&
                previous?.previousTotal !== undefined &&
                previous.customerId === b.customerId &&
                previous.propertyId === b.propertyId && (
                  <span>
                    {" "}
                    · Change from prior scope{" "}
                    {price.total >= previous.previousTotal ? "+" : "−"}
                    {dollars(Math.abs(price.total - previous.previousTotal))}
                  </span>
                )}
            </strong>
            <ApprovalMethod change={change} value={b.approvalMethod} />
          </>
        )}
      </fieldset>
      <details open={!!b.access || !!b.notes || !!b.preference}>
        <summary>Access, internal notes &amp; preferences</summary>
        {input("access", "Access instructions for crew", "text", false, 500)}
        {input(
          "notes",
          "Internal job notes · office only",
          "text",
          false,
          1000,
        )}
        {input(
          "preference",
          "Customer preference · office only",
          "text",
          false,
          1000,
        )}
      </details>
    </>
  );
}
