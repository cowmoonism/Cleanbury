import { allowed, type View } from "./shared.ts";
import type { Summary } from "./notes.ts";
import { eastern, visitPath } from "./timeline.tsx";

function Facts({ s, role }: { s: Summary; role: string }) {
  return (
    <>
      <p>{s.address || "No active service location"}</p>
      <div className="cb-service">{s.service.join(" · ")}</div>
      <div className="cb-facts">
        <div>
          <small>Properties{allowed(role, "jobs") ? " / Jobs" : ""}</small>
          <strong>
            {s.properties}
            {allowed(role, "jobs") ? " / " + s.jobs : ""}
          </strong>
        </div>
        <div>
          <small>Last service</small>
          {eastern(s.last)}
        </div>
        <div>
          <small>Next visit</small>
          {eastern(s.next)}
        </div>
        {s.finance && (
          <>
            <div>
              <small>Outstanding</small>
              <b>{s.finance.balance}</b> · {s.finance.status}
            </div>
            <div>
              <small>Net payments received</small>
              {s.finance.received}
            </div>
          </>
        )}
      </div>
    </>
  );
}
export function Cards({ view, role }: { view: View; role: string }) {
  return (
    <>
      <p className="cb-legend">
        Active records are available for new work. Archived records are kept for
        history. New customers have no completed service yet.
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
}: {
  view: View;
  role: string;
  property: () => void;
}) {
  const f = view.fields!,
    s = view.summaries![0],
    active = f.status === "ACTIVE";
  const book = "/admin/crm/dispatch?customer=" + s.id;
  const finance = "/admin/finance?customer=" + s.id;
  return (
    <section className="cb-profile">
      <h2>Overview</h2>
      <small>
        {active
          ? "Active — customer record is available for new work."
          : "Archived — customer record is retained for history and excluded from normal active workflows."}
      </small>
      <p>{[f.phone, f.email].filter(Boolean).join(" · ")}</p>
      <Facts s={s} role={role} />
      <div className="cb-actions">
        {f.phone && (
          <>
            <a href={"tel:" + f.phone}>Call</a>
            <a href={"sms:" + f.phone}>Text</a>
          </>
        )}
        <a href="#notes">Notes &amp; Activity</a>
        {active && (
          <>
            <a href="#new-note">Add Note</a>
            <button type="button" onClick={property}>
              New Property
            </button>
            {role === "OWNER" && (
              <>
                <a className="primary" href={book}>
                  New Job
                </a>
                <a href={book}>Book Visit</a>
                <a href={finance + "&new=estimate"}>New Estimate</a>
                <a href={finance + "&new=invoice"}>New Invoice</a>
              </>
            )}
          </>
        )}
        {s.finance && <a href={finance + "&tab=Receivables"}>Record Payment</a>}
      </div>
      <div className="cb-actions">
        {["properties", "jobs", "leads"].map(
          (area) =>
            view.related?.some((r) => r.area === area) && (
              <a href={"#customer-" + area} key={area}>
                {area.charAt(0).toUpperCase() + area.slice(1)}
              </a>
            ),
        )}
        <a href="#customer-visits">Visits</a>
        {s.finance &&
          ["Estimates", "Invoices", "Payments", "Receipts"].map((tab) => (
            <a key={tab} href={finance + "&tab=" + tab}>
              {tab}
            </a>
          ))}
      </div>
    </section>
  );
}
export function Related({ view }: { view: View }) {
  return (
    <section className="sheet">
      {["properties", "jobs", "leads"].map((area) => {
        const records = view.related?.filter((r) => r.area === area);
        return (
          !!records?.length && (
            <div key={area} id={"customer-" + area}>
              <h2>{area.charAt(0).toUpperCase() + area.slice(1)}</h2>
              {records.map((r) => (
                <a
                  className="related"
                  key={r.id}
                  href={"/admin/crm/" + area + "/" + r.id}
                >
                  {r.label} ↗
                </a>
              ))}
            </div>
          )
        );
      })}
      <h2 id="customer-visits">Visits</h2>
      {!view.visits?.length && <p>No visits yet.</p>}
      {view.visits?.map((v) => (
        <a key={v.id} className="related" href={visitPath(v.id, v.start)}>
          {eastern(v.start)} · {v.stage.replaceAll("_", " ")} · {v.address} ↗
        </a>
      ))}
    </section>
  );
}
