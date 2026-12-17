function linkCustomer(x, cust) {
  return {
    cust,
    pid: "",
    person: cust ? clone(customer(cust).person) : clone(x.person),
    site: { ...x.site, id: undefined, verified: false, reviewed: false },
  };
}
function PropertyChoice({ x, patch }) {
  const [candidate, set] = useState("");
  const list = customer(x.cust).sites;
  function replace(id) {
    const selected = find(list, id);
    if (!selected && id !== "new") return;
    patch({
      pid: selected?.id || "",
      site: {
        ...(selected ? clone(selected) : blank()),
        verified: false,
        reviewed: false,
      },
      quote: "",
    });
    set("");
  }
  function choose(id) {
    if (!id) {
      set("");
      return;
    }
    if (Object.entries(blank()).some(([k, v]) => x.site[k] !== v)) set(id);
    else replace(id);
  }
  return (
    <div className="stack" key={x.cust}>
      <p>
        Keep current service address or select an existing property. Reconfirm
        before scheduling.
      </p>
      <Field
        l="Property"
        val={candidate || x.pid}
        opts={[
          ["", "Keep current service address"],
          ...list.map((p) => [p.id, address(p)]),
          ["new", "Add new property"],
        ]}
        set={choose}
      />
      {candidate && (
        <div className="warn">
          Replace address and property details? Services stay selected.
          <B on={() => replace(candidate)}>Replace details</B>
          <B on={() => set("")}>Keep current service address</B>
        </div>
      )}
    </div>
  );
}
function Matches({ x, patch }) {
  const matches = D.customers.filter(
    (c) =>
      (x.person.phone && c.person.phone === x.person.phone) ||
      (x.person.email &&
        c.person.email.toLowerCase() === x.person.email.toLowerCase()),
  );
  return (
    <>
      {matches.length > 0 && !x.cust && (
        <div className="warn">
          Possible match. Check identity first.
          {matches.map((c) => (
            <div className="row" key={c.id}>
              {link(name(c.person), "customers/" + c.id)}
              <B on={() => patch(linkCustomer(x, c.id))}>
                Link existing customer
              </B>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function ContactFields({ x, patch }) {
  const edit = (p) => patch({ person: { ...x.person, ...p } });
  return (
    <div className="pair">
      {F(x.person, "first", "First name *", edit, null, "text", {
        autoComplete: "given-name",
      })}
      {F(x.person, "last", "Last name", edit, null, "text", {
        autoComplete: "family-name",
      })}
      {F(x.person, "phone", "Phone", edit, null, "tel", {
        autoComplete: "tel",
        placeholder: "(860) 555-0123",
      })}
      {F(x.person, "email", "Email", edit, null, "email", {
        autoComplete: "email",
      })}
    </div>
  );
}
const validPerson = (p) =>
  p.first.trim() &&
  (p.email || p.phone) &&
  (!p.phone || digits(p.phone).length === 10) &&
  (!p.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email));
function Location({ x, patch, section = "both" }) {
  const p = x.site,
    edit = (q) => {
      let site = { ...p, ...q };
      const moved = changed(p, site);
      if (moved) {
        site.verified = false;
        site.reviewed = false;
      }
      patch({
        site,
        ...(moved && x.pid && { pid: "" }),
        ...(("kind" in q || "ft" in q || "hvac" in q || moved) && {
          quote: "",
        }),
      });
    };
  return (
    <>
      {section !== "property" && (
        <>
          <div className="between">
            <h3>Service address</h3>
            <Tag v={siteState(p)} />
          </div>
          {x.cust && <PropertyChoice key={x.cust} x={x} patch={patch} />}
          <div className="pair">
            {F(p, "street", "Street address", edit)}
            {F(p, "unit", "Apartment / Unit", edit)}
            {F(p, "city", "City", edit)}
            {F(p, "state", "State", edit, ["CT", "MA", "RI"])}
            {F(p, "zip", "ZIP code", edit, null, "text", {
              inputMode: "numeric",
              maxLength: 10,
            })}
          </div>
          {reviewSite(p) && (
            <div className="warn">
              {prefixState(p.zip)
                ? "ZIP may belong to " + prefixState(p.zip) + "."
                : "ZIP is outside the sample directory."}{" "}
              Check the service area with the customer.
              {check("I reviewed this ZIP and state", p.reviewed, (b) =>
                edit({ reviewed: b, verified: false }),
              )}
            </div>
          )}
          {complete(p) && (!reviewSite(p) || p.reviewed) ? (
            check(
              "Confirm Service Address · verified with customer",
              p.verified,
              (v) => edit({ verified: v }),
            )
          ) : (
            <p className="hint">
              Enter street, city, state and ZIP to confirm. Add a unit if
              applicable.
            </p>
          )}
        </>
      )}
      {section !== "address" && (
        <>
          <h3>Property information</h3>
          {x.codes.some((k) => ["duct", "bundle", "deodorize"].includes(k)) && (
            <p>Check square footage and HVAC count for duct pricing.</p>
          )}
          <div className="pair">
            {F(p, "kind", "Property type", edit, [
              "Unknown",
              "Single Family House",
              "Townhouse",
              "Condominium",
              "Apartment",
              "Multi-Family Property",
              "Commercial Property",
              "Other",
            ])}
            {F(p, "ft", "Square footage (sq ft)", edit, null, "number", {
              min: 1,
              placeholder: "Unknown",
            })}
            {F(p, "hvac", "HVAC systems", edit, null, "number", {
              min: 1,
              placeholder: "Unknown",
            })}
            {F(p, "floors", "Floors", edit, null, "number", { min: 1 })}
            {F(p, "access", "Access notes", edit)}
            {F(p, "info", "Additional property information", edit)}
          </div>
        </>
      )}
    </>
  );
}
function Quote({ l }) {
  const p = price(l);
  return (
    <div className="quote">
      <div className="between">
        <strong>
          {p.custom ? "Custom quote required" : "Preliminary estimate"}
        </strong>
        <b>{usd(p.total)}</b>
      </div>
      <small>
        Travel $0 · No mileage surcharge{" "}
        {p.discount > 0 && " · Discount −" + usd(p.discount)}
      </small>
      {l.codes.includes("bundle") && standard(l.site) && (
        <small>Air duct + dryer vent · $319 separately · Save $40</small>
      )}
    </div>
  );
}
function Services({ x, patch, compact = false }) {
  const c = x.codes,
    h = (k) => c.includes(k),
    set = (codes) => patch({ codes, discount: "", quote: "" });
  function toggle(k) {
    if (h(k)) set(c.filter((a) => a !== k));
    else
      set([
        ...c.filter((a) =>
          k === "bundle"
            ? !["duct", "dryer"].includes(a)
            : !["duct", "dryer"].includes(k) || a !== "bundle",
        ),
        k,
      ]);
  }
  const item = (k) => (
    <button
      key={k}
      className="service"
      aria-pressed={h(k)}
      onClick={() => toggle(k)}
    >
      <span>
        {label(k)}
        <small>{priceLabel(k)}</small>
      </span>
      <I n={h(k) ? "check" : "plus"} />
    </button>
  );
  return (
    <>
      {!compact && <h3>Services</h3>}
      <div className="pair">
        {[
          ...new Set([...Object.keys(catalog).slice(0, compact ? 4 : 5), ...c]),
        ].map(item)}
      </div>
      <details>
        <summary>Add Service</summary>
        <div className="pair">
          {Object.keys(catalog)
            .slice(compact ? 4 : 5)
            .filter((k) => !h(k))
            .map(item)}
        </div>
      </details>
      {!residential(x.site) && (
        <p>
          Residential pricing requires a confirmed residential property type.
          Otherwise enter an individual quote.
        </p>
      )}
      {(h("dryer") || h("bundle")) && (
        <Field
          l="Dryer configuration"
          val={x.site.dryer}
          set={(dryer) => patch({ site: { ...x.site, dryer }, quote: "" })}
          opts={["Unknown", "Standard", "Extended / roof access"]}
        />
      )}
      {h("bundle") && (
        <p>
          Standard dryer configuration, up to 1,000 sq ft and one HVAC system.
          No other discounts.
        </p>
      )}
      {h("duct") && h("dryer") && standard(x.site) && (
        <B tone="pale" on={() => toggle("bundle")}>
          Switch to Fresh Home Bundle · Save $40
        </B>
      )}
      {h("deodorize") && (
        <p>Odor control only. Confirm permitted scope before work.</p>
      )}
      {price(x).custom
        ? F(
            x,
            "quote",
            "Individual quote ($) · set manually",
            patch,
            null,
            "number",
            { min: 0.01, step: 0.01 },
          )
        : !h("bundle") &&
          F(x, "discount", "Verified discount · eligible service only", patch, [
            ["", "None"],
            "New customer",
            "Senior",
            "Military / veteran",
          ])}
      <Quote l={x} />
    </>
  );
}
function Editor({ x, patch, short = false, customerOnly = false }) {
  return (
    <>
      <h3>Customer</h3>
      <Field
        l="Customer record"
        val={x.cust}
        opts={[
          ["", "Create new customer"],
          ...D.customers.map((c) => [
            c.id,
            name(c.person) + " · " + c.person.phone,
          ]),
        ]}
        set={(cust) => patch(linkCustomer(x, cust))}
      />
      {x.cust ? (
        <p>
          {name(x.person)} · {x.person.phone} {x.person.email}
        </p>
      ) : (
        <>
          <ContactFields x={x} patch={patch} />
          <Matches x={x} patch={patch} />
        </>
      )}
      {short && (
        <div className="pair">
          {F(x, "source", "Source", patch, [
            "Phone",
            "Website",
            "SMS",
            "Email",
            "Referral",
            "Other",
          ])}
          {F(
            x,
            "rep",
            "Lead owner",
            patch,
            D.multi ? [owner, "Alex Office"] : [owner],
          )}
        </div>
      )}
      {!customerOnly && (
        <>
          {short && !x.cust ? (
            <details open={!!x.original}>
              <summary>Add address & property details</summary>
              <Location x={x} patch={patch} />
            </details>
          ) : (
            <Location x={x} patch={patch} />
          )}
          <Services x={x} patch={patch} />
        </>
      )}
    </>
  );
}
function draftVisit(when = "") {
  const [d, t, assigned] = when.split("_");
  const v = {
    date: d || workday(),
    time: t ? +t : 540,
    duration: 60,
    worker: crew()[+assigned] || owner,
    buffer: 15,
    status: "Scheduled",
    note: "",
    id: uid("VS"),
    checks: [],
    photos: [],
  };
  if (!t) {
    for (let i = 0; i < 30 && !openings(v).length; i++)
      v.date = workday(add(v.date, 1));
    v.time = openings(v)[0] ?? 540;
  }
  return v;
}
function SlotFields({ v, set }) {
  const patch = (p) => set({ ...v, ...p }),
    conflict = collides(v);
  let optionDate = v.date >= day() ? v.date : workday(),
    slots = openings({ ...v, date: optionDate }).filter(
      (t) => optionDate !== v.date || t !== v.time,
    );
  if (!fit(v) && !slots.length && v.duration <= 540 && v.duration >= 15)
    for (let i = 0; i < 14 && !slots.length; i++) {
      optionDate = workday(add(optionDate, 1));
      slots = openings({ ...v, date: optionDate });
    }
  return (
    <>
      <div className="pair">
        {F(v, "date", "Appointment date", patch, null, "date", { min: day() })}
        <Field
          l="Start time (ET)"
          val={time(v.time)}
          set={(x) => patch({ time: x ? mins(x) : -1 })}
          type="time"
        />
        <Field
          l="Duration (min)"
          val={v.duration || ""}
          type="number"
          min="15"
          set={(x) => patch({ duration: +x })}
        />
        <Field
          l="Travel buffer (min)"
          val={v.buffer ?? 0}
          type="number"
          min="0"
          set={(x) => patch({ buffer: +x })}
        />
      </div>
      {F(v, "worker", "Assigned technician", patch, crew())}
      {link("Assign to me", () => patch({ worker: owner }), "check")}
      <p>Mon–Sat · 9 AM–6 PM ET · Buffer shared between stops</p>
      {!fit(v) && (
        <div className="warn">
          {!v.date || v.time < 0
            ? "Choose an appointment date and time."
            : !future(v)
              ? "Choose a future time in Eastern time."
              : conflict
                ? "Schedule conflict · " + span(conflict) + " including travel."
                : "Choose working hours on a business day."}
        </div>
      )}
      <div className="row">
        {slots.slice(0, 4).map((t) => (
          <B key={t} on={() => patch({ time: t, date: optionDate })}>
            {optionDate !== v.date && date(optionDate) + " · "}
            {clock(t)}
          </B>
        ))}
      </div>
      {F(v, "note", "Internal notes", patch, null, "area")}
    </>
  );
}
function newCustomer(p, source) {
  const c = {
    id: uid("CU"),
    person: clone(p),
    since: day(),
    source,
    notes: [],
    sites: [],
  };
  D.customers.unshift(c);
  return c;
}
const validSlot = (v) =>
  fit(v) &&
  v.date >= day() &&
  crew().includes(v.worker) &&
  v.buffer >= 0 &&
  v.buffer <= 240 &&
  [v.time, v.buffer, v.duration].every(Number.isInteger);
function Booking({ l, when }) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const position = () =>
      document.documentElement.style.setProperty(
        "--keyboard",
        Math.max(0, innerHeight - view.height - view.offsetTop) + "px",
      );
    position();
    view.addEventListener("resize", position);
    view.addEventListener("scroll", position);
    return () => {
      view.removeEventListener("resize", position);
      view.removeEventListener("scroll", position);
      document.documentElement.style.removeProperty("--keyboard");
    };
  }, []);
  const [x, X] = useState(() => clone(l || base())),
    [v, V] = useState(() => draftVisit(when)),
    lock = useRef(false);
  const patch = (p) => X({ ...x, ...p }),
    p = price(x);
  const [panels, toggle] = useState(() => ({
    customer: !validPerson(x.person),
    address: !confirmed(x.site),
    property: !residential(x.site) || !x.site.ft || !x.site.hvac,
    services: true,
    appointment: false,
  }));
  function issue(k, message) {
    toggle({ ...panels, [k]: true });
    fail(message);
    requestAnimationFrame(() =>
      document
        .getElementById("section-" + k)
        ?.scrollIntoView({ block: "center" }),
    );
  }
  function panel(k, title, summary, body) {
    return (
      <section id={"section-" + k} className="card step">
        <button
          className="between wide"
          aria-expanded={panels[k]}
          onClick={() => toggle({ ...panels, [k]: !panels[k] })}
        >
          <span>
            <strong>{title}</strong>
            {!panels[k] && <small>{summary}</small>}
          </span>
          <span className="edit">{panels[k] ? "Done" : "Edit"}</span>
        </button>
        {panels[k] && <div className="body">{body}</div>}
      </section>
    );
  }
  function save(unscheduled = false) {
    if (lock.current || lead(x.id)?.job) return;
    if (!validPerson(x.person))
      return issue(
        "customer",
        "Enter a first name and a valid phone or email.",
      );
    if (!confirmed(x.site))
      return issue(
        "address",
        "Complete and confirm the service address before booking.",
      );
    if (
      [x.site.ft, x.site.hvac, x.site.floors].some(
        (t) => t && (!Number.isSafeInteger(+t) || +t <= 0),
      )
    )
      return issue(
        "property",
        "Use positive whole numbers for property details.",
      );
    if (!x.codes.length || !p.total)
      return issue(
        "services",
        "Choose a service and resolve the custom quote first.",
      );
    if (!unscheduled && !validSlot(v))
      return issue(
        "appointment",
        "Choose a future slot, a valid buffer and a technician.",
      );
    const c0 = customer(x.cust),
      old = x.pid && find(c0?.sites || [], x.pid);
    if (x.pid && (!old || changed(old, x.site)))
      return issue(
        "address",
        "Confirm the selected property or choose a new property.",
      );
    lock.current = true;
    const c = c0 || newCustomer(x.person, x.source),
      pid = x.pid || uid("P"),
      id = uid("JB");
    const site = { ...x.site, id: pid };
    if (!old) c.sites.push(clone(site));
    const j = {
      id,
      lead: x.id,
      cust: c.id,
      pid,
      site: clone(site),
      codes: x.codes,
      discount: x.discount,
      quote: x.quote,
      total: p.total,
      status: unscheduled ? "Unscheduled" : "Scheduled",
      created: day(),
      history: [],
      notes: [],
      extras: [],
    };
    D.jobs.unshift(j);
    if (!unscheduled) D.visits.unshift({ ...v, job: id, bookedOn: day() });
    const q = {
      ...x,
      site: clone(site),
      qualified: true,
      stage: unscheduled ? "Awaiting scheduling" : "Booked",
      cust: c.id,
      pid,
      job: id,
      original: x.original || { person: x.person, site, service: services(x) },
    };
    if (l) Object.assign(l, q);
    else D.leads.unshift(q);
    for (const r of callbacks().filter((r) => r.lead === x.id))
      r.status = "Cancelled";
    D.docs
      .filter((f) => f.lead === x.id && !f.job)
      .forEach((f) => {
        f.job = id;
        f.cust = c.id;
      });
    const msg = unscheduled
      ? "Job saved without a visit"
      : "Appointment confirmed";
    log(j, msg);
    log(q, msg + " · " + id);
    persist(msg, "jobs/" + id, () => {
      if (!unscheduled)
        setTimeout(() => {
          if (route === "jobs/" + id && !pop)
            show("Appointment confirmed", v.id);
        }, 100);
    });
  }
  if (l?.stage === "Lost")
    return (
      <Card>
        Reopen the lead before booking. {link("View lead", "leads/" + l.id)}
      </Card>
    );
  if (l?.job)
    return <Card>Already booked. {link("View job", "jobs/" + l.job)}</Card>;
  return (
    <>
      <Title
        title="Book job"
        sub={
          l
            ? l.id + " · Requested " + l.requested
            : "Create a job and schedule the first visit."
        }
      >
        <B on={l ? "leads/" + l.id : "calendar"}>Cancel</B>
      </Title>
      <div className="cols booking">
        <div className="stack">
          {panel(
            "customer",
            "1 · Customer",
            name(x.person) + " · " + (x.person.phone || x.person.email),
            <Editor x={x} patch={patch} customerOnly />,
          )}
          {panel(
            "address",
            "2 · Service address",
            address(x.site) + " · " + siteState(x.site),
            <Location x={x} patch={patch} section="address" />,
          )}
          {panel(
            "property",
            "3 · Property details",
            x.site.kind +
              " · " +
              (x.site.ft || "—") +
              " sq ft · " +
              (x.site.hvac || "—") +
              " HVAC",
            <Location x={x} patch={patch} section="property" />,
          )}
          {panel(
            "services",
            "4 · Services",
            services(x) + " · " + usd(p.total),
            <Services x={x} patch={patch} compact />,
          )}
          {panel(
            "appointment",
            "5 · Appointment",
            date(v.date) + " · " + span(v) + " · " + v.worker,
            <SlotFields v={v} set={V} />,
          )}
        </div>
        <Card cls="summary" title="6 · Review booking">
          <h3>{name(x.person)}</h3>
          <p>{address(x.site)}</p>
          <Tag v={siteState(x.site)} />
          <p>{services(x)}</p>
          <Quote l={x} />
          <strong>
            {date(v.date, "num")} · {span(v)}
          </strong>
          <p>
            {v.worker} · {v.duration} min + {v.buffer} min travel
          </p>
          <div className="commit">
            <B tone="primary wide" on={() => save()}>
              Confirm Booking
            </B>
          </div>
          {link("Save unscheduled job", () => save(true))}
        </Card>
      </div>
    </>
  );
}
