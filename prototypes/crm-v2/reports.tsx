function Reports() {
  const [range, Range] = useState("This month"),
    [from, Fm] = useState(add(day(), -30)),
    [to, To] = useState(day());
  const first = day().slice(0, 8) + "01",
    limits = {
      Today: [day(), day()],
      "This week": [week(day()), add(week(day()), 6)],
      "This month": [first, day()],
      "Last month": [add(first, -1).slice(0, 8) + "01", add(first, -1)],
      Custom: [from, to],
    },
    [a, b] = limits[range],
    within = (d) => d && d.slice(0, 10) >= a && d.slice(0, 10) <= b;
  const leads = D.leads.filter((l) => within(l.created)),
    resp = leads.filter((l) => l.response),
    docs = invoices().filter((x) => x.status === "Issued" && within(x.on)),
    cash = paymentEvents().filter((e) => within(e.on)),
    vs = D.visits.filter((v) => within(v.date) && v.status === "Completed"),
    jobs = D.jobs.filter((j) => j.status === "Completed" && within(j.closedOn)),
    counts = conversion(within);
  const rows = [
    ["Leads", leads.length],
    ...Object.entries(counts),
    [
      "Avg response",
      resp.length
        ? Math.round(
            sum(resp, (l) => instant(l.response) - instant(l.created)) /
              60000 /
              resp.length,
          ) + " min"
        : "—",
    ],
    ["Completed jobs", jobs.length],
    [
      "Average job",
      jobs.length
        ? usd(Math.round(sum(jobs, (j) => j.total) / jobs.length))
        : "—",
    ],
    ["Invoiced revenue", usd(sum(docs, (d) => d.amount))],
    [
      "Gross receipts",
      usd(
        sum(
          cash.filter((e) => e.amount > 0),
          (e) => e.amount,
        ),
      ),
    ],
    ["Net receipts", usd(sum(cash, (e) => e.amount))],
    ["Open invoices", docs.filter((d) => balance(d)).length],
    ["Outstanding", usd(sum(docs, balance))],
    [
      "Repeat customers",
      new Set(
        jobs
          .filter(
            (j) =>
              D.jobs.filter(
                (o) => o.cust === j.cust && o.status === "Completed",
              ).length > 1,
          )
          .map((j) => j.cust),
      ).size,
    ],
    ["Travel estimate", sum(vs, (v) => v.buffer) + " min"],
  ];
  function bars(title, items, group, value, format) {
    const totals = Object.create(null);
    for (const item of items) {
      const k = group(item);
      totals[k] = (totals[k] || 0) + value(item);
    }
    return (
      <Card key={title} title={title}>
        {!items.length && <Empty />}
        {Object.keys(totals)
          .sort((a, b) => totals[b] - totals[a])
          .map((k) => (
            <div className="item" key={k}>
              <div className="between">
                {k}
                <strong>{format(totals[k])}</strong>
              </div>
              <meter
                min="0"
                max={Math.max(1, ...Object.values(totals))}
                value={totals[k]}
                aria-label={k}
              />
            </div>
          ))}
      </Card>
    );
  }
  let business = 0;
  for (let d = a; d && d <= b && business < 10000; d = add(d, 1))
    if (weekday(d)) business++;
  return (
    <>
      <Title
        title="Reports"
        sub="Synthetic data · Invoiced revenue by issue date, cash by transaction date"
      />
      <details>
        <summary>How counts work</summary>
        <p>
          Lead creation defines the cohort. Qualified counts leads ever
          qualified. Conversion counts those ever booked, including later
          cancellations. Jobs use creation or completion date. Appointment
          counts use first confirmation date and current status. Paid jobs have
          an issued invoice in range with positive net receipts and no balance.
        </p>
      </details>
      <Tabs items={Object.keys(limits)} active={range} set={Range} />
      {range === "Custom" && (
        <div className="pair">
          <Field type="date" l="From" val={from} set={Fm} />
          <Field type="date" l="Through" val={to} set={To} />
        </div>
      )}
      {!a || !b || b < a ? (
        <Empty>Choose a valid period.</Empty>
      ) : (
        <>
          <div className="metrics">
            {rows.map(([k, v]) => (
              <div className="metric" key={k}>
                {k}
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="pair">
            {bars(
              "Revenue by scope",
              docs,
              (d) => d.title,
              (d) => d.amount,
              usd,
            )}
            {["state", "zip"].map((k) =>
              bars(
                "Revenue by " + k.toUpperCase(),
                docs,
                (d) => job(d.job).site[k],
                (d) => d.amount,
                usd,
              ),
            )}
            {bars(
              "Lost lead reasons",
              leads.filter((l) => l.stage === "Lost"),
              (l) => l.reason,
              () => 1,
              String,
            )}
            {bars(
              "Technician utilization · 9 hr days",
              vs,
              (v) => v.worker,
              (v) => v.duration,
              (n) =>
                Math.round((n * 100) / (Math.max(business, 1) * 540)) + "%",
            )}
          </div>
        </>
      )}
    </>
  );
}
