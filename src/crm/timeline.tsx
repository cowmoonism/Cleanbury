"use client";
import { useState, useEffect, useRef } from "react";
import {
  categories,
  visibilityLevels,
  privateCategories,
  type Feed,
  type Note,
  type Changes,
} from "./notes.ts";
import type { Data, View } from "./shared.ts";
import { zone, local } from "./time.ts";
import "./timeline.css";

export function eastern(value: string | null) {
  return value
    ? new Date(value).toLocaleString("en-US", {
        timeZone: zone,
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      })
    : "—";
}
export const visitPath = (visit: string, start: string) =>
  "/admin/crm/dispatch?day=" +
  local(new Date(start)).slice(0, 10) +
  "&visit=" +
  visit;
async function request<T>(action: string, b: Data): Promise<T> {
  const response = await fetch("/api/crm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...b, area: "timeline", action }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Unable to load notes.");
  return result;
}
type Props = {
  visit?: string;
  customer?: string;
  property?: string;
  lead?: string;
  job?: string;
  notes?: boolean;
  profile?: View;
};
export function Pins({ notes, profile, ...target }: Props) {
  const scope = JSON.stringify(target);
  if (!Object.values(target).some(Boolean)) return null;
  return <Timeline key={scope} scope={scope} notes={notes} profile={profile} />;
}

function Timeline({
  scope,
  notes,
  profile,
}: {
  scope: string;
  notes?: boolean;
  profile?: View;
}) {
  const [pins, setPins] = useState<Feed>(),
    [feed, show] = useState<Feed>(),
    [error, fail] = useState(""),
    [working, lock] = useState(false),
    [query, change] = useState<Data>({}),
    [revision, refresh] = useState(0),
    [edit, open] = useState<Note>(),
    [history, inspect] = useState<Changes & { id: string }>(),
    [category, choose] = useState("General"),
    [text, write] = useState(""),
    [message, notify] = useState("");
  const key = useRef<{ intent: string; requestKey: string } | null>(null);
  const source: Data = JSON.parse(scope);
  const profilePins: Data = profile ? { profile: "yes" } : {};
  const heading = source.customer
    ? "Customer"
    : source.property
      ? "Property"
      : source.job
        ? "Job"
        : source.lead
          ? "Lead"
          : "Visit";
  useEffect(() => {
    let active = true;
    const target = JSON.parse(scope);
    Promise.all([
      request<Feed>("pins", {
        ...target,
        ...(profile ? { profile: "yes" } : {}),
      }),
      notes ? request<Feed>("read", { ...target, ...query }) : undefined,
    ])
      .then(([highlights, items]) => {
        if (active) {
          setPins(highlights);
          show(items);
        }
      })
      .catch(() => {
        if (active) {
          fail("Notes unavailable. Check your access and retry.");
          setPins(undefined);
          show(undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [scope, notes, profile, query, revision]);
  async function run(work: () => Promise<void>) {
    if (working) return;
    lock(true);
    fail("");
    notify("");
    try {
      await work();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please try again.");
    } finally {
      lock(false);
    }
  }
  function save(action: string, b: Data, n?: Note) {
    if (
      action === "archive" &&
      !confirm(
        "Archive this note and remove its pin? History will be retained.",
      )
    )
      return;
    void run(async () => {
      const data = n ? { ...b, id: n.noteId!, version: String(n.version) } : b;
      const intent = JSON.stringify([action, data]);
      if (key.current?.intent !== intent)
        key.current = { intent, requestKey: crypto.randomUUID() };
      await request(action, { ...data, requestKey: key.current.requestKey });
      key.current = null;
      inspect(undefined);
      if (action === "add" || action === "edit") {
        open(undefined);
        write("");
        choose("General");
        change({});
      }
      refresh((v) => v + 1);
      notify("Note saved.");
    });
  }
  function more(data: Feed, pinned = false) {
    if (!data.more) return null;
    const last = data.rows[data.rows.length - 1];
    return (
      <button
        type="button"
        className="plain"
        disabled={working}
        onClick={() =>
          void run(async () => {
            const next = await request<Feed>(pinned ? "pins" : "read", {
              ...source,
              ...(pinned ? profilePins : query),
              at: last.at,
              cursor: last.key,
            });
            (pinned ? setPins : show)({
              ...next,
              rows: [...data.rows, ...next.rows],
            });
          })
        }
      >
        {pinned ? "More pinned notes" : "Load older entries"}
      </button>
    );
  }
  function note(n: Note, highlight = false) {
    const manageable =
      n.noteId && !highlight && feed && !n.archived && !feed.closed;
    const canEdit =
      manageable &&
      n.own &&
      (!feed?.field || (n.source === "Visit" && n.category === "Technician"));
    const sourceName = n.key.startsWith("report:")
      ? "Field report"
      : n.key.startsWith("change:")
        ? "Change order"
        : n.key.startsWith("contact:")
          ? "Contact history"
          : n.source;
    return (
      <div className="cb-entry" key={n.key}>
        <strong>
          {!highlight && n.pinned ? "Pinned · " : ""}
          {n.category} · {sourceName}
        </strong>
        <div className="cb-meta">
          {[n.location, n.reference, n.leadRef, n.start && eastern(n.start)]
            .filter(Boolean)
            .join(" · ")}
        </div>
        <p>{n.body}</p>
        <div className="cb-meta">
          {n.author || "Author not recorded"} · {n.role || "Role not recorded"}{" "}
          ·{" "}
          {n.key.startsWith("visit:") || n.key.startsWith("property:")
            ? "Record updated "
            : ""}
          {eastern(n.at)} · {n.visibility}
          {n.edited ? " · Edited" : ""}
          {n.archived ? " · Archived" : ""}
        </div>
        {!highlight && (
          <div className="cb-actions">
            {n.property && (
              <a href={"/admin/crm/properties/" + n.property}>Property</a>
            )}
            {n.job && <a href={"/admin/crm/jobs/" + n.job}>Job</a>}
            {n.lead && <a href={"/admin/crm/leads/" + n.lead}>Lead</a>}
            {n.visit && n.start && (
              <a href={visitPath(n.visit, n.start)}>Visit</a>
            )}
            {canEdit && (
              <button
                type="button"
                className="plain"
                disabled={working}
                onClick={() => open(n)}
              >
                Edit
              </button>
            )}
            {manageable && !feed?.field && (
              <button
                type="button"
                className="plain"
                disabled={working}
                onClick={() => save(n.pinned ? "unpin" : "pin", {}, n)}
              >
                {n.pinned ? "Unpin" : "Pin"}
              </button>
            )}
            {manageable && !feed?.field && (n.own || feed?.owner) && (
              <button
                type="button"
                className="plain"
                disabled={working}
                onClick={() => save("archive", {}, n)}
              >
                Archive
              </button>
            )}
            {n.noteId && !feed?.field && (
              <button
                type="button"
                className="plain"
                disabled={working}
                onClick={() =>
                  void run(async () => {
                    const id = n.noteId!;
                    inspect(
                      history?.id === id
                        ? undefined
                        : {
                            ...(await request<Changes>("history", { id })),
                            id,
                          },
                    );
                  })
                }
              >
                Edit history
              </button>
            )}
          </div>
        )}
        {!highlight && edit?.noteId && edit.noteId === n.noteId && (
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              save(
                "edit",
                { body: String(new FormData(e.currentTarget).get("noteBody")) },
                edit,
              );
            }}
          >
            <label>
              Edit note
              <textarea
                required
                maxLength={2000}
                name="noteBody"
                defaultValue={n.body}
              />
            </label>
            <div className="cb-actions">
              <button disabled={working}>Save edit</button>
              <button
                className="plain"
                type="button"
                onClick={() => open(undefined)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {!highlight &&
          history?.id === n.noteId &&
          history.changes.map((r) => (
            <div className="cb-history" key={r.version}>
              {eastern(r.at)} · {r.author} · {r.role} · {r.action}
              {r.body && <p>{r.body}</p>}
            </div>
          ))}
      </div>
    );
  }
  const available = categories.filter(
    (s) => feed?.owner || !privateCategories.includes(s),
  );
  const select = (name: string, label: string, area: "properties" | "jobs") => {
    const items = profile?.related?.filter((r) => r.area === area);
    return items?.length ? (
      <label>
        {label}
        <select name={name}>
          <option value="">All {area}</option>
          {items.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
    ) : null;
  };
  if (!notes && !pins?.rows.length && !error) return null;
  return (
    <div className="cb-notes">
      {error && (
        <div role="alert">
          {error}{" "}
          <button
            type="button"
            className="plain"
            onClick={() => {
              fail("");
              refresh((v) => v + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      {!!pins?.rows.length && (
        <div className="cb-pins">
          <b>Pinned notes</b>
          {pins.rows.map((n) => note(n, true))}
          {more(pins, true)}
        </div>
      )}
      {notes && (
        <details className="cb-feed" id="notes" open={!!profile}>
          <summary>Notes &amp; Activity</summary>
          {profile && <p>{profile.title} · All linked records</p>}
          {!feed && !error && <p role="status">Loading notes…</p>}
          {feed && !feed.closed && (
            <form
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                const { noteBody, appliesTo, ...b } = Object.fromEntries(
                  new FormData(e.currentTarget),
                ) as Data;
                const [kind, value] = appliesTo?.split(":") || [];
                const target = value ? { [kind]: value } : source;
                save(
                  "add",
                  feed.field
                    ? {
                        ...target,
                        body: noteBody,
                        category: "Technician",
                        visibility: "Operational Team",
                      }
                    : { ...target, ...b, body: noteBody },
                );
              }}
            >
              {profile && (
                <label>
                  Applies to
                  <select key={revision} name="appliesTo">
                    <option value="">Customer · all properties</option>
                    {profile.related?.map((r) => (
                      <option
                        key={r.id}
                        value={
                          (r.area === "properties"
                            ? "property"
                            : r.area === "jobs"
                              ? "job"
                              : "lead") +
                          ":" +
                          r.id
                        }
                      >
                        {r.area === "properties"
                          ? "Property"
                          : r.area === "jobs"
                            ? "Job"
                            : "Lead"}{" "}
                        · {r.label}
                      </option>
                    ))}
                    {profile.visits?.map((v) => (
                      <option key={v.id} value={"visit:" + v.id}>
                        Visit · {eastern(v.start)} · {v.address}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {profile ? "Internal" : heading} note
                <textarea
                  id="new-note"
                  name="noteBody"
                  value={text}
                  onChange={(e) => write(e.target.value)}
                  required
                  maxLength={2000}
                  placeholder="Keep passwords, access codes and payment details out of notes."
                />
              </label>
              <div className="cb-actions">
                {feed.field ? (
                  <span>Operational Team · Technician</span>
                ) : (
                  <>
                    <label>
                      Category
                      <select
                        name="category"
                        value={category}
                        onChange={(e) => choose(e.target.value)}
                      >
                        {available.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Visibility
                      <select
                        key={String(privateCategories.includes(category))}
                        name="visibility"
                      >
                        {visibilityLevels
                          .filter((t) =>
                            privateCategories.includes(category)
                              ? t === "Owner Only"
                              : t !== "Owner Only" || feed.owner,
                          )
                          .map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                      </select>
                    </label>
                    <label className="check">
                      <input
                        name="pin"
                        type="checkbox"
                        value="yes"
                        key={revision}
                      />{" "}
                      Pin note
                    </label>
                  </>
                )}
                <button disabled={working}>Save note</button>
              </div>
              {category === "Follow-up" && (
                <p>
                  Pin this note to mark follow-up as required. Unpin it when
                  resolved. This creates no reminder or message.
                </p>
              )}
            </form>
          )}
          {message && <p role="status">{message}</p>}
          {feed && !feed.field && (
            <details className="cb-search">
              <summary>
                Search and filter ·{" "}
                {query.mode === "all"
                  ? "All activity"
                  : query.mode === "archived"
                    ? "Archived notes"
                    : "Notes only"}
              </summary>
              <form
                method="post"
                className="cb-actions cb-filter"
                onSubmit={(e) => {
                  e.preventDefault();
                  const { noteDay, ...filter } = Object.fromEntries(
                    new FormData(e.currentTarget),
                  ) as Data;
                  change({ ...filter, day: noteDay });
                  inspect(undefined);
                }}
              >
                <label>
                  Search notes
                  <input name="q" type="search" maxLength={100} />
                </label>
                <label>
                  Author
                  <input name="author" maxLength={100} />
                </label>
                <label>
                  Filter category
                  <select name="category">
                    <option value="">Any category</option>
                    {available.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                {select("site", "Property", "properties")}
                {select("order", "Job", "jobs")}
                <label>
                  Date (Eastern)
                  <input type="date" name="noteDay" />
                </label>
                <label>
                  Show
                  <select name="mode">
                    <option value="">Notes only</option>
                    <option value="all">All activity</option>
                    <option value="archived">Archived notes</option>
                  </select>
                </label>
                <button disabled={working}>Filter notes</button>
                <button
                  className="plain"
                  type="reset"
                  onClick={() => change({})}
                >
                  Reset
                </button>
              </form>
            </details>
          )}
          {feed &&
            (!feed.rows.length ? (
              <p>No matching notes.</p>
            ) : (
              feed.rows.map((n) => note(n))
            ))}
          {feed && more(feed)}
        </details>
      )}
    </div>
  );
}
