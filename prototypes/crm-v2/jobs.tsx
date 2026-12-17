const owned = (j) => !staff() || visits(j).length > 0;
function JobList({ rows }) {
  return rows.length ? (
    rows.map((j) => (
      <PersonRow
        key={j.id}
        p={who(j)}
        on={"jobs/" + j.id}
        sub={j.id + " · " + scope(j) + " · " + j.site.city}
        end={<Tag v={j.status} />}
      />
    ))
  ) : (
    <Empty>No jobs in this view.</Empty>
  );
}
function Jobs({ mode = "All" }) {
  const [q, Q] = useState("");
  return (
    <>
      <Title title="Jobs">
        {!staff() && (
          <B tone="primary" on="booking" icon="plus">
            New job
          </B>
        )}
      </Title>
      <Tabs
        items={[
          "All",
          "Today",
          "Unscheduled",
          "Scheduled",
          "In progress",
          "Review",
          "Completed",
          "Cancelled",
        ]}
        active={mode}
        set={(v) => go("jobs/" + v)}
      />
      <Card>
        <Field l="Search jobs" val={q} set={Q} type="search" />
        <JobList
          rows={D.jobs.filter(
            (j) =>
              owned(j) &&
              matches([j.id, who(j), j.site, scope(j)], q) &&
              (mode === "All" ||
                j.status === mode ||
                (mode === "Today" && days().some((v) => v.job === j.id)) ||
                (mode === "Review" && j.status === "Awaiting review") ||
                (mode === "Scheduled" && j.status === "Unconfirmed")),
          )}
        />
      </Card>
    </>
  );
}
function Quick({ j }) {
  const v = live(j);
  return (
    <>
      {v && <B icon="route" title="Navigate" on={() => show("Route", v.id)} />}
      <B
        icon="phone"
        title="Call"
        on={() => show("Log Contact", j.lead, "Phone Call")}
      />
      <B
        icon="sms"
        title="Text"
        on={() => show("Log Contact", j.lead, "SMS")}
      />
    </>
  );
}
function start(v) {
  const j = job(v.job);
  if (
    !j ||
    v !== visit(v.id) ||
    v.status !== "Scheduled" ||
    j.status !== "Scheduled" ||
    !v.worker ||
    !confirmed(j.site) ||
    (staff() && v.worker !== tech)
  )
    return fail("This visit is not available for work.");
  const active = activeVisit(v.worker);
  if (active || v.date !== day() || collides(v))
    return show("Start blocked", v.id, active?.job);
  v.status = j.status = "In progress";
  v.started = et();
  log(j, "Visit started · " + v.worker);
  persist("Visit started", "jobs/" + j.id);
}
function Appointment({ v }) {
  const j = job(v.job);
  return (
    <>
      <h2>{name(who(j))}</h2>
      <Tag v={v.status} />
      <h3>
        {date(v.date, "num")} · {span(v)}
      </h3>
      <p>
        {scope(j)} · {v.duration} min
      </p>
      <p>{address(j.site)}</p>
      <p>
        {v.worker || "Assign a technician"} · {v.buffer} min travel
      </p>
      <p>{v.note}</p>
      <div className="row">
        <B on={"jobs/" + j.id}>View job</B>
        <B on={"calendar/" + v.date + "/" + v.id}>Open calendar</B>
        {pop.type === "Appointment confirmed" && (
          <B on={() => show("Appointment", v.id)}>View appointment</B>
        )}
        <Quick j={j} />
      </div>
      {!staff() && v.status === "Cancelled" && j.status === "Unscheduled" && (
        <B on={() => show("Schedule Visit", j.id)}>
          Reschedule cancelled visit
        </B>
      )}
      {!closed(v) && ["Scheduled", "Unconfirmed"].includes(v.status) && (
        <>
          {!staff() && (
            <>
              <B on={() => show("Schedule Visit", j.id, v.id)}>
                Reschedule / assign technician
              </B>
              {link("Cancel visit", () => show("Cancel visit", v.id))}
            </>
          )}
          {v.worker && v.status === "Scheduled" ? (
            <B tone="primary" on={() => start(v)}>
              Start visit
            </B>
          ) : (
            <p className="warn">
              Assign and confirm this visit in the scheduling form.
            </p>
          )}
        </>
      )}
    </>
  );
}
const jobDoc = (j) =>
  invoices().find((f) => f.job === j.id && f.status !== "Voided");
function Job({ j }) {
  if (!owned(j)) return <Empty>This job is outside your route.</Empty>;
  const v = live(j),
    inv = jobDoc(j),
    finished = j.status === "Completed",
    locked = inv || finished || j.status === "Cancelled",
    active = v?.status === "In progress",
    review = v?.status === "Awaiting review";
  const list = [
    "Confirm access and service location",
    ...j.codes.map((k) => "Record scope · " + label(k)),
    "Inspect work area and document exceptions",
  ];
  const [notes, N] = useState(v?.work || "");
  const [back, R] = useState(false);
  return (
    <>
      {link("All jobs", "jobs", "left")}
      <Title title={name(who(j))} sub={j.id + " · " + scope(j)}>
        <Tag v={j.status} />
        {!staff() && !locked && !v && (
          <B tone="primary" on={() => show("Schedule Visit", j.id)}>
            Schedule visit
          </B>
        )}
      </Title>
      <div className="cols">
        <div className="stack">
          <Card title={v ? date(v.date) + " · " + span(v) : "Service location"}>
            <h3>{address(j.site)}</h3>
            <p>
              {j.site.access} {v?.note}
            </p>
            {v && (
              <p>
                {v.worker || "Technician needed"} · {v.duration} min ·{" "}
                {v.buffer} min travel
              </p>
            )}
            <div className="row">
              <Quick j={j} />
              {v && !active && !review && (
                <>
                  <B on={() => show("Appointment", v.id)}>Appointment</B>
                  {v.status === "Scheduled" && v.worker && (
                    <B tone="primary" on={() => start(v)}>
                      Start job
                    </B>
                  )}
                </>
              )}
            </div>
          </Card>
          {(active || review) && (
            <Card title={active ? "Field checklist" : "Review submitted work"}>
              {list.map((s, i) => (
                <div key={s}>
                  {active ? (
                    check(s, v.checks?.includes(i), (b) => {
                      v.checks = b
                        ? [...(v.checks || []), i]
                        : v.checks.filter((n) => n !== i);
                      persist("Checklist saved");
                    })
                  ) : (
                    <div className="line">
                      <I n="check" />
                      {s}
                    </div>
                  )}
                </div>
              ))}
              {active ? (
                <>
                  <Field type="area" l="Work performed *" val={notes} set={N} />
                  {check("Return visit required", back, R)}
                  <div className="row">
                    {["Before", "After"].map((n) => (
                      <B
                        key={n}
                        icon="camera"
                        on={() => {
                          v.photos = [...new Set([...(v.photos || []), n])];
                          persist(n + " photo simulated");
                        }}
                      >
                        {n} ·{" "}
                        {v.photos?.includes(n) ? "Added" : "Simulate photo"}
                      </B>
                    ))}
                  </div>
                  <B
                    tone="primary wide sticky"
                    on={() => {
                      if (v.checks?.length !== list.length || !notes.trim())
                        return fail(
                          "Complete every checklist item and describe your work.",
                        );
                      v.status = j.status = "Awaiting review";
                      v.work = notes;
                      v.back = back;
                      v.submitted = v.worker;
                      log(j, "Submitted by " + v.worker + " · " + notes);
                      persist("Work submitted for review");
                    }}
                  >
                    Complete Work
                  </B>
                </>
              ) : (
                <>
                  <p>
                    {v.work} · {v.submitted}
                  </p>
                  <p>
                    {v.back ? "Return requested" : "No return requested"} ·
                    Simulated photos {v.photos?.join(", ") || "none"}
                  </p>
                  {staff() ? (
                    <p>Waiting for Owner review.</p>
                  ) : (
                    <B tone="primary" on={() => show("Approve work", j.id)}>
                      {v.worker === owner
                        ? "Approve My Work"
                        : "Approve technician work"}
                    </B>
                  )}
                </>
              )}
            </Card>
          )}
          <Card title="Scope of work">
            <h3>{scope(j)}</h3>
            {!staff() && <p>Estimated total · {usd(j.total)}</p>}
            {j.extras.map((e) => (
              <div className="item" key={e.id}>
                {e.text} · {!staff() && usd(e.amount)} <Tag v={e.status} />
                {!staff() && !locked && e.status === "Proposed" && (
                  <div className="row">
                    {["Accept", "Decline"].map((n) => (
                      <B
                        key={n}
                        on={() => {
                          e.status = n === "Accept" ? "Accepted" : "Declined";
                          if (n === "Accept") j.total += e.amount;
                          find(D.docs, e.id).status = e.status;
                          log(j, "Customer decision simulated · " + e.status);
                          persist("Estimate " + e.status);
                        }}
                      >
                        {n} · simulate customer
                      </B>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="row">
              {!locked && !review && (
                <>
                  {!staff() && !active && (
                    <>
                      <B on={() => show("Change location", j.id)}>
                        Change location
                      </B>
                      <B on={() => show("Change services", j.id)}>
                        Change services
                      </B>
                    </>
                  )}
                  {staff() ? (
                    <B
                      icon="plus"
                      on={() => show("Field recommendation", j.id)}
                    >
                      Add recommendation
                    </B>
                  ) : (
                    <B icon="plus" on={() => show("Recommendation", j.id)}>
                      Add service / recommendation
                    </B>
                  )}
                </>
              )}
              <B on={() => show("Note", j.id)}>Add note</B>
            </div>
          </Card>
          <Card title="History">
            <Timeline list={j.history} />
          </Card>
        </div>
        <div className="stack">
          <Card title="Visits">
            {visits(j).map((v) => (
              <div key={v.id} className="item">
                {link(date(v.date) + " · " + span(v), () =>
                  show("Appointment", v.id),
                )}{" "}
                <Tag v={v.status} />
              </div>
            ))}
            {!locked && !staff() && !active && !review && (
              <div className="row">
                {!v && visits(j).some((v) => v.status === "Completed") && (
                  <>
                    <B on={() => show("Schedule Visit", j.id)}>
                      Additional visit
                    </B>
                    <B
                      on={() => {
                        if (j.extras.some((e) => e.status === "Proposed"))
                          return fail("Resolve extra work before closing.");
                        j.status = "Completed";
                        j.closedOn = day();
                        j.performed = scope(j);
                        syncStage(j, "Job closed after final visit");
                        log(j, "Job closed");
                        persist("Job completed");
                      }}
                    >
                      Close job
                    </B>
                  </>
                )}
                {link("Cancel job", () => show("Cancel job", j.id))}
              </div>
            )}
            {!staff() &&
              j.status === "Cancelled" &&
              lead(j.lead)?.job === j.id && (
                <div className="stack">
                  <B on={() => show("Schedule Visit", j.id)}>Reschedule</B>
                  <B
                    on={() => {
                      release(j);
                      persist("Returned to pipeline", "leads/" + j.lead);
                    }}
                  >
                    Return lead to active pipeline
                  </B>
                  <B on={() => show("Mark lost", j.lead)}>Mark lost</B>
                </div>
              )}
          </Card>
          {!staff() && (
            <Card
              title="Finances"
              action={<Tag v={inv ? paidState(inv) : "Not invoiced"} />}
            >
              <Docs rows={D.docs.filter((d) => d.job === j.id)} />
              {!inv && finished && (
                <B tone="primary" on={() => show("Invoice", j.id)}>
                  Create invoice
                </B>
              )}
              {!locked && (
                <B on={() => show("Estimate", j.lead)}>New estimate</B>
              )}
            </Card>
          )}
          {finished && (
            <B tone="pale" on="day">
              Next appointment · My Day
            </B>
          )}
        </div>
      </div>
    </>
  );
}
