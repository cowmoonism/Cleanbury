function Customers({ c }) {
  const [q, Q] = useState("");
  if (!c)
    return (
      <>
        <Title title="Customers">
          <B tone="primary" icon="plus" on={() => show("New Customer")}>
            New customer
          </B>
        </Title>
        <Card>
          <Field
            l="Search customers and properties"
            val={q}
            set={Q}
            type="search"
          />
          {D.customers
            .filter((c) => matches(c, q))
            .map((c) => (
              <PersonRow
                key={c.id}
                p={c.person}
                on={"customers/" + c.id}
                sub={c.person.phone + " · " + c.person.email}
                end={c.sites.length + " properties"}
              />
            ))}
        </Card>
      </>
    );
  const ds = D.docs.filter((d) => d.cust === c.id),
    js = D.jobs.filter((j) => j.cust === c.id),
    ls = D.leads.filter((l) => l.cust === c.id);
  return (
    <>
      <Title
        title={name(c.person)}
        sub={c.person.phone + " · " + c.person.email}
      >
        <B on={() => show("Edit customer", c.id)}>Edit</B>
        <B tone="primary" on={() => show("New Lead", c.id)}>
          New lead
        </B>
      </Title>
      <div className="cols">
        <div className="stack">
          <Card
            title="Properties"
            action={link("Add property", () => show("Property", c.id), "plus")}
          >
            {c.sites.map((p) => (
              <div className="item" key={p.id}>
                {address(p)} · {siteState(p)}
                <small>
                  {p.kind} · {p.ft || "Unknown"} sq ft · {p.hvac || "Unknown"}{" "}
                  HVAC
                </small>
              </div>
            ))}
          </Card>
          <Card title="Service history">
            <JobList rows={js} />
            <details>
              <summary>Visit history</summary>
              {js
                .flatMap((j) => visits(j))
                .map((v) => (
                  <div className="item" key={v.id}>
                    {link(date(v.date, "num") + " · " + span(v), () =>
                      show("Appointment", v.id),
                    )}{" "}
                    <Tag v={v.status} />
                  </div>
                ))}
            </details>
            <p>
              30-day workmanship warranty for eligible services. Review service
              history before suggesting annual maintenance.
            </p>
          </Card>
          <Card
            title="Communications & notes"
            action={link("Add note", () => show("Note", c.id))}
          >
            <Timeline
              list={[...c.notes, ...ls.flatMap((l) => l.history)].sort((a, b) =>
                b.at.localeCompare(a.at),
              )}
            />
          </Card>
        </div>
        <div className="stack">
          <Card title="Customer since">
            <h3>
              {date(c.since, "num")} · {c.source}
            </h3>
            <p>
              Total paid {usd(sum(ds, (d) => sum(d.events, (e) => e.amount)))} ·
              Outstanding{" "}
              {usd(
                sum(
                  ds.filter((d) => d.kind === "Invoice"),
                  balance,
                ),
              )}
            </p>
          </Card>
          <Card title="Documents & payments">
            <Docs rows={ds} />
          </Card>
        </div>
      </div>
    </>
  );
}
