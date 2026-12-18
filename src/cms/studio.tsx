"use client";
import { useEffect, useState, type FormEvent } from "react";
import { BrandImage } from "../brand/image.tsx";
import {
  amounts,
  fixed,
  mediaCategories,
  money,
  protectedCommercialField,
  special,
  type Fields,
  type Revision,
  type Site,
} from "./model.ts";
import "../crm/workspace.css";
import "./studio.css";

type Asset = {
  id: string;
  alt: string;
  caption: string;
  size: number;
  width: number;
  height: number;
  filename: string;
  category: string;
  actor: string;
  createdAt: string;
  approved: boolean;
  archived: boolean;
  usage: string[];
};
type Data = {
  media: Asset[];
  revisions: Revision[];
  content: Site;
  website2: Site;
  website2Enabled: boolean;
  base: number;
  website: string;
  sandbox: boolean;
};
type History = {
  revisions: Revision[];
  audit: {
    id: string;
    item: string;
    action: string;
    actor: string;
    success: boolean;
    createdAt: string;
  }[];
};
function fieldOrder(k: string) {
  if (k.startsWith("Hero heading") || ["name", "title", "question"].includes(k))
    return -2;
  if (["Introduction", "description", "answer", "cents"].includes(k)) return -1;
  return Number(["image", "imageAlt", "faq"].includes(k));
}
const modules = [
  "Overview",
  "Pages",
  "Services",
  "Pricing",
  "Bundles",
  "Promotions",
  "Projects",
  "Media Library",
  "FAQ",
  "Business Settings",
  "SEO",
  "Publishing",
  "Revision History",
];
const pending = ["Draft", "Review", "Approved"];
const link = (tab: string, item = "") =>
  "/admin/crm/website?tab=" +
  encodeURIComponent(tab) +
  (item ? "&item=" + encodeURIComponent(item) : "");
const stamp = (v: string) =>
  new Date(v).toLocaleString("en-US", { timeZone: "America/New_York" }) + " ET";
async function request<T>(
  body: object,
  file?: File,
  headers?: Fields,
): Promise<T> {
  const res = await fetch("/api/cms" + (file ? "?upload=1" : ""), {
    method: "POST",
    body: file || JSON.stringify(body),
    headers: headers || { "Content-Type": "application/json" },
    cache: "no-store",
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Request failed.");
  return result;
}
function label(r: Revision, site: Site) {
  const [type, id] = r.item.split("/");
  return type === "Pages"
    ? id + ".html"
    : type === "Pricing"
      ? site["Services/" + id]?.name
      : r.fields.name ||
        r.fields.question ||
        r.fields.company ||
        r.fields.city ||
        id + ".html";
}
const amount = (row: Fields) =>
  row.cents
    ? money(BigInt(row.cents)) + " USD · " + row.kind
    : row.kind?.replaceAll("_", " ");
export function Studio({
  section,
  selected,
}: {
  section: string;
  selected: string;
}) {
  const tab = modules.includes(section) ? section : "Overview";
  const [data, setData] = useState<Data>(),
    [history, setHistory] = useState<History>(),
    [fields, setFields] = useState<Fields>({}),
    [summary, setSummary] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [query, setQuery] = useState(""),
    [stage, setStage] = useState(""),
    [offset, setOffset] = useState(0);
  const current = data?.revisions.find((r) => r.item === selected);
  const dirty = !!summary || (!!current && fields !== current.fields);
  function assign(d: Data) {
    setData(d);
    setFields(d.revisions.find((r) => r.item === selected)?.fields || {});
    setSummary("");
  }
  useEffect(() => {
    let live = true;
    request<Data>({ action: "read" })
      .then((d) => {
        if (live) assign(d);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [selected]);
  useEffect(() => {
    if (tab !== "Revision History") return;
    let live = true;
    request<History>({ action: "history", item: selected, version: offset })
      .then((h) => {
        if (live) setHistory(h);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [selected, tab, offset]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function run(
    action: string,
    target = selected,
    file?: File,
    headers?: Fields,
    source?: string,
  ) {
    const item = data?.revisions.find((r) => r.item === target);
    const kind = special(target);
    if (busy) return;
    if (
      !["save", "upload"].includes(action) &&
      !window.confirm(
        action === "rights"
          ? "Confirm permission to publish this image, including any required consent?"
          : action === "restore"
            ? "Create a rollback draft for this item only? Review and approval will be required."
            : action +
              " " +
              kind +
              " for " +
              target +
              "? This affects the local website only.",
      )
    )
      return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await request(
        {
          action,
          item: target,
          fields,
          base: data?.base,
          version: item?.version,
          revision: item?.id,
          summary: source ? "Restore approved revision " + source : summary,
          source,
          confirmation: action === "rights" ? "rights" : kind,
        },
        file,
        headers,
      );
      if (source) {
        location.assign(link(target.split("/")[0], target));
        return;
      }
      assign(await request<Data>({ action: "read" }));
      setNotice(
        action === "save"
          ? "Draft saved. The published website is unchanged."
          : action === "publish"
            ? "Published locally."
            : "Changes saved.",
      );
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save changes.");
      window.scrollTo(0, 0);
    } finally {
      setBusy(false);
    }
  }
  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const b = new FormData(form);
    const file = b.get("image") as File;
    const headers: Fields = {
      "Content-Type": file.type,
      "x-filename": encodeURIComponent(file.name),
    };
    for (const k of ["alt", "caption", "category"])
      headers["x-" + k] = encodeURIComponent(String(b.get(k)));
    void run("upload", "", file, headers);
  }
  const revisions = data?.revisions || [],
    site = data?.content || {};
  const open = revisions.filter((r) => pending.includes(r.state));
  const count = (type: string) =>
    revisions.filter((r) => r.item.startsWith(type + "/")).length;
  const matches = (text: string) =>
    text.toLowerCase().includes(query.trim().toLowerCase());
  const list = (
    tab === "Publishing"
      ? open
      : revisions.filter((r) =>
          tab === "Bundles"
            ? ["Services/fresh-home", "Pricing/fresh-home"].includes(r.item)
            : r.item.startsWith(tab + "/"),
        )
  ).filter(
    (r) =>
      (!stage || r.state === stage) && matches(r.item + " " + label(r, site)),
  );
  const images =
    data?.media.filter((m) =>
      matches(m.filename + " " + m.alt + " " + m.category),
    ) || [];
  const steps = (n: number, size = 10) => (
    <div className="pages">
      <button disabled={offset === 0} onClick={() => setOffset(offset - size)}>
        Previous
      </button>
      <span>Page {1 + offset / size}</span>
      <button
        disabled={offset + size >= n}
        onClick={() => setOffset(offset + size)}
      >
        Next
      </button>
    </div>
  );
  const filter = (
    <div className="cms-filter">
      <label>
        Search
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOffset(0);
          }}
        />
      </label>
      {tab !== "Media Library" && (
        <label>
          Status
          <select
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">All stages</option>
            {[...pending, "Published", "Restored", "Rejected"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
  const [type, id] = selected.split("/");
  const slug =
    type === "Pages" || type === "SEO"
      ? id
      : site["Services/" + id]?.page ||
        (
          {
            FAQ: "faq",
            Promotions: "pricing",
            Projects: site["Services/" + fields.service]?.page,
          } as Fields
        )[type] ||
        "index";
  const preview =
    "/" +
    slug +
    ".html?preview=" +
    encodeURIComponent(selected) +
    "&version=" +
    current?.version +
    "&base=" +
    data?.base;
  const editorial = data?.website2[selected];
  function cards(rows: Revision[]) {
    return rows.length ? (
      rows.map((r) => (
        <a
          className="cms-row"
          key={r.id}
          href={link(r.item.split("/")[0], r.item)}
        >
          <span>
            <small>{r.item}</small>
            <strong>{label(r, site)}</strong>
            {r.item.startsWith("Pricing/") && <span>{amount(r.fields)}</span>}
          </span>
          <span className="cms-status">
            {r.state} · v{r.version}
          </span>
        </a>
      ))
    ) : (
      <p>No matching items.</p>
    );
  }
  return (
    <div className="crm studio">
      <aside>
        <a className="crm-brand" href="/admin/crm">
          <BrandImage />
        </a>
        <nav aria-label="Website">
          {modules.map((m) => (
            <a
              key={m}
              href={link(m)}
              aria-current={m === tab ? "page" : undefined}
            >
              {m}
            </a>
          ))}
        </nav>
      </aside>
      <main aria-busy={busy}>
        <div className="topline">
          <a href="/admin/crm">← CRM workspace</a>
          <a href="/" target="_blank" rel="noreferrer">
            Local website ↗
          </a>
        </div>
        <div className="work">
          <div className="titlebar">
            <div>
              <div className="kicker">Website CMS · Local only</div>
              <h1>{tab}</h1>
            </div>
            {data && (
              <span className="cms-status">Published site · v{data.base}</span>
            )}
          </div>
          {error && (
            <p role="alert">
              {error} <a href={link(tab, selected)}>Refresh</a>
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          {(!data || busy) && !error && (
            <p role="status">{busy ? "Saving…" : "Loading website…"}</p>
          )}
          {data &&
            (tab === "Overview" ? (
              <>
                <div className="metrics">
                  {["Pages", "Services", "Pricing", "Publishing"].map((t) => (
                    <a key={t} href={link(t)}>
                      {t === "Publishing" ? "Pending changes" : t}
                      <strong>
                        {t === "Publishing" ? open.length : count(t)}
                      </strong>
                    </a>
                  ))}
                </div>
                <section className="sheet">
                  <h2>Editing queue</h2>
                  {open.length ? (
                    cards(open.slice(0, 5))
                  ) : (
                    <p>No changes awaiting publication.</p>
                  )}
                </section>
                <section className="sheet">
                  <div className="titlebar">
                    <h2>Website pages</h2>
                    <a href={link("Pages")}>All pages →</a>
                  </div>
                  {cards(
                    ["index", "about", "pricing", "services", "faq"].map(
                      (slug) =>
                        revisions.find((r) => r.item === "Pages/" + slug)!,
                    ),
                  )}
                </section>
              </>
            ) : tab === "Revision History" ? (
              history && (
                <>
                  <section className="sheet">
                    <h2>{selected || "All items"}</h2>
                    {history.revisions.slice(0, 20).map((r) => (
                      <div className="cms-row" key={r.id}>
                        <div>
                          <strong>
                            {r.item} · v{r.version} · {r.state}
                          </strong>
                          {r.summary}
                          <small>
                            {stamp(r.createdAt)} · {r.actor}
                          </small>
                        </div>
                        {["Published", "Restored"].includes(r.state) && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              run("restore", r.item, undefined, undefined, r.id)
                            }
                          >
                            Restore as draft
                          </button>
                        )}
                      </div>
                    ))}
                  </section>
                  <section className="sheet">
                    <h2>Audit history</h2>
                    {history.audit.slice(0, 20).map((a) => (
                      <p key={a.id}>
                        {a.item} · {a.action} ·{" "}
                        {a.success ? "Success" : "Denied or failed"}
                        <small>
                          {stamp(a.createdAt)} · {a.actor}
                        </small>
                      </p>
                    ))}
                    {!history.audit.length && <p>No recorded actions.</p>}
                  </section>
                  {steps(
                    offset +
                      Math.max(history.revisions.length, history.audit.length),
                    20,
                  )}
                </>
              )
            ) : tab === "Media Library" ? (
              <>
                <form className="sheet" onSubmit={upload}>
                  <h2>Upload website media</h2>
                  <p>
                    Use approved marketing images only. JPEG, PNG or WebP up to
                    4 MiB and 12 megapixels.
                  </p>
                  <div className="cms-grid">
                    <label>
                      Image
                      <input
                        type="file"
                        accept="image/jpeg,image/webp,image/png"
                        required
                        name="image"
                      />
                    </label>
                    <label>
                      Alternative text
                      <input required name="alt" />
                    </label>
                    <label>
                      Caption
                      <input name="caption" />
                    </label>
                    <label>
                      Category
                      <select name="category">
                        {mediaCategories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button disabled={busy}>Upload privately</button>
                </form>
                <section className="sheet">
                  {filter}
                  {!images.length && <p>No images found.</p>}{" "}
                  {images.slice(offset, offset + 10).map((m) => (
                    <article className="cms-row" key={m.id}>
                      {!m.archived && (
                        <img
                          width="112"
                          src={"/api/cms?image=" + m.id}
                          alt={m.alt}
                        />
                      )}
                      <div>
                        <strong>
                          {m.filename} ·{" "}
                          {m.archived
                            ? "Archived"
                            : m.approved
                              ? "Approved"
                              : "Private"}
                        </strong>
                        {m.category} · {m.width} × {m.height} · {m.size} bytes
                        <small>
                          {stamp(m.createdAt)} · {m.actor}
                        </small>
                        {m.caption}
                        <small>
                          Published on {m.usage.join(", ") || "no pages"}
                        </small>
                      </div>
                      {!m.archived && (
                        <div>
                          {!m.approved && (
                            <button onClick={() => run("rights", m.id)}>
                              Approve rights
                            </button>
                          )}
                          <button
                            disabled={!!m.usage.length}
                            onClick={() => run("archive", m.id)}
                          >
                            Archive
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                  {steps(images.length)}
                </section>
              </>
            ) : current ? (
              <>
                <section className="sheet">
                  <div className="titlebar">
                    <div>
                      <small>
                        {current.item} · {current.state} · v{current.version}
                      </small>
                      <h2>{label(current, site)}</h2>
                      <p>{current.summary}</p>
                    </div>
                    <a href={link("Revision History", selected)}>
                      Revision history
                    </a>
                  </div>
                  <div className="cms-actions">
                    <a
                      href={"/" + slug + ".html"}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Published page ↗
                    </a>
                    {pending.includes(current.state) && (
                      <a target="_blank" rel="noreferrer" href={preview}>
                        Preview saved draft ↗
                      </a>
                    )}
                    {data.website2Enabled &&
                      (selected === "Pages/index" ||
                        selected === "SEO/index" ||
                        type === "Projects") &&
                      (type !== "Projects"
                        ? ["/before-after.html", "/privacy", "/terms"]
                        : ["/before-after.html"]
                      ).map((path) => (
                        <a
                          key={path}
                          target="_blank"
                          rel="noreferrer"
                          href={
                            pending.includes(current.state)
                              ? path + preview.slice(preview.indexOf("?"))
                              : path
                          }
                        >
                          {pending.includes(current.state)
                            ? "Preview"
                            : "Published"}{" "}
                          {path} ↗
                        </a>
                      ))}
                    {current.state === "Draft" && (
                      <button
                        disabled={busy || dirty}
                        onClick={() => run("submit")}
                      >
                        Submit for review
                      </button>
                    )}
                    {current.state === "Review" && (
                      <button
                        disabled={busy || dirty}
                        onClick={() => run("approve")}
                      >
                        Approve {special(selected)}
                      </button>
                    )}
                    {current.state === "Approved" && (
                      <button
                        disabled={
                          busy || dirty || (type === "Pricing" && !data.sandbox)
                        }
                        onClick={() => run("publish")}
                      >
                        Publish {special(selected)}
                      </button>
                    )}
                    {["Review", "Approved"].includes(current.state) && (
                      <button
                        disabled={busy || dirty}
                        onClick={() => run("reject")}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </section>
                <form
                  className="sheet"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run("save");
                  }}
                >
                  <h2>Edit draft</h2>
                  {type === "Business Settings" && (
                    <p>
                      Website URL · <a href={data.website}>{data.website}</a> ·
                      Managed by environment
                    </p>
                  )}
                  {type === "Pricing" && (
                    <p>
                      Current offer · {amount(site[selected])}.{" "}
                      {data.website2Enabled
                        ? "Prices are locked for Website 2.0."
                        : "Prices take effect on publication. Synthetic price publication is confined to isolated tests."}
                    </p>
                  )}
                  {type === "Pricing" && site[selected].cents && (
                    <p role="status">
                      Draft amount ·{" "}
                      {/^[1-9]\d{0,7}$/.test(fields.cents)
                        ? money(BigInt(fields.cents))
                        : "Enter positive whole cents"}{" "}
                      · The operational catalog remains unchanged while editing.
                    </p>
                  )}
                  {type === "Projects" && (
                    <>
                      <p>
                        Reviewed pairs only. Use active to show or hide a pair
                        and featured to include it on the homepage. Changes stay
                        local until release.
                      </p>
                      {["before", "after"].map((phase) => (
                        <img
                          key={phase}
                          style={{ width: "44%", maxWidth: 180 }}
                          src={
                            "/assets/project-" + id + "-" + phase + "-360.webp"
                          }
                          alt={fields[phase + "Alt"]}
                        />
                      ))}
                      <p>
                        <button
                          type="button"
                          onClick={() => {
                            const published = Object.fromEntries(
                              Object.entries(site).filter(([key]) =>
                                key.startsWith("Projects/"),
                              ),
                            );
                            const url = URL.createObjectURL(
                              new Blob(
                                [JSON.stringify(published, null, 2) + "\n"],
                                { type: "application/json" },
                              ),
                            );
                            const link = document.createElement("a");
                            link.href = url;
                            link.download = "projects.json";
                            link.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                          }}
                        >
                          Export published gallery
                        </button>
                      </p>
                    </>
                  )}
                  {type === "Services" && (
                    <p>
                      <a href={link("Pages", "Pages/" + slug)}>Page content</a>{" "}
                      · <a href={link("SEO", "SEO/" + slug)}>SEO metadata</a>
                    </p>
                  )}
                  {type === "Pages" && (
                    <p>
                      <a href={link("SEO", "SEO/" + slug)}>SEO metadata</a> ·
                      Use comma-separated FAQ numbers for additional references.
                    </p>
                  )}
                  {editorial && (
                    <>
                      <h3>Website 2.0</h3>
                      <p>
                        {data.website2Enabled
                          ? "Preview uses Website 2.0."
                          : "Preview uses the original website. Website 2.0 fields apply after switching versions."}{" "}
                        Clear an override to use existing mapped content or the
                        reviewed default. Keep price tokens, terms and service
                        limits intact.
                      </p>
                      <div className="cms-grid">
                        {Object.entries(editorial).map(([key, fallback]) => {
                          const value = fields[key] ?? "";
                          const published = site[selected][key] ?? "";
                          const long =
                            Math.max(value.length, fallback.length) > 85;
                          return (
                            <label key={key} className={long ? "wide" : ""}>
                              {key}
                              <textarea
                                aria-label={key}
                                rows={long ? 4 : 2}
                                value={value}
                                onChange={(e) =>
                                  setFields({
                                    ...fields,
                                    [key]: e.target.value,
                                  })
                                }
                              />
                              <small>
                                Default ·{" "}
                                {fallback ||
                                  (type === "SEO" ? "Page metadata" : "Empty")}
                              </small>
                              {value !== published && (
                                <small>
                                  Published override · {published || "None"}
                                </small>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      <h3>Shared and original website fields</h3>
                    </>
                  )}
                  <div className="cms-grid">
                    {Object.entries(fields)
                      .filter(([key]) => !key.startsWith("V2 "))
                      .sort(
                        ([a], [b]) =>
                          fieldOrder(a) - fieldOrder(b) ||
                          a.localeCompare(b, "en", { numeric: true }),
                      )
                      .map(([k, v]) => {
                        const locked =
                          data.website2Enabled &&
                          protectedCommercialField(selected, k);
                        const change = (value: string) =>
                          setFields({ ...fields, [k]: value });
                        const choices = [
                          "active",
                          "featured",
                          "indexing",
                        ].includes(k)
                          ? ["yes", "no"]
                          : k === "category" && type === "Projects"
                            ? fields.service === "dryer"
                              ? ["Dryer vent"]
                              : ["Main duct", "Return duct"]
                            : k === "category" && type === "Services"
                              ? ["air", "dryer", "chimney", "packages"]
                              : null;
                        return (
                          <label
                            key={k}
                            className={v.length > 85 ? "wide" : ""}
                          >
                            {k === "cents" ? "Amount in USD cents" : k}
                            {["image", "ogImage"].includes(k) ? (
                              <select
                                disabled={locked}
                                value={v}
                                onChange={(e) => change(e.target.value)}
                              >
                                <option value="">No image</option>
                                {data.media
                                  .filter((m) => m.approved && !m.archived)
                                  .map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.filename} · {m.alt}
                                    </option>
                                  ))}
                              </select>
                            ) : choices ? (
                              <select
                                disabled={locked}
                                value={v}
                                onChange={(e) => change(e.target.value)}
                              >
                                {choices.map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            ) : (
                              <textarea
                                aria-label={
                                  k === "cents" ? "Amount in USD cents" : k
                                }
                                rows={v.length > 85 ? 4 : 2}
                                value={v}
                                readOnly={
                                  locked ||
                                  fixed.includes(k) ||
                                  (type === "Projects" && k === "service") ||
                                  (k === "cents" && !site[selected].cents)
                                }
                                onChange={(e) => change(e.target.value)}
                              />
                            )}
                            {v !== site[selected][k] && (
                              <small>
                                Published · {site[selected][k] || "Empty"}
                              </small>
                            )}
                          </label>
                        );
                      })}
                  </div>
                  <div className="cms-save">
                    <label>
                      Change summary
                      <input
                        required
                        maxLength={180}
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                      />
                    </label>
                    <button disabled={busy}>Save draft</button>
                  </div>
                </form>
              </>
            ) : (
              <>
                {tab === "Bundles" && (
                  <section className="sheet">
                    <h2>Fresh Home Bundle</h2>
                    <p>
                      Air duct and dryer vent cleaning ·{" "}
                      {amount(site["Pricing/fresh-home"])}
                    </p>
                    <strong>
                      Combined {money(amounts(site).combined)} · Save{" "}
                      {money(amounts(site).savings)}
                    </strong>
                    <p>
                      Bundle pricing cannot be combined with other promotions.
                    </p>
                  </section>
                )}
                <section className="sheet">
                  {filter}
                  {cards(list.slice(offset, offset + 10))}
                  {steps(list.length)}
                </section>
              </>
            ))}
        </div>
      </main>
    </div>
  );
}
