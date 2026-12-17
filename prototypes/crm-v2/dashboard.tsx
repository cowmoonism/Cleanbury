function paymentEvents() {
  return invoices().flatMap((x) => x.events.map((e) => ({ ...e, doc: x.id })));
}
const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
const dayPay = () =>
  paymentEvents().filter((e) => e.on === day() && e.amount > 0);
function alerts() {
  const fresh = D.leads.filter((x) => x.stage === "New"),
    over = callbacks().filter((r) => r.due <= et()),
    miss = D.leads.filter(
      (l) => !["Booked", "Lost"].includes(l.stage) && !complete(l.site),
    );
  return [
    ["New leads", fresh, "leads/New", "Leads", "blue"],
    ["Follow-ups due", over, "leads/Due", "time", "amber"],
    ["Missing addresses", miss, "leads/Missing", "pin", "red"],
    [
      "Unconfirmed visits",
      D.visits.filter((v) => v.status === "Unconfirmed"),
      "calendar/unconfirmed",
      "Calendar",
      "purple",
    ],
    [
      "Schedule conflicts",
      D.visits.filter((v) => !closed(v) && collides(v)),
      "calendar/conflicts",
      "alert",
      "red",
    ],
    [
      "Work to review",
      D.jobs.filter((j) => j.status === "Awaiting review"),
      "jobs/Review",
      "Jobs",
      "purple",
    ],
    [
      "Outstanding invoices",
      due(),
      "finances/Outstanding",
      "Finances",
      "amber",
    ],
    [
      "Failed notifications",
      D.notices.filter((n) => n.failed),
      () => show("Notifications"),
      "bell",
      "red",
    ],
  ];
}
function Schedule({ list, empty = "No appointments in this view." }) {
  return !list.length ? (
    <Empty>{empty}</Empty>
  ) : (
    <div>
      {list.map((v) => {
        const j = job(v.job);
        return (
          <button
            key={v.id}
            className="slot"
            onClick={() => show("Appointment", v.id)}
          >
            <span>
              {clock(v.time)}
              <small>{clock(v.time + v.duration)}</small>
            </span>
            <span
              className={
                "stripe " + (v.status === "In progress" ? "active" : "")
              }
            />
            <div>
              <strong>{name(who(j))}</strong>
              <small>{scope(j)}</small>
              <small>
                {j.site.city} · {v.worker || "Unassigned"}
              </small>
            </div>
            <Tag v={v.status} />
            <I n="right" s={16} />
          </button>
        );
      })}
    </div>
  );
}
function MapArt() {
  return (
    <svg
      viewBox="0 0 320 102"
      className="map"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="320" height="102" fill="#e5eee5" />
      <path
        d="M0 35L60 7l27 56-63 34ZM241 0l-30 36 84 53 25-9V0"
        fill="#c6e2c9"
      />
      <path
        d="M-10 10Q80 111 150 60T340 70"
        fill="none"
        stroke="#b1dbdf"
        strokeWidth="13"
      />
      <path
        d="M18 131L100 -30M-20 50L88 99 290 2M0 10l185 78 42 26M104 0l80 124M275 111l42-120M212-20l-47 125M242 0l76 46M200 67l103 39"
        fill="none"
        stroke="white"
        strokeWidth="5"
      />
      <path
        d="M60 65l27 33 105-51 21 9"
        stroke="#247855"
        strokeWidth="4"
        fill="none"
      />
      <circle
        cx="60"
        cy="65"
        r="6"
        fill="#217651"
        stroke="white"
        strokeWidth="3"
      />
      <path
        d="M213 60q-18-18-18-29a18 18 0 1 1 36 0q0 11-18 29"
        fill="#11533c"
      />
      <circle cx="213" cy="31" r="7" fill="white" />
    </svg>
  );
}
function Home({ field = false }) {
  const vs = days(),
    a = alerts(),
    next = visible()
      .filter(
        (v) =>
          v.worker === (staff() ? tech : owner) &&
          v.status === "Scheduled" &&
          future(v),
      )
      .sort(orderVisits)[0],
    active = activeVisit(staff() ? tech : owner),
    j = next && job(next.job);
  return (
    <>
      <Title
        title={field ? "My Day" : "Today’s overview"}
        sub={date(workday(), "long") + " · Eastern time"}
      >
        {!staff() && (
          <>
            <B icon="Leads" on={() => show("New Lead")}>
              New lead
            </B>
            <B icon="Calendar" tone="primary" on="booking">
              Book job
            </B>
          </>
        )}
      </Title>
      {!field && (
        <div className="metrics">
          {[
            ["New leads", a[0][1].length, "Leads", "blue", "leads/New"],
            ["Follow-ups due", a[1][1].length, "time", "amber", "leads/Due"],
            [
              "Today’s jobs",
              new Set(vs.map((v) => v.job)).size,
              "Jobs",
              "purple",
              "jobs/Today",
            ],
            [
              "Outstanding",
              usd(sum(due(), balance)),
              "Finances",
              "red",
              "finances/Outstanding",
            ],
            [
              "Received today",
              usd(sum(dayPay(), (e) => e.amount)),
              "money",
              "green",
              "finances/Today",
            ],
            [
              "Scheduled value",
              usd(sum([...new Set(vs.map((v) => v.job))], (k) => job(k).total)),
              "Calendar",
              "teal",
              "jobs/Today",
            ],
          ].map(([k, v, i, c, to]) => (
            <button className="metric" key={k} onClick={() => go(to)}>
              <span className={"tile " + c}>
                <I n={i} />
              </span>
              <span>{k}</span>
              <strong>{v}</strong>
            </button>
          ))}
        </div>
      )}
      <div className="cols">
        <div className="stack">
          {active && (
            <Card title="Current active job" cls="current">
              <h3>
                {name(who(job(active.job)))} · {services(job(active.job))}
              </h3>
              <B tone="primary" on={"jobs/" + active.job}>
                Resume active job
              </B>
            </Card>
          )}
          {visible().some(overdue) && (
            <Card title="Overdue appointments">
              {visible()
                .filter(overdue)
                .map((v) => (
                  <div key={v.id} className="warn">
                    {link(
                      name(who(job(v.job))) +
                        " · " +
                        date(v.date) +
                        " " +
                        span(v),
                      () => show("Appointment", v.id),
                    )}
                  </div>
                ))}
            </Card>
          )}
          <Card
            title={field ? "My route" : "Today’s schedule"}
            action={link("Calendar", "calendar", "Calendar")}
          >
            <Schedule list={vs} />
          </Card>
          {!staff() && (
            <Card
              title="New leads"
              action={link("View all", "leads/New", "arrow")}
            >
              {D.leads
                .filter((l) => l.stage === "New")
                .slice(0, 4)
                .map((l) => (
                  <PersonRow
                    key={l.id}
                    p={l.person}
                    sub={services(job(l.job) || l) + " · " + l.site.zip}
                    on={"leads/" + l.id}
                    end={stamp(l.created)}
                  />
                ))}
            </Card>
          )}
          {!staff() && (
            <Card
              title="Jobs awaiting scheduling"
              action={link("View all", "jobs/Unscheduled")}
            >
              <JobList
                rows={D.jobs
                  .filter((j) => j.status === "Unscheduled")
                  .slice(0, 4)}
              />
            </Card>
          )}
          {!staff() && callbacks().length > 0 && (
            <Card
              title="Follow-ups"
              action={link("View all", "leads/Follow-ups", "arrow")}
            >
              {callbacks()
                .slice(0, 5)
                .map((r) => (
                  <PersonRow
                    key={r.id}
                    p={lead(r.lead).person}
                    sub={r.title + " · " + stamp(r.due)}
                    end={<Tag v={taskState(r)} />}
                    on={"leads/" + r.lead}
                  />
                ))}
            </Card>
          )}
        </div>
        <div className="stack topnext">
          {!j && (
            <Card title="Next appointment">
              <Empty>No upcoming confirmed visits.</Empty>
            </Card>
          )}
          {j && (
            <Card
              title="Next appointment"
              cls="next"
              action={<Tag v={next.status} />}
            >
              <MapArt />
              <div className="between">
                <h3>{name(who(j))}</h3>
                {link("Open job", "jobs/" + j.id, "arrow")}
              </div>
              <p>
                {scope(j)} · {next.duration} min
              </p>
              <div className="line">
                <I n="time" />
                {date(next.date)} · {span(next)}
              </div>
              <div className="line">
                <I n="pin" />
                {address(j.site)}
              </div>
              <div className="row">
                <Quick j={j} />
                {next.status === "Scheduled" && next.worker ? (
                  <B tone="primary grow" on={() => start(next)}>
                    Start job
                  </B>
                ) : (
                  <B tone="primary" on={() => show("Appointment", next.id)}>
                    Review appointment
                  </B>
                )}
              </div>
            </Card>
          )}
          {!staff() && (
            <Card title="Needs attention">
              {a
                .filter((x) => x[1].length)
                .map(([n, x, to, ic, c]) => (
                  <button
                    key={n}
                    className="line action"
                    onClick={typeof to === "string" ? () => go(to) : to}
                  >
                    <I n={ic} />
                    {n}
                    <b className={"tag " + c}>{x.length}</b>
                    <I n="right" s={15} />
                  </button>
                ))}
              {!a.some((x) => x[1].length) && <Empty>All caught up.</Empty>}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
