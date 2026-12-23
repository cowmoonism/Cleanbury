"use client";
import { useState, useRef, useEffect } from "react";
import type { Board } from "../server/crm/board.ts";
import type { JobInfo } from "../server/crm/operations.ts";
import {
  answers,
  caption,
  emptyReport,
  unfinishedCodes,
  type Report,
  type Sheet,
} from "./field.ts";
import { api } from "./order-api.ts";
import { OrderChanges } from "./order.tsx";
import { dollars } from "./operations.ts";
import { today, add, openStages, validDay } from "./time.ts";
import { dateEvidence, DateExceptions } from "./service-date.tsx";
import { bookingChanged } from "./booking-refresh.ts";
import { useConnectionNotice, useUnsaved } from "./unsaved.ts";
import { Pins } from "./timeline.tsx";
import "./completion.css";

const root = "/admin/crm/";
export const canComplete = (stage: string) =>
  ["SCHEDULED", "CONFIRMED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"].includes(
    stage,
  );

type Review = Pick<
  Sheet,
  | "id"
  | "version"
  | "stage"
  | "start"
  | "address"
  | "customer"
  | "templates"
  | "report"
  | "photos"
  | "workTimes"
> & { job?: JobInfo };

async function review(id: string, technician: boolean): Promise<Review> {
  if (technician) {
    const sheet = await api<Sheet>("detail", { id }, "field");
    if (!canComplete(sheet.stage))
      throw Error("Review the current visit status in your schedule.");
    return sheet;
  }
  const board = await api<Board>("read", { id }, "dispatch");
  const v = board.visits.find((x) => x.id === id);
  if (!v?.own || !v.canCloseJob || !canComplete(v.stage))
    throw Error("Review this assignment and visit status in Calendar.");
  if (!v.confirmed)
    throw Error(
      "Confirm the service address on the property before completing work.",
    );
  const job = await api<JobInfo>("job", { id: v.jobId });
  if (
    !job.visits.some((x) => x.id === id && x.version === v.version && x.own) ||
    !board.checklist.length ||
    JSON.stringify(board.checklist.map((t) => [t.code, t.name])) !==
      JSON.stringify(job.items.map((i) => [i.serviceCode, i.name]))
  )
    throw Error(
      "The job changed. Reload to review the latest assignment and services.",
    );
  return {
    id,
    job,
    customer: v.customer,
    address: v.address,
    version: v.version,
    start: v.day + " " + v.time,
    stage: v.stage,
    templates: board.checklist,
    workTimes: board.workTimes,
    report: board.correction || emptyReport(board.checklist),
    photos: [],
  };
}

export function CompleteJob({
  id,
  technician = false,
  disabled = false,
  ready,
}: {
  id: string;
  technician?: boolean;
  disabled?: boolean;
  ready?: () => boolean;
}) {
  const [open, show] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="primary complete-job"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          if (!ready || ready()) show(true);
        }}
      >
        Complete Job
      </button>
      {open && (
        <Completion
          id={id}
          technician={technician}
          dismiss={() => {
            show(false);
            requestAnimationFrame(() => {
              trigger.current?.focus();
              trigger.current?.scrollIntoView({ block: "nearest" });
            });
          }}
        />
      )}
    </>
  );
}

function Completion({
  id,
  technician,
  dismiss,
}: {
  id: string;
  technician: boolean;
  dismiss: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [v, setVisit] = useState<Review>();
  const [reload, refresh] = useState(0);
  const [error, fail] = useState("");
  const [dirty, mark] = useState(false);
  const [busy, lock] = useState(false);
  const [saved, finish] = useState<"job" | "visit" | "report">();
  const pending = useRef(false);
  const intent = useRef({ digest: "", key: "" });
  const retained = useRef<
    | Pick<
        Report,
        "notes" | "serviceDate" | "problems" | "suggestions" | "incomplete"
      >
    | undefined
  >(undefined);
  const [detailed, expand] = useState(false);
  const [outcome, choose] = useState("complete");
  const [performed, record] = useState<string[]>([]);
  const connection = useConnectionNotice();
  const clear = useUnsaved(!saved && (busy || dirty));
  useEffect(() => {
    const d = modal.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    let active = true;
    review(id, technician)
      .then((next) => {
        if (!active) return;
        const scheduled = next.start.slice(0, 10);
        const serviceDate =
          next.report.serviceDate || (scheduled <= today() ? scheduled : "");
        setVisit({
          ...next,
          report: { ...next.report, serviceDate, ...retained.current },
        });
        expand(
          !!next.job?.completedCodes?.length ||
            next.report.results.some(
              (r) => !!(r.result || r.comment || r.photo),
            ) ||
            next.report.services.length > 0 ||
            next.templates.some(
              (t) =>
                t.items.filter((i) => i.required).length !== 1 ||
                t.items.some((i) => i.photo),
            ),
        );
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, technician, reload]);
  useEffect(() => {
    const target =
      retained.current && !saved && v ? ".service-line input" : "h2";
    const element = modal.current?.querySelector<HTMLElement>(target);
    element?.focus();
    if (target !== "h2") element?.scrollIntoView({ block: "center" });
  }, [saved, v?.version, reload]);
  useEffect(() => {
    if (error)
      modal.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [error]);
  function cancel() {
    if (
      pending.current ||
      modal.current?.querySelector('.price-tools[aria-busy="true"]')
    )
      return;
    if (saved) return window.location.reload();
    if (
      (dirty || modal.current?.querySelector('[data-dirty="true"]')) &&
      !confirm("Discard unfinished changes to this report or quote?")
    )
      return;
    modal.current?.close();
    if (retained.current) {
      clear();
      window.location.reload();
    }
    dismiss();
  }
  function update(delta: Partial<Report>) {
    setVisit({ ...v!, report: { ...v!.report, ...delta } });
    mark(true);
    fail("");
  }
  const job = v?.job,
    q = job?.provisional,
    r = v?.report;
  const approved =
    job?.additions.filter((x) => x.decision === "Approved" && !x.withdrawal) ??
    [];
  const unresolved =
    job?.additions.filter((x) => x.decision === "Proposed") ?? [];
  const other =
    job?.visits.filter((x) => x.id !== id && openStages.includes(x.stage)) ??
    [];
  const visitOnly = !!other.length || outcome !== "complete";
  const missingPhoto =
    !v?.photos.length && v?.templates.some((t) => t.items.some((i) => i.photo));
  const jobPath = root + "jobs/" + job?.id;
  const toggle = (values: string[], value: string, include: boolean) =>
    include ? [...values, value] : values.filter((s) => s !== value);
  // A date picker may implicitly activate a submit button on Enter.
  // Only deliberate activation of the confirmation button can commit.
  async function submit(node: HTMLFormElement | null) {
    if (!node?.reportValidity()) return;
    if (!v || !r || pending.current || saved) return;
    if (!r.serviceDate || !validDay(r.serviceDate) || r.serviceDate > today()) {
      fail("Choose today or a previous service date in Eastern time.");
      return;
    }
    if (modal.current?.querySelector('.price-tools[data-editing="true"]')) {
      fail("Save or cancel the service change before completing the report.");
      return;
    }
    if (
      job &&
      outcome === "complete" &&
      (r.incomplete.trim() ||
        r.results.some((a) => a.result === "Not done") ||
        (!r.services.length &&
          !performed.length &&
          !approved.some((a) => a.performedVisit === id)))
    ) {
      fail("Choose Incomplete Work or a return visit for unfinished work.");
      return;
    }
    const unfinished = unfinishedCodes(v.templates, r);
    if (r.services.some((code) => unfinished.has(code))) {
      fail(
        "Uncheck services with required items marked Not done. Record what remains and arrange a return.",
      );
      return;
    }
    const form = new FormData(node);
    const versions = JSON.stringify(v.templates.map((t) => t.version));
    const data = {
      id,
      version: String(v.version),
      report: JSON.stringify(r),
      assignment: String(form.get("assignment") || ""),
      ...(job
        ? {
            ...dateEvidence(form),
            jobVersion: String(job.revision),
            stamp: job.stamp,
            outcome,
            additions: JSON.stringify(performed),
            templates: versions,
            confirm: "yes",
          }
        : {
            templateVersions: versions,
            early: String(form.get("early") || ""),
          }),
    };
    const digest = JSON.stringify(data);
    if (intent.current.digest !== digest)
      intent.current = { digest, key: crypto.randomUUID() };
    pending.current = true;
    lock(true);
    fail("");
    try {
      const result = await api<{ closed?: string }>(
        job ? "complete" : "submit",
        { ...data, requestKey: intent.current.key },
        job ? "operations" : "field",
      );
      clear();
      finish(job ? (result.closed === "yes" ? "job" : "visit") : "report");
      bookingChanged();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  const issue = error && (
    <div role="alert" tabIndex={-1}>
      {error}{" "}
      <a
        target="_blank"
        rel="noreferrer"
        href={
          job
            ? jobPath
            : technician
              ? "/admin/field?item=" + id
              : root + "dispatch"
        }
      >
        Check saved work in a new tab
      </a>
    </div>
  );
  return (
    <dialog
      className="completion"
      data-saved={saved}
      ref={modal}
      aria-label="Complete Job"
      onChange={(e) => {
        e.stopPropagation();
        if (!e.target.closest(".price-tools")) mark(true);
      }}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }}
    >
      <h2 tabIndex={-1}>
        {saved === "job"
          ? "Job completed"
          : saved === "visit"
            ? "Visit completed"
            : saved === "report"
              ? "Report submitted"
              : "Complete Job"}
      </h2>
      {!v || !r ? (
        <>
          {issue || <p role="status">Loading current visit and services…</p>}
          {error && (
            <button
              type="button"
              onClick={() => {
                fail("");
                refresh((n) => n + 1);
              }}
            >
              Reload
            </button>
          )}
          <button type="button" className="secondary" onClick={cancel}>
            Cancel
          </button>
        </>
      ) : saved ? (
        <>
          <p role="status">
            {v.customer} · {r.serviceDate} ET
          </p>
          {saved === "report" ? (
            <p>Your report is awaiting office review.</p>
          ) : (
            <>
              <p>
                Your report is approved.{" "}
                {saved === "visit"
                  ? "The job stays open. Review remaining work and visits."
                  : "The job is closed."}
              </p>
              <a href={jobPath}>Open Job</a>
              {saved === "visit" && !other.length && (
                <a href={root + "dispatch?filter=" + job!.id}>
                  Schedule Follow-up Visit
                </a>
              )}
            </>
          )}
          <button type="button" onClick={cancel}>
            Done
          </button>
        </>
      ) : (
        <>
          <div>
            <b>{v.customer}</b>
            <div>{v.address}</div>
            <div className="scheduled">
              Scheduled {v.start} ET · {caption(v.stage)}
            </div>
          </div>
          <Pins visit={id} />
          {!!unresolved.length ? (
            <>
              <p role="alert" tabIndex={-1}>
                Record the customer’s approval or refusal for{" "}
                {unresolved.map((x) => x.body).join(", ")} before completing
                this visit.
              </p>
              <a href={jobPath + "#additional-work"}>Resolve proposed work</a>
              <button type="button" className="secondary" onClick={cancel}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <form
                onSubmit={(e) => e.preventDefault()}
                method="post"
                autoComplete="off"
              >
                <fieldset disabled={busy}>
                  <div className="service-date">
                    <label>
                      Date of service (ET)
                      <input
                        type="date"
                        name="serviceDate"
                        value={r.serviceDate || ""}
                        max={today()}
                        required
                        onChange={(e) =>
                          update({ serviceDate: e.target.value })
                        }
                      />
                    </label>
                    <div>
                      {["Today", "Yesterday"].map((label, n) => {
                        const date = add(today(), -n);
                        return (
                          <button
                            type="button"
                            className="secondary"
                            key={date}
                            aria-pressed={r.serviceDate === date}
                            onClick={() => update({ serviceDate: date })}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {v.stage === "SCHEDULED" && (
                    <label className="check-work">
                      <input
                        type="checkbox"
                        required
                        name="assignment"
                        value="yes"
                      />
                      I confirm this was my assignment. The appointment was
                      still marked scheduled.
                    </label>
                  )}
                  <DateExceptions
                    day={r.serviceDate}
                    start={v.start}
                    workTimes={v.workTimes}
                    technician={technician}
                  />
                  {missingPhoto && (
                    <div role="alert">
                      <b>Required visit photo missing.</b>{" "}
                      {technician ? (
                        <>
                          Attach the original evidence in Photos, then reopen
                          this report. If it is missing, contact the office
                          before submitting.{" "}
                          <a
                            href={"/admin/field?item=" + id}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open visit to add photos
                          </a>
                        </>
                      ) : (
                        <>
                          Owner mode cannot upload this evidence. Keep the job
                          open. Contact the office to review the checklist and
                          arrange a return visit if needed.{" "}
                          <a href={jobPath} target="_blank" rel="noreferrer">
                            Review job and visits
                          </a>
                        </>
                      )}
                    </div>
                  )}
                  <b>Services performed</b>
                  {v.templates.map((t, index) => {
                    const offset = v.templates
                      .slice(0, index)
                      .reduce((n, x) => n + x.items.length, 0);
                    const task = t.items.findIndex((i) => i.required);
                    const line = q?.lines.find((l) => l.code === t.code);
                    return (
                      <div className="service-line" key={t.code}>
                        <label className="check-work">
                          <input
                            type="checkbox"
                            checked={r.services.includes(t.code)}
                            required={!detailed}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              update({
                                services: toggle(r.services, t.code, checked),
                                ...(!detailed && {
                                  results: r.results.map((a, n) =>
                                    n === offset + task
                                      ? { ...a, result: checked ? "Done" : "" }
                                      : a,
                                  ),
                                }),
                              });
                            }}
                          />
                          <span>
                            {t.name} · all units
                            {!detailed && (
                              <span className="required-task">
                                Done · {t.items[task].label}
                              </span>
                            )}
                          </span>
                          {line && <b>{dollars(line.agreed)}</b>}
                        </label>
                        {job?.completedCodes?.includes(t.code) && (
                          <p>
                            Already approved on a previous visit. Check only if
                            repeated. For prior work, choose Not applicable and
                            explain.
                          </p>
                        )}
                        {detailed &&
                          t.items.map((item, k) => {
                            const index = offset + k,
                              a = r.results[index];
                            const answer = (delta: Partial<typeof a>) =>
                              update({
                                results: r.results.map((x, n) =>
                                  n === index ? { ...x, ...delta } : x,
                                ),
                              });
                            return (
                              <div key={index}>
                                <label>
                                  {item.label}
                                  {item.required
                                    ? " · Required"
                                    : " · Optional"}
                                  <select
                                    required={item.required}
                                    value={a.result}
                                    onChange={(e) =>
                                      answer({ result: e.target.value })
                                    }
                                  >
                                    <option value="">Choose result</option>
                                    {answers.map((s) => (
                                      <option key={s}>{s}</option>
                                    ))}
                                  </select>
                                </label>
                                <label>
                                  Comment
                                  <input
                                    aria-label={
                                      "Comment · " + t.name + " · " + item.label
                                    }
                                    required={!!a.result && a.result !== "Done"}
                                    value={a.comment}
                                    maxLength={500}
                                    onChange={(e) =>
                                      answer({ comment: e.target.value })
                                    }
                                  />
                                </label>
                                {(item.photo || v.photos.length > 0) && (
                                  <label>
                                    Visit photo{item.photo ? " · Required" : ""}
                                    <select
                                      aria-label={
                                        "Visit photo · " +
                                        t.name +
                                        " · " +
                                        item.label
                                      }
                                      required={item.photo}
                                      value={a.photo}
                                      onChange={(e) =>
                                        answer({ photo: e.target.value })
                                      }
                                    >
                                      <option value="">No photo</option>
                                      {v.photos.map((p, i) => (
                                        <option value={p.id} key={p.id}>
                                          {p.category} · {i + 1}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
                  {approved.map((x) =>
                    x.performedVisit ? (
                      <div key={x.id}>
                        {x.body} · Performed · {dollars(x.cents)}
                      </div>
                    ) : (
                      <label className="check-work" key={x.id}>
                        <input
                          type="checkbox"
                          required={!visitOnly}
                          checked={performed.includes(x.id)}
                          onChange={(e) =>
                            record(toggle(performed, x.id, e.target.checked))
                          }
                        />
                        {x.body} · Approved and performed{" "}
                        <b>{dollars(x.cents)}</b>
                      </label>
                    ),
                  )}
                  {q && (
                    <>
                      {!!q.materials && (
                        <div>
                          {q.materialNote} · {dollars(q.materials)}
                        </div>
                      )}
                      {!!q.discount && (
                        <div>
                          {q.policy} · −{dollars(q.discount)}
                        </div>
                      )}
                      <div className="agreed">
                        Agreed total{" "}
                        <b>
                          {dollars(
                            q.total + approved.reduce((n, x) => n + x.cents, 0),
                          )}
                        </b>
                      </div>
                    </>
                  )}
                  {job && !q?.approved && !q?.approval && (
                    <p role="alert">
                      Confirm the customer’s price and scope in{" "}
                      <a href={jobPath}>Job Details</a> before completion.
                    </p>
                  )}
                  {job &&
                    q &&
                    !job.visits.some((x) =>
                      ["SUBMITTED", "COMPLETED"].includes(x.stage),
                    ) && (
                      <OrderChanges
                        inVisit
                        jobId={job.id}
                        job={job}
                        ready={() =>
                          !dirty ||
                          confirm(
                            "Saving a decision refreshes the checklist. Keep your date and notes and review the services again?",
                          )
                        }
                        done={() => {
                          const {
                            notes,
                            serviceDate,
                            problems,
                            suggestions,
                            incomplete,
                          } = r;
                          retained.current = {
                            notes,
                            serviceDate,
                            problems,
                            suggestions,
                            incomplete,
                          };
                          bookingChanged();
                          record([]);
                          setVisit(undefined);
                          fail("");
                          refresh((n) => n + 1);
                        }}
                      />
                    )}
                  {!detailed && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        expand(true);
                        requestAnimationFrame(() => {
                          const field =
                            modal.current?.querySelector<HTMLSelectElement>(
                              ".service-line select",
                            );
                          field?.focus();
                          field?.scrollIntoView({ block: "center" });
                        });
                      }}
                    >
                      Exceptions &amp; optional checks
                    </button>
                  )}
                  <label>
                    Completion notes · Optional
                    <textarea
                      name="notes"
                      rows={1}
                      maxLength={1000}
                      value={r.notes}
                      onChange={(e) => update({ notes: e.target.value })}
                    />
                  </label>
                  {(r.problems || r.suggestions.length > 0) && (
                    <div>
                      {r.problems}
                      {r.suggestions.map((s, i) => (
                        <p key={i}>
                          {s.service} · {s.issue} · {s.comment}
                        </p>
                      ))}
                    </div>
                  )}
                  {job && (
                    <label>
                      After this visit
                      <select
                        value={outcome}
                        onChange={(e) => {
                          choose(e.target.value);
                          if (e.target.value !== "complete") expand(true);
                        }}
                      >
                        <option value="complete">
                          {other.length
                            ? "Complete Visit · keep job open"
                            : "Complete Job"}
                        </option>
                        <option value="followup">Return Visit required</option>
                        <option value="incomplete">Incomplete Work</option>
                        <option value="parts">Waiting for Parts</option>
                      </select>
                    </label>
                  )}
                  {(visitOnly || detailed || r.incomplete) && (
                    <label>
                      Remaining work or reason
                      <textarea
                        rows={1}
                        maxLength={1000}
                        value={r.incomplete}
                        required={
                          v.templates.some(
                            (t) =>
                              !r.services.includes(t.code) &&
                              !job?.completedCodes?.includes(t.code),
                          ) || r.results.some((a) => a.result === "Not done")
                        }
                        onChange={(e) => update({ incomplete: e.target.value })}
                      />
                    </label>
                  )}
                  {other.map((x) => (
                    <div key={x.id}>
                      Open visit · {x.start} ET · {caption(x.stage)}
                    </div>
                  ))}
                </fieldset>
                {connection && <p role="status">{connection}</p>}
                {issue}
                <div className="confirm-work">
                  <div>
                    {technician
                      ? "Submit this report to the office for approval."
                      : "I approve my own report and confirm the service date."}
                    {visitOnly && " This job will stay open."}
                  </div>
                  <div>
                    <button
                      type="button"
                      className="secondary"
                      onClick={cancel}
                      disabled={busy}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="approve-work"
                      onClick={(e) => void submit(e.currentTarget.form)}
                      disabled={
                        busy ||
                        missingPhoto ||
                        (!!job && !q?.approved && !q?.approval)
                      }
                    >
                      {busy
                        ? "Saving…"
                        : technician
                          ? "Submit for Review"
                          : visitOnly
                            ? "Approve & Complete Visit"
                            : "Approve & Complete Job"}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </>
      )}
    </dialog>
  );
}
