"use client";
import { useState, useEffect, useRef } from "react";
import {
  categories,
  noteRoles,
  visibilityLevels,
  privateCategories,
  type Feed,
  type Note,
  type Changes,
} from "./notes.ts";
import { readable, displayText, type Data, type View } from "./shared.ts";
import { useUnsaved } from "./unsaved.ts";
import { useFinance } from "./release.tsx";
import { zone, local } from "./time.ts";
import "./timeline.css";
import { ReminderPanel } from "./reminder-panel.tsx";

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

function noteBody(n: Note) {
  const body = displayText(n.body);
  if (!n.key.startsWith("report:")) return body;
  const [action, ...detail] = body.split(" · ");
  const reportActions: Record<string, string> = {
    draft: "Draft saved",
    submit: "Report submitted",
    approve: "Report approved",
    reject: "Report rejected",
    changes: "Changes requested",
    transition: "Status changed",
    book: "Visit booked",
    move: "Visit rescheduled",
    photo: "Photo added",
  };
  return [
    Object.hasOwn(reportActions, action)
      ? reportActions[action]
      : readable(action),
    ...detail,
  ].join(" · ");
}
async function request<T>(action: string, b: Data): Promise<T> {
  const response = await fetch("/api/crm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...b, area: "timeline", action }),
  }).catch(() => null);
  const result = await response?.json().catch(() => null);
  if (!response || !result)
    throw Error(
      "Connection lost. Check the latest notes before retrying the same action.",
    );
  if (!response.ok)
    throw Error(displayText(result.error || "Unable to load notes."));
  return result;
}
type Props = {
  compose?: number;
  onSaved?: () => void;
  visit?: string;
  customer?: string;
  property?: string;
  lead?: string;
  job?: string;
  notes?: boolean;
  profile?: View;
};
export function Pins({ notes, profile, compose, onSaved, ...target }: Props) {
  const scope = JSON.stringify(target);
  if (!Object.values(target).some(Boolean)) return null;
  return (
    <Timeline
      key={scope}
      scope={scope}
      notes={notes}
      profile={profile}
      compose={compose}
      onSaved={onSaved}
    />
  );
}

function Timeline({
  scope,
  notes,
  profile,
  compose = 0,
  onSaved,
}: Props & { scope: string }) {
  const finance = useFinance();
  const [full, expand] = useState(!profile),
    [closedCompose, finish] = useState(0);
  const composing = !profile || compose > closedCompose;
  const [editText, setEditText] = useState("");
  const [loading, pending] = useState(true);
  const [total, count] = useState(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const notesPanel = useRef<HTMLDetailsElement>(null);
  const [pins, setPins] = useState<Feed>(),
    [feed, show] = useState<Feed>(),
    [error, fail] = useState(""),
    [working, lock] = useState(false),
    [query, change] = useState<Data>({}),
    [revision, refresh] = useState(0),
    [edit, open] = useState<Note>(),
    [history, inspect] = useState<Changes & { id: string }>(),
    [category, choose] = useState("General"),
    [appliesTo, selectSource] = useState(""),
    [visibility, setVisibility] = useState("Office Only"),
    [pinned, setPinned] = useState(false),
    [text, write] = useState(""),
    [message, notify] = useState("");
  const dirty = !!text || (!!edit && editText !== edit.body);
  const saved = useUnsaved(dirty);
  useEffect(() => {
    if (compose && composing && input.current) {
      notify("");
      if (notesPanel.current) notesPanel.current.open = true;
      input.current.focus({ preventScroll: true });
      input.current.scrollIntoView({ block: "center" });
    }
  }, [compose, composing, !!feed]);
  const key = useRef<{ intent: string; requestKey: string } | null>(null);
  function clearDraft() {
    choose("General");
    write("");
    selectSource("");
    setVisibility("Office Only");
    setPinned(false);
    finish(compose);
  }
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
    pending(true);
    Promise.all([
      request<Feed>("pins", {
        ...target,
        ...(profile ? { profile: "yes" } : {}),
      }),
      notes
        ? request<Feed>("read", {
            ...target,
            ...query,
            ...(!full ? { preview: "yes" } : {}),
          })
        : undefined,
    ])
      .then(([highlights, items]) => {
        if (active) {
          setPins(highlights);
          show(items);
          if (items?.total !== undefined && !Object.values(query).some(Boolean))
            count(items.total);
          pending(false);
        }
      })
      .catch(() => {
        if (active) {
          fail("Notes unavailable. Check your access and retry.");
          pending(false);
          setPins(undefined);
          show(undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [scope, notes, !!profile, profile?.fields?.status, query, revision, full]);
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
        saved();
        open(undefined);
        setEditText("");
        clearDraft();
        if (action === "add") change({});
      }
      refresh((v) => v + 1);
      onSaved?.();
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
        disabled={working || loading || !!edit}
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
              total: data.total,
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
      n.noteId &&
      !highlight &&
      feed &&
      !n.archived &&
      !feed.closed &&
      !edit &&
      !text;
    const canEdit =
      manageable &&
      n.own &&
      (!feed?.field || (n.source === "Visit" && n.category === "Technician"));
    const record = n.key.startsWith("visit:")
      ? "Current visit details"
      : n.key.startsWith("property:")
        ? "Current property access"
        : "";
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
          {record ||
            (sourceName === "Field report"
              ? sourceName
              : n.category + " · " + sourceName)}
        </strong>
        <div className="cb-meta">
          {[
            n.location,
            n.reference,
            n.leadRef,
            n.start && "Visit · " + eastern(n.start),
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
        <p>{noteBody(n)}</p>
        <div className="cb-meta">
          {record ? (
            "Record updated "
          ) : (
            <>
              {n.author ? displayText(n.author) : "Author not recorded"} ·{" "}
              {n.role ? readable(n.role) : "Role not recorded"} ·{" "}
            </>
          )}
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
                onClick={() => {
                  setEditText(n.body);
                  open(n);
                  notify("");
                }}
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
        {manageable &&
          !feed?.field &&
          n.noteId &&
          n.visibility !== "Owner Only" &&
          n.category !== "Financial" && <ReminderPanel teamNote={n.noteId} />}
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
                value={editText}
                disabled={working}
                onChange={(e) => setEditText(e.target.value)}
              />
            </label>
            <div className="cb-actions">
              <button disabled={working}>Save edit</button>
              <button
                className="plain"
                type="button"
                disabled={working}
                onClick={() => {
                  if (!dirty || confirm("Discard the unsaved edit?")) {
                    saved();
                    open(undefined);
                    setEditText("");
                  }
                }}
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
              {eastern(r.at)} · {displayText(r.author)} · {readable(r.role)} ·{" "}
              {readable(r.action)}
              {r.body && <p>{displayText(r.body)}</p>}
            </div>
          ))}
      </div>
    );
  }
  const available = categories.filter(
    (s) =>
      (feed?.owner || !privateCategories.includes(s)) &&
      (s !== "Financial" || finance),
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
  const fieldHighlights = new Set(
    feed?.field ? pins?.rows.map((n) => n.key) : [],
  );
  return (
    <div className="cb-notes" data-dirty={dirty}>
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
            Refresh notes
          </button>
        </div>
      )}
      {(!profile || !full) && !!pins?.rows.length && (
        <div className="cb-pins">
          <b>Pinned notes</b>
          {pins.rows.map((n) => note(n, !feed?.field))}
          {more(pins, true)}
        </div>
      )}
      {profile && (
        <>
          {message && <p role="status">{message}</p>}
          {feed && !full && !composing && (!total || feed.rows.length > 0) && (
            <section className="cb-preview">
              <h2>Recent notes</h2>
              {feed.rows.map((n) => note(n, true))}
              {!total && !loading && <p>No notes yet.</p>}
            </section>
          )}
          {feed && (
            <button
              type="button"
              className="plain"
              aria-expanded={full}
              disabled={working || !!edit || loading}
              onClick={() => {
                change({});
                inspect(undefined);
                expand(!full);
              }}
            >
              {full ? "Show recent notes" : "View all notes (" + total + ")"}
            </button>
          )}
        </>
      )}
      {notes && (full || composing) && (
        <details
          className="cb-feed"
          ref={notesPanel}
          id="notes"
          open={!!profile || !!feed?.field}
        >
          <summary>Notes &amp; Activity</summary>
          {profile && <p>{profile.title} · All linked records</p>}
          {!feed && !error && <p role="status">Loading notes…</p>}
          {feed && !feed.closed && composing && !edit && (
            <form
              inert={working}
              onChange={() => notify("")}
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                const {
                  noteBody,
                  appliesTo: selected,
                  ...b
                } = Object.fromEntries(new FormData(e.currentTarget)) as Data;
                if (
                  (profile && selected !== appliesTo) ||
                  (!feed.field &&
                    (b.category !== category || b.visibility !== visibility))
                ) {
                  fail(
                    "The note destination changed. Review the address, category and visibility.",
                  );
                  return;
                }
                const [kind, value] = selected?.split(":") || [];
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
                  <select
                    value={appliesTo}
                    onChange={(e) => selectSource(e.target.value)}
                    name="appliesTo"
                  >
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
                  ref={input}
                  disabled={working}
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
                        onChange={(e) => {
                          choose(e.target.value);
                          if (privateCategories.includes(e.target.value))
                            setVisibility("Owner Only");
                        }}
                      >
                        {available.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Visibility
                      <select
                        value={visibility}
                        onChange={(e) => setVisibility(e.target.value)}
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
                        checked={pinned}
                        onChange={(e) => setPinned(e.target.checked)}
                      />{" "}
                      Pin note
                    </label>
                  </>
                )}
                <button disabled={working}>
                  {working ? "Saving…" : "Save note"}
                </button>
                {profile && (
                  <button
                    type="button"
                    className="plain"
                    disabled={working}
                    onClick={() => {
                      if (dirty && !confirm("Discard your unsaved note?"))
                        return;
                      saved();
                      clearDraft();
                      notify("");
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
              {category === "Follow-up" && (
                <p>
                  Pin this note to mark follow-up as required. Unpin it when
                  resolved. This creates no reminder or message.
                </p>
              )}
            </form>
          )}
          {!profile && message && <p role="status">{message}</p>}
          {full && feed && !feed.field && (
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
                  Author role
                  <select name="role">
                    <option value="">Any role</option>
                    {noteRoles.map((r) => (
                      <option key={r} value={r}>
                        {readable(r)}
                      </option>
                    ))}
                    <option value="unknown">Role not recorded</option>
                  </select>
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
                <button disabled={working || loading || !!edit}>
                  Filter notes
                </button>
                <button
                  className="plain"
                  disabled={working || loading || !!edit}
                  type="reset"
                  onClick={() => change({})}
                >
                  Reset
                </button>
              </form>
            </details>
          )}
          {full &&
            feed &&
            !loading &&
            (!feed.rows.length ? (
              <p>No matching notes.</p>
            ) : (
              feed.rows
                .filter((n) => !fieldHighlights.has(n.key))
                .map((n) => note(n))
            ))}
          {full && feed && !loading && more(feed)}
        </details>
      )}
      {profile && !full && !composing && loading && (
        <p role="status">Loading notes…</p>
      )}
    </div>
  );
}
