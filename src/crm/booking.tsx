"use client";
import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";
import type { RepeatScope } from "../server/crm/operations.ts";
import { caption } from "./field.ts";
import type { Board } from "../server/crm/board.ts";
import type { JobResults, Openings } from "../server/crm/availability.ts";
import { api } from "./order-api.ts";
import { type Data } from "./shared.ts";
import { dollars, selectData } from "./operations.ts";
import { clock, minute, validDay, today } from "./time.ts";
import { DirectFields } from "./direct-fields.tsx";
import { Pins } from "./timeline.tsx";
import "./booking.css";

type Visit = Board["visits"][number];
type Job = JobResults["jobs"][number];
type Select = (job?: Job) => void;
export type Result = {
  jobId: string;
  customerId: string;
  visitId: string;
  day: string;
  message: string;
};

function Jobs({
  initial,
  choose,
  create,
  role,
  inspect,
}: {
  initial: string;
  choose: Select;
  create?: () => void;
  role: string;
  inspect: (id: string, move: boolean) => void;
}) {
  const [focus, setFocus] = useState(initial),
    [q, setQuery] = useState(""),
    [page, setPage] = useState(1);
  const [data, setData] = useState<JobResults>(),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        void api<JobResults>(
          "jobLookup",
          { q, page: String(page), jobId: focus },
          "dispatch",
        )
          .then((r) => {
            if (live) {
              if (focus && r.jobs.length === 1 && !r.jobs[0].visits.length)
                choose(r.jobs[0]);
              else setData(r);
            }
          })
          .catch((e) => {
            if (live) fail(e.message);
          }),
      q ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, page, focus]);
  function run(value: string, n = 1) {
    setQuery(value);
    setFocus("");
    setPage(n);
    setData(undefined);
    fail("");
  }
  return (
    <section className="job-search">
      {focus ? (
        <button type="button" className="plain" onClick={() => run("")}>
          Find another job
        </button>
      ) : (
        <label>
          Search open jobs
          <input
            type="search"
            placeholder="Customer, job number, phone, address or service"
            maxLength={120}
            value={q}
            onChange={(e) => run(e.target.value)}
          />
        </label>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Finding open jobs…</p>
      ) : !data.jobs.length ? (
        <div>
          {q || focus ? (
            <p>No matching open jobs. Clear your search to see other jobs.</p>
          ) : create ? (
            <p>
              No open jobs available. Create a new booking or select an existing
              customer.
            </p>
          ) : (
            <p>
              No open jobs available. Ask an authorized job manager to create
              one.
            </p>
          )}
          {create && (
            <button type="button" onClick={create}>
              + Create New Booking
            </button>
          )}
        </div>
      ) : (
        data.jobs.map((job) => (
          <div className="candidate" key={job.jobId}>
            <strong>{job.customer}</strong>
            <span>
              {job.service} · {caption(job.status)}
            </span>
            <span>
              {job.address}{" "}
              {job.amount !== undefined && " · " + dollars(job.amount)}
            </span>
            {job.visits.map((v) => (
              <div key={v.id} className="buttons">
                <span>
                  {v.start} – {v.end} ET · {caption(v.stage)}
                </span>
                <button
                  type="button"
                  className="plain"
                  onClick={() => inspect(v.id, false)}
                >
                  View Visit
                </button>
                {["SCHEDULED", "CONFIRMED"].includes(v.stage) && (
                  <button
                    type="button"
                    className="plain"
                    onClick={() => inspect(v.id, true)}
                  >
                    Reschedule
                  </button>
                )}
              </div>
            ))}
            <div className="buttons">
              <button type="button" onClick={() => choose(job)}>
                {job.visits.length ? "Add Additional Visit" : "Select job"}
              </button>
              {role !== "DISPATCHER" && (
                <a href={"/admin/crm/jobs/" + job.jobId}>Open Job</a>
              )}
            </div>
          </div>
        ))
      )}
      <div className="buttons">
        {page > 1 && (
          <button
            type="button"
            className="plain"
            onClick={() => run(q, page - 1)}
          >
            Previous jobs
          </button>
        )}
        {data?.more && (
          <button
            type="button"
            className="plain"
            onClick={() => run(q, page + 1)}
          >
            More jobs
          </button>
        )}
      </div>
    </section>
  );
}

export function Booking({
  board,
  role,
  modern,
  internal,
  visit,
  jobId = "",
  customer = "",
  property = "",
  repeat = "",
  tech = "",
  busy,
  lock,
  done,
  inspect,
}: {
  board: Board;
  role: string;
  modern: boolean;
  internal: boolean;
  visit?: Visit;
  jobId?: string;
  customer?: string;
  property?: string;
  repeat?: string;
  tech?: string;
  busy: boolean;
  lock: (busy: boolean) => void;
  done: (r: Result) => void;
  inspect: (id: string, move: boolean) => void;
}) {
  const allowed = modern && role === "OWNER" && !visit;
  const [isNew, setNew] = useState(allowed && !jobId);
  const [job, choose] = useState<Job>(),
    [focus, setFocus] = useState(jobId);
  const [draft, update] = useState<Data>({ kind: "Residential" });
  const [previous, setPrevious] = useState<RepeatScope>();
  const enabled = board.team.filter((t) => t.enabled);
  const assigned = enabled.find((t) => t.id === (tech || board.ownerProfile));
  const [when, setWhen] = useState<Data>(() => ({
    day: visit?.day || (board.day >= today() ? board.day : today()),
    time: visit?.time || "",
    duration: String(visit?.duration || ""),
    before: String(visit?.before || 0),
    after: String(visit?.after || 0),
    team: visit
      ? visit.crew
          .filter((t) => t.enabled)
          .map((t) => t.id)
          .join(",")
      : assigned?.id || "",
    outside: "",
    outsideReason: "",
    notes: visit?.notes || "",
    instructions: visit?.instructions || "",
  }));
  const onRepeat = useCallback((scope: RepeatScope) => {
    setPrevious(scope);
    if (scope.duration)
      setWhen((old) => ({ ...old, duration: old.duration || scope.duration }));
  }, []);
  const [openings, show] = useState<Openings>(),
    [warning, warn] = useState(""),
    [error, fail] = useState(""),
    [revision, recheck] = useState(0);
  const [auto, suggest] = useState(!visit);
  const [suggestedDay, explainDay] = useState("");
  const intent = useRef("");
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  const crew = when.team.split(",").filter(Boolean);
  const own =
    board.operator && when.team === board.ownerProfile && !!board.ownerProfile;
  const selected = !isNew && job;
  const current = visit?.jobId || (selected && selected.jobId) || "";
  const ready = !!(isNew || visit || selected);
  const { day, duration, before, after, team, time } = when;
  useEffect(() => {
    if (
      !ready ||
      !team ||
      !duration ||
      !validDay(day) ||
      day < today() ||
      before === "" ||
      after === ""
    )
      return;
    let live = true;
    const timer = setTimeout(
      () =>
        void api<Openings>(
          "suggest",
          {
            day,
            time,
            duration,
            before,
            after,
            team,
            jobId: current,
            visitId: visit?.id || "",
          },
          "dispatch",
        )
          .then((r) => {
            if (!live) return;
            show(r);
            warn("");
            const first = r.suggestions[0];
            if (auto && first && (first.day !== day || first.time !== time)) {
              if (first.day !== day)
                explainDay(
                  "No opening on " +
                    day +
                    ". Showing the next available date. Confirm the new time with the customer.",
                );
              update((old) => ({ ...old, review: "" }));
              setWhen((old) => ({
                ...old,
                day: first.day,
                time: first.time,
                outside: "",
                outsideReason: "",
              }));
            } else if (auto && !first && time) {
              update((old) => ({ ...old, review: "" }));
              setWhen((old) => ({
                ...old,
                time: "",
                outside: "",
                outsideReason: "",
              }));
            }
          })
          .catch((e) => {
            if (live) warn(e.message);
          }),
      180,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [
    day,
    time,
    team,
    duration,
    before,
    after,
    current,
    visit?.id,
    revision,
    auto,
    ready,
  ]);
  function change(k: string, value: string) {
    fail("");
    const schedule = [
      "day",
      "time",
      "duration",
      "before",
      "after",
      "team",
    ].includes(k);
    if (schedule) {
      explainDay("");
      show(undefined);
      warn("");
      update((old) => ({ ...old, review: "" }));
    }
    if (k === "day" || k === "time" || k === "outside") suggest(false);
    setWhen((old) => ({
      ...old,
      ...(schedule || k === "outside"
        ? { outside: "", outsideReason: "" }
        : {}),
      ...(k === "day" && !visit ? { time: "" } : {}),
      [k]: value,
    }));
  }
  function switchMode(fresh: boolean) {
    if (fresh === isNew) return;
    if (
      !isNew &&
      job &&
      (when.notes || when.instructions !== job.instructions) &&
      !confirm("Discard unsaved visit instructions and internal notes?")
    )
      return;
    setNew(fresh);
    choose(undefined);
    setFocus("");
    setWhen((old) => ({
      ...old,
      notes: "",
      instructions: "",
      outside: "",
      outsideReason: "",
    }));
    update((old) => ({ ...old, review: "" }));
    fail("");
    show(undefined);
    warn("");
  }
  function pick(j?: Job) {
    if (
      !j &&
      job &&
      (when.notes || when.instructions !== job.instructions) &&
      !confirm("Discard unsaved visit instructions and internal notes?")
    )
      return;
    setWhen((old) => ({
      ...old,
      notes: "",
      instructions: j?.instructions || "",
      outside: "",
      outsideReason: "",
    }));
    choose(j);
    setFocus("");
    show(undefined);
    fail("");
    if (j && j.preference) warn("Customer preference · " + j.preference);
  }
  const canOverride =
    modern &&
    own &&
    !!time &&
    openings?.outside &&
    !openings.blocked &&
    !openings.overlap;
  const end = minute(time) + Number(duration);
  const crewNames =
    board.team
      .filter((t) => crew.includes(t.id))
      .map((t) => t.name)
      .join(", ") || "Unassigned";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !ready) return;
    const skip =
      isNew &&
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
        "skip";
    if (
      !skip &&
      (!day || !time || !duration || !before || !after || (isNew && !team))
    ) {
      fail(
        "Choose a date, time, duration and buffers" +
          (isNew ? " and assign a technician." : "."),
      );
      return;
    }
    lock(true);
    // Preserve the submitted time even if the connection drops after commit.
    suggest(false);
    fail("");
    const requestKey = (intent.current ||= crypto.randomUUID());
    const timing = selectData(
      when,
      "day time duration before after team outside outsideReason",
    );
    try {
      let customerId = visit?.customerId || job?.customerId || "",
        id = "",
        key = current;
      if (isNew) {
        const payload = { ...draft };
        delete payload.addSite;
        const created = await api<Result>("direct", {
          ...payload,
          ...(skip ? {} : timing),
          requestKey,
        });
        id = created.visitId;
        key = created.jobId;
        customerId = created.customerId;
      } else {
        const payload = visit
          ? { ...when, id: visit.id, version: String(visit.version) }
          : {
              ...when,
              jobId: current,
              requestKey,
              expected: job!.expected,
              additional: job!.visits.length ? "yes" : "",
            };
        id = (
          await api<{ id: string }>(
            visit ? "move" : "book",
            payload,
            "dispatch",
          )
        ).id;
      }
      done({
        customerId,
        jobId: key,
        visitId: id,
        day: skip ? "" : day,
        message: !modern
          ? "Changes saved."
          : skip
            ? "Job saved without scheduling."
            : (visit
                ? "Visit updated"
                : isNew
                  ? "Job created and visit confirmed"
                  : "Visit scheduled") +
              " · " +
              day +
              " · " +
              time +
              " – " +
              clock(end) +
              " ET · " +
              crewNames,
      });
    } catch (e) {
      fail((e as Error).message);
      recheck((n) => n + 1);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="booking">
      {allowed && (
        <div className="pair">
          {[true, false].map((fresh) => (
            <button
              key={String(fresh)}
              type="button"
              disabled={busy}
              aria-pressed={isNew === fresh}
              className={isNew === fresh ? "" : "plain"}
              onClick={() => switchMode(fresh)}
            >
              {fresh ? "New Booking" : "Existing Job"}
            </button>
          ))}
        </div>
      )}
      {!ready && (
        <Jobs
          initial={focus}
          role={role}
          choose={pick}
          create={allowed ? () => switchMode(true) : undefined}
          inspect={inspect}
        />
      )}
      {ready && (
        <form
          method="post"
          autoComplete="off"
          inert={busy}
          onChangeCapture={() => fail("")}
          onSubmit={submit}
          onInvalidCapture={(e) => {
            if (e.target instanceof Element) {
              const details = e.target.closest("details");
              if (details) details.open = true;
            }
          }}
        >
          {visit && (
            <strong>
              {visit.customer} · {visit.service} · {visit.city}
            </strong>
          )}
          {selected && (
            <div className="candidate">
              <strong>{selected.customer}</strong>
              <span>
                {selected.service} · {selected.address}
              </span>
              {selected.preference && (
                <span>Prefers {selected.preference} ET</span>
              )}
              {!!selected.visits.length && (
                <strong>
                  Additional visit · {selected.visits.length} active already
                </strong>
              )}
              <button className="plain" type="button" onClick={() => pick()}>
                Change job
              </button>
              {internal &&
                (role === "DISPATCHER" ? (
                  <Pins
                    customer={selected.customerId}
                    property={selected.propertyId}
                  />
                ) : (
                  <Pins job={selected.jobId} />
                ))}
            </div>
          )}
          {isNew && (
            <>
              {previous &&
                previous.customerId === draft.customerId &&
                previous.propertyId === draft.propertyId && (
                  <aside className="candidate">
                    <strong>Book Again · New job</strong>
                    <span>
                      Review the address, equipment and scope. Confirm a new
                      price and access instructions.
                    </span>
                    {previous.omitted > 0 && (
                      <span>
                        Some prior services were unavailable or lacked a
                        completion record. Review the selection.
                      </span>
                    )}
                    {previous.previousTotal !== undefined && (
                      <span>
                        Previous agreed scope ·{" "}
                        {dollars(previous.previousTotal)} including approved
                        revisions. Review separate extras and today’s prices.
                      </span>
                    )}
                  </aside>
                )}
              <DirectFields
                b={draft}
                set={update}
                customer={customer}
                property={property}
                repeat={repeat}
                onRepeat={onRepeat}
                previous={previous}
              />
            </>
          )}
          <fieldset>
            <legend>Visit · Eastern time</legend>
            <details
              className="team-choice"
              open={!isNew || enabled.length <= 2 || !crew.length}
            >
              <summary>Technician · {crewNames}</summary>
              {visit?.crew.some((t) => !t.enabled) && (
                <p role="alert">
                  Inactive crew will be removed when saved. Review the
                  assignment before confirming.
                </p>
              )}
              {enabled.map((t) => (
                <label key={t.id} className="crew">
                  <input
                    type="checkbox"
                    name="team"
                    value={t.id}
                    checked={crew.includes(t.id)}
                    onChange={(e) =>
                      change(
                        "team",
                        (e.target.checked
                          ? [...crew, t.id]
                          : crew.filter((i) => i !== t.id)
                        ).join(","),
                      )
                    }
                  />
                  {t.id === board.ownerProfile ? "Assign to me · " : ""}
                  {t.name} {t.regions}
                </label>
              ))}
              {!enabled.length && (
                <p>
                  No active technicians. Review{" "}
                  <a href="/admin/crm/technicians">Technicians</a> or save the
                  job without scheduling.
                </p>
              )}
              {board.operator && !board.ownerProfile && (
                <p>
                  Link My Owner account in{" "}
                  <a href="/admin/crm/technicians">Technicians</a> and set
                  availability to assign yourself.
                </p>
              )}
              {!isNew && <small>Leave blank for unassigned.</small>}
            </details>
            <div className="pair">
              <label>
                Visit date
                <input
                  name="day"
                  type="date"
                  min={modern ? today() : undefined}
                  value={day}
                  onChange={(e) => change("day", e.target.value)}
                />
              </label>
              <label>
                Start time (ET)
                <input
                  name="time"
                  type="time"
                  value={time}
                  onChange={(e) => change("time", e.target.value)}
                />
              </label>
            </div>
            <div className="pair">
              <label>
                Duration in minutes
                <input
                  name="duration"
                  type="number"
                  min="1"
                  max="1439"
                  value={duration}
                  onChange={(e) => change("duration", e.target.value)}
                />
              </label>
              <strong className="end-time">
                Ends {time && duration && end < 1440 ? clock(end) + " ET" : "—"}
              </strong>
            </div>
            <details open={!!(+before || +after)}>
              <summary>
                Travel &amp; buffers · {before} / {after} min
              </summary>
              <div className="pair">
                {["before", "after"].map((k) => (
                  <label key={k}>
                    Buffer {k} (min)
                    <input
                      type="number"
                      name={k}
                      min="0"
                      max="240"
                      value={when[k]}
                      onChange={(e) => change(k, e.target.value)}
                    />
                  </label>
                ))}
              </div>
              <small>
                Allow time between properties. A zero buffer permits
                back-to-back visits.
              </small>
            </details>
            {suggestedDay && <p role="status">{suggestedDay}</p>}
            {warning && <p role="status">{warning}</p>}
            {team && !duration && (
              <p>Enter a duration for the next available openings.</p>
            )}
            {team && openings && (
              <div className="options" aria-live="polite">
                {openings.off ? (
                  <strong>
                    {own
                      ? "Owner-Operator is off duty on this date."
                      : "A selected technician is off duty on this date."}
                  </strong>
                ) : (
                  openings.outside && (
                    <strong>Outside working hours, including buffers.</strong>
                  )
                )}
                {openings.blocked && (
                  <strong>This time overlaps a break or absence.</strong>
                )}
                {openings.overlap && (
                  <strong>Another visit or buffer overlaps this time.</strong>
                )}
                {canOverride && (
                  <>
                    <label className="crew">
                      <input
                        type="checkbox"
                        name="outside"
                        checked={when.outside === "yes"}
                        onChange={(e) =>
                          change("outside", e.target.checked ? "yes" : "")
                        }
                      />
                      I confirm this one visit outside my own working hours. My
                      regular shift stays unchanged.
                    </label>
                    {when.outside === "yes" && (
                      <label>
                        Reason for working outside your shift
                        <input
                          name="outsideReason"
                          required
                          maxLength={240}
                          value={when.outsideReason}
                          onChange={(e) =>
                            change("outsideReason", e.target.value)
                          }
                        />
                      </label>
                    )}
                  </>
                )}
                {!duration ? (
                  <span>Enter the duration to check the full visit.</span>
                ) : openings.suggestions.length ? (
                  <>
                    <span>Next openings · ET</span>
                    <div className="buttons">
                      {openings.suggestions.map((s) => (
                        <button
                          className="plain"
                          type="button"
                          key={s.day + s.time}
                          onClick={() => {
                            change("day", s.day);
                            change("time", s.time);
                          }}
                        >
                          {s.day} · {s.time} – {s.end}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <span>
                    No opening in the next 31 days. Check the crew or choose
                    another date.
                  </span>
                )}
              </div>
            )}
            {!isNew && (
              <>
                <label>
                  Access instructions for crew
                  <input
                    name="instructions"
                    maxLength={500}
                    value={when.instructions}
                    onChange={(e) => change("instructions", e.target.value)}
                  />
                </label>
                <label>
                  Internal notes
                  <input
                    name="notes"
                    maxLength={500}
                    value={when.notes}
                    onChange={(e) => change("notes", e.target.value)}
                  />
                </label>
              </>
            )}
            {visit?.stage === "CONFIRMED" && (
              <p className="caution">
                Changing the time or assigned crew returns this visit to
                Scheduled. Confirm the new plan with the customer.
              </p>
            )}
            {visit && (
              <label>
                Reason for change
                <input
                  name="reason"
                  maxLength={240}
                  required
                  value={when.reason || ""}
                  onChange={(e) => change("reason", e.target.value)}
                />
              </label>
            )}
          </fieldset>
          {isNew && (
            <label className="crew">
              <input
                type="checkbox"
                name="review"
                required
                checked={draft.review === "yes"}
                onChange={(e) =>
                  update({ ...draft, review: e.target.checked ? "yes" : "" })
                }
              />
              I reviewed the services, timing and total with the customer and
              recorded their approval.
            </label>
          )}
          {error && (
            <p role="alert" tabIndex={-1} ref={alert}>
              {error}
            </p>
          )}
          <button disabled={busy}>
            {busy
              ? "Saving…"
              : visit
                ? "Confirm changes"
                : isNew
                  ? "Create & Schedule Job"
                  : "Save visit"}
          </button>
          {isNew && (
            <button
              disabled={busy}
              type="submit"
              value="skip"
              className="plain"
            >
              Save Job Without Scheduling
            </button>
          )}
        </form>
      )}
    </div>
  );
}
