function PersonRow({ p, sub, on, end }) {
  return (
    <button className="line action" onClick={() => go(on)}>
      <Av p={p} />
      <div>
        <strong>{name(p)}</strong>
        <small>{sub}</small>
      </div>
      <small className="push">{end}</small>
      <I n="right" s={16} />
    </button>
  );
}
const matches = (x, q) =>
  !q ||
  JSON.stringify(x).toLowerCase().includes(q.toLowerCase()) ||
  (/^[+()\d .-]+$/.test(q) &&
    digits(q).length >= 3 &&
    JSON.stringify(x)
      .split('"')
      .some((v) => digits(v).includes(digits(q).replace(/^1(?=\d{10}$)/, ""))));
function Leads({ mode = "All" }) {
  const [q, Q] = useState(""),
    [sort, S] = useState("Newest"),
    [board, T] = useState(false);
  const tasks = ["Due", "Follow-ups"].includes(mode);
  let rows = D.leads.filter(
    (l) =>
      matches(l, q) &&
      (mode === "All" ||
        l.stage === mode ||
        (mode === "Missing" && alerts()[2][1].includes(l))),
  );
  if (sort === "Customer")
    rows.sort((a, b) => name(a.person).localeCompare(name(b.person)));
  if (sort === "Oldest") rows.reverse();
  return (
    <>
      <Title title="Leads" sub="Track requests from first call to booking.">
        <B tone="primary" icon="plus" on={() => show("New Lead")}>
          New lead
        </B>
      </Title>
      <Tabs
        items={[
          "All",
          "New",
          "Attempted",
          "Contacted",
          "Follow-ups",
          "Due",
          "Missing",
          "Estimate sent",
          "Qualified",
          "Awaiting scheduling",
          "Booked",
          "Cancelled",
          "Lost",
        ]}
        active={mode}
        set={(v) => go("leads/" + v)}
      />
      <Card>
        <div className="toolbar">
          <Field
            l="Search"
            val={q}
            set={Q}
            type="search"
            placeholder="Name, phone, service…"
          />
          {!tasks && (
            <>
              <Field
                l="Sort by"
                val={sort}
                set={S}
                opts={["Newest", "Oldest", "Customer"]}
              />
              <B icon={board ? "list" : "board"} on={() => T(!board)}>
                {board ? "List" : "Pipeline"}
              </B>
            </>
          )}
          <B
            on={() => {
              Q("");
              S("Newest");
              go("leads/All");
            }}
          >
            Clear filters
          </B>
        </div>
        {tasks ? (
          <TaskList q={q} dueOnly={mode === "Due"} />
        ) : !rows.length ? (
          <Empty>No matching leads. Clear filters or create a lead.</Empty>
        ) : board ? (
          <div className="board">
            {[
              "New",
              "Attempted",
              "Contacted",
              "Estimate sent",
              "Qualified",
              "Awaiting scheduling",
              "Booked",
              "Cancelled",
              "Lost",
            ].map((s) => (
              <section key={s}>
                <Tag v={s} />
                {rows
                  .filter((l) => l.stage === s)
                  .map((l) => (
                    <button key={l.id} onClick={() => go("leads/" + l.id)}>
                      <strong>{name(l.person)}</strong>
                      <small>{services(job(l.job) || l)}</small>
                      <small>
                        {l.site.city} {l.site.zip}
                      </small>
                    </button>
                  ))}
              </section>
            ))}
          </div>
        ) : (
          rows.map((l) => (
            <div className="leadrow" key={l.id}>
              <button className="line" onClick={() => go("leads/" + l.id)}>
                <Av p={l.person} />
                <div>
                  <strong>{name(l.person)}</strong>
                  <small>
                    {l.id} · {l.source}
                  </small>
                  <small>{stamp(l.created)}</small>
                </div>
              </button>
              <div>
                {services(job(l.job) || l)}
                <small>
                  {l.site.city} {l.site.zip}
                </small>
              </div>
              <div>
                <Tag v={l.stage} />
                <small>{l.rep}</small>
              </div>
              <div>
                <small>Last · {stamp(l.last)}</small>
                <small>
                  Next · {stamp(callbacks().find((t) => t.lead === l.id)?.due)}
                </small>
              </div>
              <B
                icon="phone"
                title="Log contact"
                on={() => show("Log Contact", l.id)}
              />
            </div>
          ))
        )}
      </Card>
    </>
  );
}
function TaskList({ q = "", dueOnly = false, l = null }) {
  const rows = [...callbacks(), ...D.tasks.filter((x) => !pending(x))].filter(
    (x) =>
      (!l || x.lead === l.id) &&
      (!dueOnly || (pending(x) && x.due <= et())) &&
      matches(x, q),
  );
  return rows.length ? (
    rows.map((x) => (
      <div key={x.id} className="between item">
        <div>
          {link(x.title, "leads/" + x.lead)}
          <small>
            {stamp(x.due)} · {x.rep}
          </small>
        </div>
        <Tag v={taskState(x)} />
        {pending(x) && (
          <div className="row">
            {link("Reschedule", () => show("Reminder", x.lead, x.id))}
            {["Complete", "Snooze", "Cancel"].map((n) => (
              <B
                key={n}
                on={() => {
                  x.status =
                    n === "Complete"
                      ? "Completed"
                      : n === "Cancel"
                        ? "Cancelled"
                        : "Snoozed";
                  if (n === "Snooze") x.due = et(now() + 3600000);
                  log(lead(x.lead), x.title + " · " + x.status);
                  persist("Reminder " + x.status.toLowerCase());
                }}
              >
                {n}
              </B>
            ))}
          </div>
        )}
      </div>
    ))
  ) : (
    <Empty>No matching reminders.</Empty>
  );
}
function Timeline({ list }) {
  return list.length ? (
    list.map((e, i) => (
      <div className="item" key={i}>
        <small>
          {stamp(e.at)} {e.actor}
        </small>
        {e.text}
      </div>
    ))
  ) : (
    <Empty>No activity yet.</Empty>
  );
}
function Lead({ l }) {
  const t = callbacks().find((x) => x.lead === l.id),
    j = job(l.job),
    v = j && live(j),
    p = l.person;
  return (
    <>
      {link("All leads", "leads", "left")}
      <Title
        title={name(p)}
        sub={l.id + " · " + l.source + " · " + stamp(l.created)}
      >
        <Tag v={l.stage} />
        {!j && <B on={() => show("Edit Lead", l.id)}>Edit</B>}
        {j ? (
          <B tone="primary" on={"jobs/" + j.id}>
            View job
          </B>
        ) : l.stage === "Lost" ? (
          <B
            on={() => {
              l.stage = "New";
              l.reason = "";
              log(l, "Lead reopened");
              persist("Reopened");
            }}
          >
            Reopen
          </B>
        ) : (
          <B tone="primary" icon="Calendar" on={"booking/" + l.id}>
            Book job
          </B>
        )}
      </Title>
      <div className="cols">
        <div className="stack">
          <Card title={services(j || l)}>
            <p>Original requested services · {l.original.service}</p>
            {j && (
              <>
                <p>
                  {j.status === "Cancelled"
                    ? "Cancelled job services"
                    : "Current confirmed job services"}{" "}
                  · {scope(j)}
                </p>
                <p>
                  Final performed services ·{" "}
                  {j.performed ||
                    (j.status === "Awaiting review"
                      ? "Pending approval"
                      : visits(j).some((s) => s.status === "Completed")
                        ? "See completed visits"
                        : "None recorded")}
                </p>
                <Tag v={j.status} />
                {!v && j.status === "Unscheduled" && (
                  <p>No appointment scheduled</p>
                )}
              </>
            )}
            {!j && !["Lost", "Qualified"].includes(l.stage) && (
              <B
                on={() => {
                  l.qualified = true;
                  l.stage = "Qualified";
                  log(l, "Lead qualified");
                  persist("Lead qualified");
                }}
              >
                Qualify lead
              </B>
            )}
            <h3>
              {p.phone} {p.email}
            </h3>
            <div className="row">
              {["Call", "Text", "Email", "Log Contact"].map((x, i) => (
                <B
                  key={x}
                  icon={["phone", "sms", "mail", "list"][i]}
                  on={() =>
                    show(
                      "Log Contact",
                      l.id,
                      ["Phone Call", "SMS", "Email", "Phone Call"][i],
                    )
                  }
                >
                  {x}
                </B>
              ))}
            </div>
            <div className="item">
              <h3>Service address</h3>
              <Tag v={"Address · " + siteState(l.site)} />
              <p>{address(l.site)} · CT, MA & RI · $0 travel</p>
              <p>
                {[
                  l.site.kind,
                  +l.site.ft
                    ? Number(l.site.ft).toLocaleString("en-US") + " sq ft"
                    : "Size unknown",
                  l.site.hvac ? l.site.hvac + " HVAC" : "HVAC unknown",
                  l.site.floors && l.site.floors + " floors",
                  l.site.access,
                  l.site.info,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {!j &&
                link("Edit address & services", () => show("Edit Lead", l.id))}
            </div>
            {v && (
              <B on={() => show("Appointment", v.id)}>
                {date(v.date)} · {span(v)} · {v.worker || "Unassigned"}
              </B>
            )}
            {j ? (
              <div className="quote">Job total · {usd(j.total)}</div>
            ) : (
              <Quote l={l} />
            )}
            {!j && l.stage !== "Lost" && (
              <div className="row">
                <B on={() => show("Estimate", l.id)}>Create estimate</B>
                {link("Mark lost", () => show("Mark lost", l.id))}
              </div>
            )}
          </Card>
          <Card
            title="Activity timeline"
            action={link("Add note", () => show("Note", l.id), "plus")}
          >
            <Timeline list={l.history} />
            <details>
              <summary>Original submission</summary>
              <p>
                {name(l.original.person)} · {l.original.person.phone}{" "}
                {l.original.person.email}
              </p>
              {l.original.service} · {address(l.original.site)}
            </details>
          </Card>
        </div>
        <div className="stack">
          <Card title="Follow-up">
            <p>Responsible · {l.rep}</p>
            <p>Last contact · {stamp(l.last)}</p>
            <p>Next · {stamp(t?.due)}</p>
            <B icon="time" on={() => show("Reminder", l.id)}>
              Schedule follow-up
            </B>
            <TaskList l={l} />
          </Card>
          <Card title="Related records">
            {l.cust ? (
              link(name(customer(l.cust).person), "customers/" + l.cust)
            ) : (
              <Matches
                x={l}
                patch={(p) => {
                  Object.assign(l, p);
                  log(l, "Linked customer");
                  persist("Customer linked");
                }}
              />
            )}
            {j && link(j.id, "jobs/" + j.id)}
            <Docs rows={D.docs.filter((x) => x.lead === l.id)} />
          </Card>
        </div>
      </div>
    </>
  );
}
