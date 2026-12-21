"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  itemKinds,
  itemTypes,
  type InvoiceItem,
  type ItemChange,
} from "./items.ts";
import { usd } from "./finance.ts";
import { local } from "./time.ts";
import { useUnsaved } from "./unsaved.ts";
const pricingLabel = (kind: string) =>
  ({
    FIXED: "Fixed price",
    STARTING: "Starting price",
    PLUS_PARTS: "Base price plus parts",
    QUOTE: "Individual quote",
    CONDITION_QUOTE: "Quote after inspection",
    PARTS_LABOR: "Parts and labor",
  })[kind] || "Review pricing";
type Catalog = { base: InvoiceItem[]; records: InvoiceItem[] };
async function send(action: string, body: Record<string, string> = {}) {
  const response = await fetch("/api/crm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, area: "items", action }),
  });
  const result = await response.json().catch(() => null);
  if (!result || response.status >= 500)
    throw Error(
      "Unable to confirm the result. Review the catalog before trying again.",
    );
  if (!response.ok)
    throw Error(result.error || "Review your access and try again.");
  return result;
}
const dollar = (value?: number | null) =>
  value == null ? "" : (value / 100).toFixed(2);
const show = (r: InvoiceItem) =>
  r.cents === null ? "Individual quote" : usd(r.cents) + " / " + r.unit;
export function ItemCatalog({ create = false }: { create?: boolean }) {
  const [catalog, set] = useState<Catalog>({ base: [], records: [] }),
    [item, choose] = useState<Partial<InvoiceItem> | null>(null),
    [history, changes] = useState<ItemChange[]>([]),
    [q, search] = useState(""),
    [category, filter] = useState(""),
    [type, setType] = useState(""),
    [dirty, mark] = useState(false),
    [archived, toggle] = useState(false),
    [msg, note] = useState(""),
    [busy, lock] = useState(false),
    [kind, pricing] = useState("FIXED");
  const key = useRef("");
  const formStart = useRef<HTMLHeadingElement>(null);
  const saved = useUnsaved(dirty);
  useEffect(() => {
    if (item || history.length || msg) formStart.current?.focus();
  }, [item, history, msg]);
  useEffect(() => {
    if (create) start({});
    send("list")
      .then(set)
      .catch((e) => note(e.message));
  }, [create]);
  const all = [...catalog.base, ...catalog.records];
  const matching = all.filter(
    (r) =>
      r.archived === archived &&
      (!type || r.type === type) &&
      (!category || r.category === category) &&
      [r.name, r.sku, r.type, r.description]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const categories = [...new Set(all.map((r) => r.category))].sort();
  function start(r: Partial<InvoiceItem>) {
    mark(false);
    choose(r);
    pricing(r.kind || "FIXED");
    key.current = crypto.randomUUID();
    note("");
    changes([]);
  }
  async function run(action: string, body: Record<string, string>) {
    if (busy) return;
    lock(true);
    note("");
    try {
      const result = await send(action, body);
      if (action === "history") {
        changes(result.history);
        return;
      }
      set(await send("list"));
      saved();
      mark(false);
      choose(null);
      changes([]);
      note("Internal catalog updated. Existing documents are unchanged.");
    } catch (e) {
      note(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "Connection interrupted. Check the catalog before trying again.",
      );
    } finally {
      lock(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void run("save", {
      ...(Object.fromEntries(new FormData(e.currentTarget)) as Record<
        string,
        string
      >),
      requestKey: key.current,
      ...(item?.id ? { id: item.id, version: String(item.version) } : {}),
    });
  }
  const quote = ["QUOTE", "CONDITION_QUOTE", "PARTS_LABOR"].includes(kind);
  return (
    <section className="paper" aria-label="Item catalog">
      <div className="bar">
        <h2 tabIndex={-1} ref={formStart} style={{ scrollMarginTop: 80 }}>
          {item ? "Item details" : "Services and private items"}
        </h2>
        {!item && <button onClick={() => start({})}>+ New catalog item</button>}
      </div>
      <p>
        Service prices come from the published catalog. Private items and
        descriptions stay in Finance.
      </p>
      {msg && <p role="status">{msg}</p>}
      {item ? (
        <form onSubmit={save} onChange={() => mark(true)} inert={busy}>
          <h3>{item.id ? "Edit internal item" : "New internal item"}</h3>
          <div className="grid">
            <label>
              Item name
              <input
                required
                name="name"
                maxLength={120}
                defaultValue={item.name}
              />
            </label>
            <label>
              Type
              <select name="type" defaultValue={item.type}>
                {itemTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Category
              <input
                required
                name="category"
                list="categories"
                placeholder="Choose or create"
                defaultValue={item.category}
              />
              <datalist id="categories">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </datalist>
            </label>
            <label>
              Pricing
              <select
                name="kind"
                value={kind}
                onChange={(e) => pricing(e.target.value)}
              >
                {itemKinds.map((t) => (
                  <option key={t} value={t}>
                    {pricingLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            {!quote && (
              <label>
                Default unit price ($)
                <input
                  required
                  inputMode="decimal"
                  name="price"
                  defaultValue={dollar(item.cents)}
                />
              </label>
            )}
            <label>
              Unit of measure
              <input required name="unit" defaultValue={item.unit || "each"} />
            </label>
            <label>
              SKU
              <input name="sku" defaultValue={item.sku} />
            </label>
            <label>
              Internal unit cost ($)
              <input
                inputMode="decimal"
                name="cost"
                defaultValue={dollar(item.cost)}
              />
            </label>
            <label>
              Tax classification
              <input name="tax" defaultValue={item.tax} />
            </label>
            <label>
              Related service
              <select name="serviceCode" defaultValue={item.serviceCode || ""}>
                <option value="">None</option>
                {catalog.base
                  .filter((r) => r.id !== "fresh-home")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <label>
            Invoice description
            <textarea
              name="description"
              required
              maxLength={600}
              defaultValue={item.description}
            />
          </label>
          <div className="tools">
            <button disabled={busy}>
              {busy ? "Saving…" : "Save internal item"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!dirty || confirm("Discard unsaved catalog changes?")) {
                  saved();
                  mark(false);
                  choose(null);
                }
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="grid">
            <label>
              Search items
              <input
                type="search"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label>
              Category
              <select value={category} onChange={(e) => filter(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Item type
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All types</option>
                {itemTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Show
              <select
                value={archived ? "archive" : "active"}
                onChange={(e) => toggle(e.target.value === "archive")}
              >
                <option value="active">Active</option>
                <option value="archive">Archived</option>
              </select>
            </label>
          </div>
          {history.length > 0 && (
            <article>
              <div className="bar">
                <h3>Revision history</h3>
                <button onClick={() => changes([])}>Close history</button>
              </div>
              {history.map((r) => (
                <p key={r.version}>
                  <strong>
                    v{r.version} · {r.name} · {show(r)} ·{" "}
                    {r.archived ? "Archived" : "Active"}
                  </strong>
                  <small>
                    {local(new Date(r.at))} ET · {r.actor} · {r.category} ·{" "}
                    {r.type} · {pricingLabel(r.kind)} · {r.sku} · {r.tax}{" "}
                    {r.cost !== null && " · Cost " + usd(r.cost)}
                  </small>
                  {r.description}
                </p>
              ))}
            </article>
          )}
          {!matching.length && all.length > 0 && (
            <p>No matching items. Change the filters or search again.</p>
          )}
          {matching.map((r) => {
            const internal = r.id !== r.serviceCode;
            return (
              <article
                key={r.id}
                style={{
                  borderBottom: "1px solid #cadbd1",
                  paddingBlock: 16,
                }}
              >
                <small>
                  {r.category} /{" "}
                  {internal
                    ? r.type + " · Finance only · v" + r.version
                    : "Published service · Read only"}{" "}
                  {r.sku}
                </small>
                <div className="tools">
                  <strong>{r.name}</strong>
                  <b>{show(r)}</b>
                </div>
                <p>{r.description}</p>
                <div className="tools">
                  {internal && (
                    <>
                      {!archived && (
                        <button onClick={() => start(r)}>Edit</button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() => void run("history", { id: r.id })}
                      >
                        History
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              (archived ? "Restore " : "Archive ") +
                                r.name +
                                "? Existing documents will not change.",
                            )
                          )
                            void run(archived ? "restore" : "archive", {
                              id: r.id,
                              version: String(r.version),
                              requestKey: crypto.randomUUID(),
                            });
                        }}
                      >
                        {archived ? "Restore" : "Archive"}
                      </button>
                    </>
                  )}
                  {r.serviceCode !== "fresh-home" && (
                    <button
                      onClick={() =>
                        start({
                          ...r,
                          id: "",
                          sku: "",
                          name: r.name + " copy",
                        })
                      }
                    >
                      {internal ? "Duplicate" : "Copy to internal catalog"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
