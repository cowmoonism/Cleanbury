function refundable(f, id) {
  return f.events
    .filter((e) => e.id === id || e.against === id)
    .reduce((s, e) => s + e.amount, 0);
}
function InvoiceSummary({ f }) {
  return (
    <>
      <Tag v={paidState(f)} />
      <h3>Invoice lines</h3>
      {f.lines.map((l, i) => (
        <div key={i} className="item">
          <b>{l.title}</b>
          {l.extra && <small>Approved extra work</small>}
          <p>
            {l.qty} × {usd(l.unit)} · {usd(l.qty * l.unit)}
          </p>
        </div>
      ))}
      {[
        ["Subtotal", f.subtotal],
        ["Discount", -f.discount],
        ["Total", f.amount],
        ["Credits", -credited(f)],
        ["Amount paid (net)", received(f)],
      ].map(([t, n]) => (
        <div key={t} className="between">
          <span>{t}</span>
          <b>{usd(n)}</b>
        </div>
      ))}
      <div className="quote">Balance {usd(balance(f))}</div>
    </>
  );
}
function Docs({ rows }) {
  return rows.length ? (
    rows.map((d) => (
      <button
        className="line action"
        key={d.id}
        onClick={() => show("Document", d.id)}
      >
        <div>
          <strong>
            {d.id} · {usd(d.amount)}
          </strong>
          <small>
            {d.title} · {date(d.on)} · {name(who(d))}
          </small>
        </div>
        <Tag
          v={d.kind === "Invoice" ? d.status + " · " + paidState(d) : d.status}
        />
      </button>
    ))
  ) : (
    <Empty>No documents.</Empty>
  );
}
function Finances({ mode = "Overview" }) {
  const inv = invoices(),
    events = paymentEvents(),
    est = D.docs.filter((d) => d.kind === "Estimate");
  return (
    <>
      <Title
        title="Finances"
        sub="Simulation only · No payment processor, tax or delivery"
      >
        <B on={() => show("Estimate")}>New estimate</B>
        <B tone="primary" on={() => show("Invoice")}>
          New invoice
        </B>
      </Title>
      <Tabs
        items={[
          "Overview",
          "Estimates",
          "Invoices",
          "Outstanding",
          "Payments",
          "Today",
        ]}
        active={mode}
        set={(n) => go("finances/" + n)}
      />
      <div className="metrics">
        {[
          [
            "Proposed",
            sum(
              est.filter((d) => d.status === "Proposed"),
              (d) => d.amount,
            ),
            "Estimates",
          ],
          [
            "Invoiced",
            sum(
              inv.filter((f) => f.status === "Issued"),
              (d) => d.amount,
            ),
            "Invoices",
          ],
          [
            "Received",
            sum(
              events.filter((e) => e.amount > 0),
              (e) => e.amount,
            ),
            "Payments",
          ],
          [
            "Refunded",
            -sum(
              events.filter((e) => e.amount < 0),
              (e) => e.amount,
            ),
            "Payments",
          ],
          ["Outstanding", sum(due(), balance), "Outstanding"],
          ["Net receipts", sum(events, (e) => e.amount), "Payments"],
        ].map(([s, n, m]) => (
          <button
            className="metric"
            key={s}
            onClick={() => go("finances/" + m)}
          >
            {s}
            <strong>{usd(n)}</strong>
          </button>
        ))}
      </div>
      <Card title={mode}>
        {["Payments", "Today"].includes(mode) ? (
          (mode === "Today" ? dayPay() : events).map((e, i) => (
            <div className="between item" key={i}>
              {link(e.doc + " · " + e.id, () => show("Document", e.doc))}
              {date(e.on)} · {e.method}
              <strong>{usd(e.amount)}</strong>
            </div>
          ))
        ) : (
          <Docs
            rows={
              mode === "Estimates"
                ? est
                : mode === "Outstanding"
                  ? due()
                  : mode === "Invoices"
                    ? inv
                    : D.docs
            }
          />
        )}
      </Card>
    </>
  );
}
