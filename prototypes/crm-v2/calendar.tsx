function Calendar({ dateKey, highlight }) {
  const [mode, M] = useState(
      ["unconfirmed", "conflicts"].includes(dateKey) ? "Agenda" : "Day",
    ),
    [date0, A] = useState(/^\d{4}/.test(dateKey) ? dateKey : workday()),
    [w, W] = useState(""),
    [k, K] = useState(""),
    [s, S] = useState(
      dateKey === "unconfirmed"
        ? "Unconfirmed"
        : dateKey === "conflicts"
          ? "Conflicts"
          : "",
    );
  const vs = visible()
    .filter(
      (v) =>
        (!w || v.worker === w || (!v.worker && w === "None")) &&
        (!k || job(v.job).codes.includes(k)) &&
        (!s || s === v.status || (s === "Conflicts" && collides(v))) &&
        (mode !== "My Schedule" || v.worker === (staff() ? tech : owner)),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time);
  const move = (n) =>
    A(
      mode === "Month"
        ? add(date0.slice(0, 8) + "01", n === 1 ? 32 : -1).slice(0, 8) + "01"
        : add(date0, n * (mode === "Week" ? 7 : 1)),
    );
  const at = (d) => vs.filter((v) => v.date === d),
    first =
      mode === "Month"
        ? week(date0.slice(0, 8) + "01")
        : mode === "Week"
          ? week(date0)
          : date0;
  const pick = (d) => {
    A(d);
    M("Day");
  };
  const event = (v) => (
    <button
      key={v.id}
      className={
        "event " +
        (highlight === v.id ? "highlight " : "") +
        v.status.split(" ")[0]
      }
      onClick={() => show("Appointment", v.id)}
    >
      <b>{span(v)}</b> {name(who(job(v.job)))}
      <small>
        {services(job(v.job))} · {job(v.job).site.city}
      </small>
      <small>
        {v.worker || "Unassigned"} · {v.status} · {v.duration} + {v.buffer} min
      </small>
    </button>
  );
  const timeline = (d, worker = "") => (
    <div key={d + worker} className="timeline">
      <button onClick={() => pick(d)}>
        {worker || date(d)} ·{" "}
        {at(d).filter((v) => !worker || v.worker === worker).length}
      </button>
      {Array.from({ length: 9 }, (_, i) => {
        const t = 540 + i * 60,
          list = at(d).filter(
            (v) =>
              v.time >= t &&
              v.time < t + 60 &&
              (!worker || v.worker === worker),
          );
        return (
          <div className="hour" key={i}>
            <small>{clock(t)}</small>
            {list.map(event)}
            {!list.length &&
              !staff() &&
              fit({
                date: d,
                time: t,
                duration: 60,
                buffer: 15,
                worker: worker || owner,
              }) && (
                <B
                  tone="free"
                  icon="plus"
                  title={"Book " + date(d) + " " + clock(t)}
                  on={
                    "booking//" +
                    d +
                    "_" +
                    t +
                    "_" +
                    crew().indexOf(worker || owner)
                  }
                />
              )}
          </div>
        );
      })}
    </div>
  );
  return (
    <>
      <Title title="Calendar" sub="Eastern time · Mon–Sat, 9 AM–6 PM">
        {!staff() && (
          <>
            <B on={() => show("Schedule Visit")}>Schedule visit</B>
            <B tone="primary" icon="plus" on="booking">
              Book job
            </B>
          </>
        )}
      </Title>
      <Tabs
        items={[
          "Day",
          "Week",
          "Month",
          "Agenda",
          "My Schedule",
          "Dispatch",
          "Unassigned",
          "Unscheduled",
        ]}
        active={mode}
        set={M}
      />
      <Card>
        <div className="between">
          <div className="row">
            <B icon="left" title="Previous" on={() => move(-1)} />
            <B on={() => A(day())}>Today</B>
            <B icon="right" title="Next" on={() => move(1)} />
            <h2>{date(date0, mode === "Month" ? "month" : "long")}</h2>
          </div>
          <input
            type="date"
            aria-label="Selected date"
            value={date0}
            onChange={(e) => e.target.value && A(e.target.value)}
          />
        </div>
        <div className="toolbar">
          {!staff() && (
            <Field
              l="Technician"
              val={w}
              set={W}
              opts={[
                ["", "All technicians"],
                ...crew(),
                ["None", "Unassigned"],
              ]}
            />
          )}
          <Field
            l="Service"
            val={k}
            set={K}
            opts={[
              ["", "All services"],
              ...Object.keys(catalog).map((k) => [k, label(k)]),
            ]}
          />
          <Field
            l="Status"
            val={s}
            set={S}
            opts={[
              ["", "All statuses"],
              "Scheduled",
              "Unconfirmed",
              "In progress",
              "Awaiting review",
              "Completed",
              "Cancelled",
              "Conflicts",
            ]}
          />
          <B
            on={() => {
              W("");
              S("");
              K("");
            }}
          >
            Clear filters
          </B>
        </div>
        {highlight &&
          visit(highlight)?.date === date0 &&
          vs.some((v) => v.id === highlight) && (
            <div className="quote">
              <small>Selected visit</small>
              {event(visit(highlight))}
            </div>
          )}
        {mode === "Unscheduled" ? (
          <JobList
            rows={D.jobs.filter(
              (j) =>
                !staff() &&
                j.status === "Unscheduled" &&
                (!k || j.codes.includes(k)),
            )}
          />
        ) : mode === "Agenda" || mode === "Unassigned" ? (
          <>
            {[...new Set(vs.map((v) => v.date))]
              .filter((d) => d >= date0 || s)
              .filter(
                (d) => mode !== "Unassigned" || at(d).some((v) => !v.worker),
              )
              .map((d) => (
                <div key={d}>
                  <h3>{date(d)}</h3>
                  <Schedule
                    list={at(d).filter((v) => mode === "Agenda" || !v.worker)}
                  />
                </div>
              ))}
            {!vs.some(
              (v) => (v.date >= date0 || s) && (mode === "Agenda" || !v.worker),
            ) && <Empty />}
          </>
        ) : mode === "Month" ? (
          <div className="month">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length: 42 }, (_, i) => {
              const d = add(first, i);
              return (
                <button
                  key={i}
                  className={
                    d === date0
                      ? "focusday"
                      : d.slice(5, 7) !== date0.slice(5, 7)
                        ? "muted"
                        : ""
                  }
                  onClick={() => pick(d)}
                >
                  {Number(d.slice(-2))}
                  {at(d).length > 0 && <b>{at(d).length}</b>}
                </button>
              );
            })}
          </div>
        ) : (
          <div className={"grid " + mode}>
            {mode === "Dispatch"
              ? (staff() ? [tech] : crew())
                  .filter((u) => !w || u === w)
                  .map((u) => timeline(date0, u))
              : Array.from({ length: mode === "Week" ? 7 : 1 }, (_, i) =>
                  timeline(add(first, i)),
                )}
          </div>
        )}
      </Card>
      <Card title="Daily route">
        <p>
          Travel estimates are simulated. Internal expenses only · customer
          travel $0
        </p>
        {at(date0)
          .filter((v) => !closed(v))
          .map((v) => (
            <div className="between item" key={v.id}>
              <span>
                {clock(v.time)} · {job(v.job).site.city} · {v.buffer} min
                planned
              </span>
              <small>
                {v.miles || 0} mi · {usd(v.cost || 0)}
              </small>
              <B on={() => show("Route", v.id)} icon="route">
                Navigate
              </B>
            </div>
          ))}
      </Card>
    </>
  );
}
