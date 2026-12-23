import { allowed, readable, type View } from "./shared.ts";
import type { Summary } from "./notes.ts";
import { eastern, visitPath } from "./timeline.tsx";
import { useFinance } from "./release.tsx";
import { CompleteJob, canComplete } from "./completion.tsx";

const dispatch = "/admin/crm/dispatch?";
type RelatedRecord = NonNullable<View["related"]>[number];

function Appointment({
  s,
  compact = false,
}: {
  s: Summary;
  compact?: boolean;
}) {
  const a = s.appointment;
  return (
    <>
      <p>
        {s.activeSites === 1
          ? "1 service property"
          : s.activeSites + " service properties"}
        {!a && s.activeSites === 1 ? " · " + s.address : ""}
      </p>
      {a && s.next && (
        <section className="cb-appointment" aria-label="Next appointment">
          <strong>Next appointment</strong>
          <div>
            {eastern(s.next)} – {eastern(a.end)}
          </div>
          <b>{s.address}</b>
          {a.work && <div>{a.work}</div>}
          {a.crew && <div>{a.crew}</div>}
          {!a.verified && <div>Confirm this address before travel.</div>}
          {!compact && (
            <div className="cb-contact">
              <a href={visitPath(a.id, s.next)}>Open Visit</a>
              {a.verified && s.address && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://www.google.com/maps/dir/?api=1&destination=" +
                    encodeURIComponent(s.address)
                  }
                >
                  Navigate
                </a>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
function Facts({
  s,
  role,
  current,
}: {
  s: Summary;
  role: string;
  current?: RelatedRecord;
}) {
  const finance = useFinance() && s.finance;
  return (
    <>
      <div className="cb-service">{s.service.join(" · ")}</div>
      <div className="cb-facts">
        {!s.next && (
          <div>
            <small>Next visit</small>None scheduled
          </div>
        )}
        {allowed(role, "jobs") && (
          <div>
            <small>Open jobs</small>
            <strong>{s.open}</strong>
            {current && (
              <>
                {" "}
                ·{" "}
                <a href={"/admin/crm/jobs/" + current.id}>{current.service}</a>
              </>
            )}
          </div>
        )}
        <div>
          <small>Last service</small>
          {s.last ||
            (s.completed ? "Date not recorded" : "No completed service yet")}
        </div>
        <div>
          <small>Properties{allowed(role, "jobs") ? " / All jobs" : ""}</small>
          {s.properties}
          {allowed(role, "jobs") ? " / " + s.jobs : ""}
        </div>
      </div>
      {finance && (
        <div className="cb-finances">
          <div>
            <small>Outstanding</small>
            <b>{finance.balance}</b> · {finance.status}
          </div>
          <div>
            <small>Net payments received</small>
            {finance.received}
          </div>
        </div>
      )}
    </>
  );
}
export function Cards({ view, role }: { view: View; role: string }) {
  return (
    <>
      <p className="cb-legend">
        Active records are available for new work. Archived records are kept for
        history.
      </p>
      <div className="cb-cards">
        {view.rows?.map((r, i) => (
          <article key={r.id}>
            <h2>
              <a href={"/admin/crm/customers/" + r.id}>{r.cells[0]}</a>
            </h2>
            <span className={"state " + r.status}>
              {r.status === "ACTIVE" ? "Active" : "Archived"}
            </span>{" "}
            {view.summaries![i].pinned && <b> · Important notes</b>}
            <p>
              {r.cells
                .slice(1, 3)
                .filter((v) => v !== "—")
                .join(" · ")}
            </p>
            <Appointment s={view.summaries![i]} compact />
            <Facts s={view.summaries![i]} role={role} />
          </article>
        ))}
      </div>
    </>
  );
}

export function Profile({
  view,
  role,
  property,
  booking,
  onNote,
}: {
  view: View;
  role: string;
  property: () => void;
  booking: boolean;
  onNote: () => void;
}) {
  const f = view.fields!,
    s = view.summaries![0],
    active = f.status === "ACTIVE";
  const book = dispatch + "customer=" + s.id;
  const finance = "/admin/finance?customer=" + s.id;
  const billing = useFinance() && !!s.finance;
  const jobs = view.related?.filter((r) => r.area === "jobs") ?? [];
  const nextJob = s.appointment?.jobId;
  const current =
    jobs.find((r) => r.stage === "IN_PROGRESS") ??
    jobs.find((r) => r.id === nextJob && r.stage === "OPEN") ??
    jobs.find((r) => r.stage === "OPEN");
  const recent =
    jobs.find((r) => !r.archived && r.stage === "COMPLETED") ??
    jobs.find((r) => !r.archived && r.stage !== "CANCELLED");
  return (
    <section className="cb-profile" aria-label="Customer overview">
      <small>
        {active
          ? "Active · available for new work"
          : "Archived · history retained, new work unavailable"}
      </small>
      <p>{[f.phone, f.email].filter(Boolean).join(" · ")}</p>
      <Appointment s={s} />
      {active &&
        booking &&
        view.visits
          ?.filter((v) => v.own && v.jobId && canComplete(v.stage))
          .map((v) => (
            <div key={v.id} className="cb-actions">
              <CompleteJob id={v.id} />
              <a href={visitPath(v.id, v.start)}>
                {jobs.find((j) => j.id === v.jobId)?.service} ·{" "}
                {eastern(v.start)} · {v.address}
              </a>
            </div>
          ))}
      <div className="cb-contact">
        {f.phone && (
          <>
            <a href={"tel:" + f.phone}>Call</a>
            <a href={"sms:" + f.phone}>Text</a>
          </>
        )}
        {f.email && <a href={"mailto:" + f.email}>Email</a>}
      </div>
      <div className="cb-actions cb-primary">
        {active && booking && (
          <a className="primary" href={book}>
            + Book Job
          </a>
        )}
        {active && (
          <button className="plain" type="button" onClick={onNote}>
            + Add Note
          </button>
        )}
        <details>
          <summary>More</summary>
          <div className="cb-more">
            {active && (
              <button type="button" className="plain" onClick={property}>
                New Property
              </button>
            )}
            {active && booking && recent && (
              <a href={dispatch + "repeat=" + recent.id}>
                Book Again · {recent.service}
              </a>
            )}
            {active && current && (
              <a href={dispatch + "filter=" + current.id}>
                Add visit · {current.service}
              </a>
            )}
            {["jobs", "properties", "leads"].map(
              (area) =>
                view.related?.some((r) => r.area === area) && (
                  <a key={area} href={"#customer-" + area}>
                    {readable(area)}
                  </a>
                ),
            )}
            <a href="#customer-visits">Visits</a>
            {billing && (
              <>
                <strong>Finances</strong>
                {active && (
                  <>
                    <a href={finance + "&new=estimate"}>New Estimate</a>
                    <a href={finance + "&new=invoice"}>New Invoice</a>
                  </>
                )}
                <a href={finance + "&tab=Receivables"}>Record Payment</a>
                {["Estimates", "Invoices", "Payments", "Receipts"].map(
                  (tab) => (
                    <a key={tab} href={finance + "&tab=" + tab}>
                      {tab}
                    </a>
                  ),
                )}
              </>
            )}
          </div>
        </details>
      </div>
      <Facts s={s} role={role} current={current} />
    </section>
  );
}

export function RecordLink({
  record: r,
  booking,
  customer,
}: {
  record: RelatedRecord;
  booking: boolean;
  customer?: string;
}) {
  const canBook = booking && !r.archived;
  return (
    <div className="cb-record">
      <a className="related" href={"/admin/crm/" + r.area + "/" + r.id}>
        {customer
          ? ""
          : r.area === "jobs"
            ? "Job · "
            : r.area === "leads"
              ? "Lead · "
              : ""}
        {r.label}
        {r.area === "properties" && r.archived ? " · Archived" : ""} ↗
      </a>
      {canBook && r.area === "jobs" && (
        <div className="cb-actions">
          {(r.stage === "OPEN" || r.stage === "IN_PROGRESS") && (
            <a href={dispatch + "filter=" + r.id}>Add visit</a>
          )}
          {r.stage && r.stage !== "CANCELLED" && (
            <a href={dispatch + "repeat=" + r.id}>Book Again</a>
          )}
        </div>
      )}
      {canBook && customer && r.area === "properties" && (
        <div className="cb-actions">
          <a href={dispatch + "customer=" + customer + "&property=" + r.id}>
            Book here
          </a>
        </div>
      )}
    </div>
  );
}

export function Related({ view, booking }: { view: View; booking: boolean }) {
  return (
    <section className="sheet">
      {["jobs", "properties", "leads"].map((area) => {
        const records = view.related?.filter((r) => r.area === area);
        return (
          !!records?.length && (
            <div key={area} id={"customer-" + area}>
              <h2>{readable(area)}</h2>
              {records.map((r) => (
                <RecordLink
                  key={r.id}
                  record={r}
                  customer={view.summaries![0].id}
                  booking={booking}
                />
              ))}
            </div>
          )
        );
      })}
      <h2 id="customer-visits">Visits</h2>
      {!view.visits?.length && <p>No visits yet.</p>}
      {view.visits?.map((v) => (
        <a key={v.id} className="related" href={visitPath(v.id, v.start)}>
          Scheduled {eastern(v.start)} · {readable(v.stage)} · {v.address}
          {v.stage === "COMPLETED" &&
            " · Service date " + (v.serviceDate || "not recorded")}{" "}
          ↗
        </a>
      ))}
    </section>
  );
}
