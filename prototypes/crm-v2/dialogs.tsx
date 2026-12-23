function Other({ path }) {
  const [tab, T] = useState(path === "website" ? "Pages" : "Company");
  if (path === "more")
    return (
      <>
        <Title title="More" />
        <Card>
          {!staff() &&
            nav.slice(4).map((n) => (
              <B key={n} tone="wide" icon={n} on={n.toLowerCase()}>
                {n}
              </B>
            ))}
          <B tone="wide" on="day">
            My Day
          </B>
          {staff() && (
            <B
              on={() => {
                D.role = "Owner";
                persist("Office preview", "settings");
              }}
            >
              Return to owner demo
            </B>
          )}
        </Card>
      </>
    );
  const site = path === "website";
  return (
    <>
      <Title
        title={site ? "Website" : "Settings"}
        sub={
          site
            ? "Static preview · CMS disconnected"
            : "Local simulation · preferences apply to this browser"
        }
      />
      <Tabs
        items={
          site
            ? ["Pages", "Services", "Gallery", "Business information"]
            : [
                "Company",
                "Team",
                "Technicians",
                "Services & pricing",
                "Business hours",
                "Notifications",
                "Integrations",
                "Security",
                "Audit history",
              ]
        }
        active={tab}
        set={T}
      />
      <Card title={tab}>
        {["Services", "Services & pricing"].includes(tab) ? (
          <>
            {Object.keys(catalog).map((k) => (
              <div key={k} className="between item">
                {label(k)}
                <strong>{priceLabel(k)}</strong>
              </div>
            ))}
            <p>Air Duct Sanitizing / EnviroCON · unavailable</p>
          </>
        ) : tab === "Pages" ? (
          <p>
            Home · Services · Service areas · About · Service terms · Privacy.
            No draft or publishing connection.
          </p>
        ) : tab === "Gallery" ? (
          <p>
            Private media unavailable in this demo. No files are read or
            uploaded.
          </p>
        ) : tab === "Audit history" ? (
          <Timeline list={D.audit} />
        ) : tab === "Security" ? (
          <p>
            Role preview only. No authentication. Use synthetic information and
            reset the demo after testing.
          </p>
        ) : tab === "Notifications" ? (
          <B on={() => show("Notifications")}>Open notifications</B>
        ) : tab === "Integrations" ? (
          <p>
            Telegram · Simulated. Maps, email, SMS and payment providers
            disconnected.
          </p>
        ) : ["Team", "Technicians"].includes(tab) ? (
          <p>
            {crew().join(" · ")} · Lead assignment is independent of the field
            crew.
          </p>
        ) : (
          <p>
            Cleanbury Professional Cleaning Services · CT, MA & RI ·
            Monday–Saturday, 9 AM–6 PM ET. No travel fees.
          </p>
        )}
      </Card>
      {!site && (
        <Card title="Demo controls">
          {check("Multiple technicians", D.multi, (b) => {
            if (
              !b &&
              D.visits.some((v) => !closed(v) && v.worker && v.worker !== owner)
            )
              return fail("Reassign or complete team visits first.");
            D.multi = b;
            if (b && !D.visits.some((v) => v.worker === tech)) {
              const v = visit("V5");
              if (v && !closed(v) && !v.worker) {
                v.worker = tech;
                v.status = job(v.job).status = "Scheduled";
              }
            }
            persist("Team updated");
          })}
          {D.multi && (
            <B
              on={() => {
                D.role = "Technician";
                persist("Technician preview · " + tech, "day");
              }}
            >
              Preview technician
            </B>
          )}
          <p>
            Preview uses synthetic assignments only. Reset removes all demo
            edits from this browser.
          </p>
          <B tone="danger" on={() => show("Reset Demo Data")}>
            Reset Demo Data
          </B>
        </Card>
      )}
    </>
  );
}
function Drawer({ type, target, extra }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      aria-labelledby="drawer-heading"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        show(null);
      }}
    >
      <div className="between head">
        <h2 id="drawer-heading">{type}</h2>
        <B icon="x" title="Close" on={() => show(null)} />
      </div>
      <div className="body stack">
        {problem()}
        <Content type={type} id={target} extra={extra} />
      </div>
    </dialog>
  );
}
function Content({ type, id, extra }) {
  const l = lead(id),
    c = customer(id),
    j = job(id),
    v = visit(id),
    f = find(D.docs, id),
    r = find(D.tasks, extra),
    edit = type === "Edit Lead";
  const [x, X] = useState(() =>
    edit
      ? clone(l)
      : ["Change services", "Change location"].includes(type)
        ? clone(j)
        : { ...base(), ...(c && { cust: c.id, person: clone(c.person) }) },
  );
  const patch = (p) => X({ ...x, ...p }),
    [q, Q] = useState(""),
    [note, N] = useState(""),
    [amount, A] = useState(
      f
        ? String(
            (type === "Revise estimate"
              ? f.amount
              : type === "Refund"
                ? received(f)
                : balance(f)) / 100,
          )
        : "",
    ),
    [method, M] = useState(
      type === "Log Contact" ? extra || "Phone Call" : "Demo card",
    ),
    [out, O] = useState(""),
    [at, At] = useState(et()),
    [dueDate, Due] = useState(r?.due || ""),
    [selected, Select] = useState(id || ""),
    [rep, Rep] = useState(r?.rep || l?.rep || owner),
    [yes, Y] = useState(false),
    [back, Back] = useState(false);
  const [choice, Choice] = useState(""),
    [reason, Reason] = useState(""),
    [slot, V] = useState(() => clone(visit(extra) || draftVisit()));
  const save = (n, act) => (
    <div className="row foot">
      <B on={() => show(null)}>Cancel</B>
      <B tone="primary grow" on={act}>
        {n}
      </B>
    </div>
  );
  const money = (
    <Field
      l="Amount ($)"
      val={amount}
      set={A}
      type="number"
      min="0.01"
      step="0.01"
    />
  );
  const notes = <Field type="area" l="Notes" val={note} set={N} />;
  const choices = (rows, fn) => [
    ["", "Select…"],
    ...rows.map((o) => [o.id, fn(o)]),
  ];
  if (type === "Search") {
    const rows = [
      ...D.jobs
        .filter(owned)
        .map((j) => [
          j.id,
          name(who(j)) + " · " + address(j.site),
          () => go("jobs/" + j.id),
          who(j),
        ]),
      ...(staff()
        ? []
        : [
            ...D.leads.map((l) => [
              l.id,
              name(l.person) + " · " + services(job(l.job) || l),
              () => go("leads/" + l.id),
              l,
            ]),
            ...D.customers.map((c) => [
              c.id,
              name(c.person) + " · " + c.person.phone,
              () => go("customers/" + c.id),
              c,
            ]),
            ...D.docs.map((d) => [d.id, d.title, () => show("Document", d.id)]),
          ]),
    ].filter((r) => matches(r, q));
    return (
      <>
        <Field
          l="Search this workspace"
          type="search"
          autoFocus
          placeholder="Name, address, number…"
          val={q}
          set={Q}
        />
        {rows.slice(0, 30).map(([k, n, fn]) => (
          <button key={k} className="item" onClick={fn}>
            {k}
            <small>{n}</small>
          </button>
        ))}
        {!rows.length && <Empty>No matches.</Empty>}
      </>
    );
  }
  if (type === "Reset Demo Data")
    return (
      <>
        <p>Replace all local demo records with the starter scenario?</p>
        {save("Reset now", () => {
          D = seed();
          persist("Demo reset", "home");
        })}
      </>
    );
  if (type === "Start blocked") {
    const active = job(extra);
    return (
      <>
        {active && (
          <>
            <p>
              You already have an active job. Complete it before starting
              another appointment.
            </p>
            <B on={"jobs/" + active.id} tone="primary">
              Open Active Job
            </B>
          </>
        )}
        {v.date !== day() && (
          <p>
            This appointment is on a different Eastern date. Reschedule before
            starting.
          </p>
        )}
        {collides(v) && <p>Resolve the travel or schedule conflict first.</p>}
        {!staff() && (
          <B on={() => show("Schedule Visit", v.job, v.id)}>Reschedule</B>
        )}
      </>
    );
  }
  if (type === "Demo clock")
    return (
      <>
        <p>
          Practice time in America/New_York. Changing the clock never moves
          saved visits.
        </p>
        <Field
          l="Demo date and time (ET)"
          val={at}
          set={At}
          type="datetime-local"
        />
        <B
          on={() => {
            clockAt = null;
            persist("Using live Eastern time");
          }}
        >
          Use live Eastern time
        </B>
        {save("Set demo clock", () => {
          if (!Number.isFinite(instant(at)))
            return fail("Choose an unambiguous Eastern date and time.");
          clockAt = instant(at);
          persist("Demo clock updated");
        })}
      </>
    );
  if (type === "Create")
    return (
      <>
        {[
          "New Lead",
          "New Customer",
          "New Job",
          "New Estimate",
          "New Invoice",
          "Schedule Visit",
          "Add Reminder",
        ].map((n, i) => (
          <B
            key={n}
            icon={
              [
                "Leads",
                "Customers",
                "Jobs",
                "list",
                "Finances",
                "Calendar",
                "bell",
              ][i]
            }
            on={
              n === "New Job"
                ? "booking"
                : () =>
                    show(
                      [
                        "New Lead",
                        "New Customer",
                        "",
                        "Estimate",
                        "Invoice",
                        "Schedule Visit",
                        "Reminder",
                      ][i],
                    )
            }
          >
            {n}
          </B>
        ))}
      </>
    );
  if (type === "Notifications")
    return staff() ? (
      <Empty>Team notifications are simulated.</Empty>
    ) : (
      <>
        <h3>Mock Telegram · internal only</h3>
        {D.notices.map((n) => (
          <div className="item" key={n.id}>
            {n.text}
            {n.failed && (
              <B
                on={() => {
                  n.failed = false;
                  n.text = "Sample event retried · simulated";
                  persist("Retry simulated");
                }}
              >
                Simulate retry
              </B>
            )}
          </div>
        ))}
        {callbacks().map((t) => (
          <div key={t.id}>
            {link(t.title, "leads/" + t.lead)}
            <small>
              {stamp(t.due)} · {taskState(t)}
            </small>
          </div>
        ))}
      </>
    );
  if (type === "New Lead" || edit)
    return (
      <>
        <Editor short x={x} patch={patch} />
        {save(edit ? "Save changes" : "Create lead", () => {
          if (
            [x.site.ft, x.site.hvac, x.site.floors].some(
              (t) => t && (!Number.isSafeInteger(+t) || +t <= 0),
            )
          )
            return fail("Use positive whole numbers for property details.");
          if (!validPerson(x.person) || !x.codes.length)
            return fail(
              "Enter a name, a valid phone or email, and select a service.",
            );
          if (edit) {
            log(x, "Working details updated");
            Object.assign(l, x);
          } else {
            x.requested = services(x);
            x.original = {
              person: clone(x.person),
              site: clone(x.site),
              service: x.requested,
            };
            log(x, "Lead created");
            D.leads.unshift(x);
          }
          persist(edit ? "Changes saved" : "New lead created", "leads/" + x.id);
        })}
      </>
    );
  if (type === "New Customer" || type === "Edit customer")
    return (
      <>
        <ContactFields x={x} patch={patch} />
        {!c && <Matches x={x} patch={(p) => go("customers/" + p.cust)} />}
        {save("Save customer", () => {
          if (!validPerson(x.person))
            return fail("Enter a name and a valid phone or email.");
          const p = c || newCustomer(x.person, "Office");
          p.person = x.person;
          for (const row of D.leads.filter((row) => row.cust === p.id)) {
            row.person = clone(p.person);
            log(row, "Linked customer updated");
          }
          persist("Customer saved", "customers/" + p.id);
        })}
      </>
    );
  if (type === "Property")
    return (
      <>
        <Location x={{ ...x, cust: "" }} patch={patch} />
        {save("Add property", () => {
          if (!complete(x.site)) return fail("Enter the complete address.");
          c.sites.push({ ...x.site, id: uid("P") });
          persist("Property saved");
        })}
      </>
    );
  if (type === "Log Contact" || type === "Reminder") {
    const a = lead(selected),
      call = type === "Log Contact";
    return (
      <>
        {!id && (
          <Field
            l="Lead"
            val={selected}
            set={Select}
            opts={choices(
              D.leads.filter((t) => t.stage !== "Lost"),
              (l) => name(l.person) + " · " + l.id,
            )}
          />
        )}
        {a && (
          <p>
            {name(a.person)} · {a.person.phone} {a.person.email}
          </p>
        )}
        {call && (
          <>
            <div className="quote">
              Simulation only · No outbound call or message
            </div>
            <Field
              l="Method"
              val={method}
              set={M}
              opts={["Phone Call", "SMS", "Email", "Other"]}
            />
            <Field
              l="Outcome *"
              val={out}
              set={O}
              opts={[
                "",
                "Reached customer",
                "No answer",
                "Left voicemail",
                "Callback requested",
                "Interested",
                "Declined",
              ]}
            />
            <Field
              l="Contact time (ET)"
              val={at}
              set={At}
              type="datetime-local"
            />
          </>
        )}
        {notes}
        {call && out === "Declined" && !a?.job && !staff() && (
          <>
            <Field
              l="Mark this lead as lost and cancel pending follow-ups?"
              val={choice}
              set={Choice}
              opts={[
                ["", "Choose a decision"],
                ["lost", "Yes, final refusal"],
                ["keep", "No, only a service or quote"],
              ]}
            />
            <Field l="Decline reason" val={reason} set={Reason} />
          </>
        )}
        {!staff() && (
          <>
            <Field
              l="Responsible employee"
              val={rep}
              set={Rep}
              opts={D.multi ? [owner, "Alex Office"] : [owner]}
            />
            <h3>{call ? "Optional next follow-up" : "Follow-up"}</h3>
            <div className="row">
              {[30, 60, 180].map((t) => (
                <B key={t} on={() => Due(et(now() + t * 60000))}>
                  {t === 30
                    ? "In 30 minutes"
                    : t === 60
                      ? "In 1 hour"
                      : "In 3 hours"}
                </B>
              ))}
              <B on={() => Due(add(day(), 1) + "T09:00")}>Tomorrow morning</B>
            </div>
            <Field
              l="Follow-up time (ET)"
              type="datetime-local"
              val={dueDate}
              set={Due}
            />
          </>
        )}
        {save(call ? "Save contact" : "Save reminder", () => {
          if (!a || (call && (!out || !instant(at) || at > et())))
            return fail(
              "Choose a lead, outcome and valid past or present Eastern time.",
            );
          const decline = call && out === "Declined" && !a.job && !staff();
          if (decline && (!reason.trim() || !choice))
            return fail("Choose a decision and enter a decline reason.");
          if (a.stage === "Lost" && (!call || dueDate))
            return fail("Reopen this lead before scheduling a reminder.");
          if ((!call || dueDate) && (!instant(dueDate) || dueDate <= et()))
            return fail(
              "Choose a future Eastern time outside DST gaps and repeated hours.",
            );
          if (call) {
            if (at < a.created) return fail("Contact cannot precede the lead.");
            const reached = !["No answer", "Left voicemail"].includes(out);
            if (!a.job && ["New", "Attempted"].includes(a.stage))
              a.stage = reached ? "Contacted" : "Attempted";
            if (!a.last || a.last < at) a.last = at;
            if (reached && !a.response) a.response = at;
            a.history.unshift({
              at,
              text: method + " · " + out + " · " + note,
            });
          }
          if (decline) {
            log(
              a,
              (choice === "lost" ? "Final refusal" : "Partial refusal") +
                " · " +
                reason,
            );
            if (choice === "lost") {
              lose(a, reason);
              return persist("Lead lost · pending reminders cancelled");
            }
          }
          if (dueDate) {
            const t = {
              lead: a.id,
              title: "Call " + name(a.person),
              due: dueDate,
              status: "Open",
              rep,
            };
            if (r) Object.assign(r, t);
            else D.tasks.unshift({ ...t, id: uid("R") });
            log(a, "Reminder · " + stamp(dueDate) + " " + note);
          }
          if (!staff()) a.rep = rep;
          persist(
            dueDate
              ? "Follow-up scheduled · " + stamp(dueDate)
              : "Contact saved · " + out,
          );
        })}
      </>
    );
  }
  if (type === "Note" || type === "Mark lost" || type.startsWith("Cancel "))
    return (
      <>
        {type === "Mark lost" && (
          <Field
            l="Reason"
            val={out}
            set={O}
            opts={["", "Price", "Timing", "No response", "Other"]}
          />
        )}
        {notes}
        {save(type === "Note" ? "Save note" : type, () => {
          if (!note.trim() && !out) return fail("Enter a note or reason.");
          if (type === "Mark lost") {
            if (l.job && job(l.job)?.status === "Cancelled")
              release(job(l.job));
            lose(l, out || note);
          }
          if (v) {
            v.status = "Cancelled";
            const target = job(v.job);
            target.status = "Unscheduled";
            v.cancelled = et();
            v.reason = note;
            syncStage(target, "Visit cancelled · " + note);
          }
          if (type === "Cancel job") {
            const visitNow = live(j);
            if (visitNow) {
              visitNow.status = "Cancelled";
              visitNow.cancelled = et();
              visitNow.reason = note;
            }
            j.status = "Cancelled";
            j.cancelled = et();
            syncStage(j, "Job cancelled · " + note);
          }
          const text = type + " · " + out + " " + note;
          if (c) c.notes.unshift({ at: et(), text });
          else log(l || j || job(v?.job), text);
          persist(type === "Note" ? "Note saved" : type + " saved");
        })}
      </>
    );
  if (type.startsWith("Appointment")) return <Appointment v={v} />;
  if (type === "Route")
    return (
      <>
        <MapArt />
        <h3>{address(job(v.job).site)}</h3>
        <p>
          Simulated route · {v.buffer} min drive allowance. No coordinates or
          addresses sent. No charge to customer.
        </p>
        <Field
          l="Internal mileage"
          type="number"
          val={q}
          set={Q}
          placeholder={String(v.miles || 0)}
        />
        {money}
        <small>Optional internal travel expense</small>
        {save("Save route log", () => {
          if (+q < 0 || (amount && !cents(amount)))
            return fail("Check mileage and expense.");
          v.miles = q || v.miles;
          v.cost = cents(amount) || v.cost;
          persist("Route simulated");
        })}
      </>
    );
  if (type === "Schedule Visit") {
    const a = job(selected),
      old = visit(extra);
    return (
      <>
        {!id && (
          <Field
            l="Open job"
            val={selected}
            set={Select}
            opts={choices(
              D.jobs.filter(
                (j) =>
                  !live(j) && !["Completed", "Cancelled"].includes(j.status),
              ),
              (j) => j.id + " · " + name(who(j)),
            )}
          />
        )}
        {a && (
          <p>
            {name(who(a))} · {address(a.site)} · {services(a)}
          </p>
        )}
        <SlotFields v={slot} set={V} />
        <strong>
          {date(slot.date)} · {span(slot)}
        </strong>
        {save("Confirm appointment", () => {
          if (
            !a ||
            lead(a.lead)?.job !== a.id ||
            a.status === "Completed" ||
            !confirmed(a.site) ||
            !validSlot(slot) ||
            (!old && live(a)) ||
            (old &&
              (old.job !== a.id ||
                closed(old) ||
                !["Scheduled", "Unconfirmed"].includes(old.status)))
          )
            return fail(
              "Choose a verified open job and available technician time.",
            );
          const update = {
            ...slot,
            status: "Scheduled",
            job: a.id,
            bookedOn: old?.bookedOn || day(),
          };
          if (old)
            log(
              a,
              "Previous slot · " + date(old.date, "num") + " " + span(old),
            );
          if (old) Object.assign(old, update);
          else D.visits.push(update);
          a.status = "Scheduled";
          syncStage(
            a,
            "Booking confirmed · " + date(slot.date, "num") + " " + span(slot),
          );
          log(a, "Scheduled · " + span(slot));
          persist("Calendar updated", "calendar/" + slot.date + "/" + slot.id);
        })}
      </>
    );
  }
  if (type === "Approve work")
    return (
      <>
        <p>{live(j).work}</p>
        {check("I reviewed this report and approve the work", yes, Y)}
        {check(
          "Keep job open for a return visit",
          live(j).back ? !back : back,
          () => Back(!back),
        )}
        {save("Approve and complete visit", () => {
          const v = live(j);
          if (j.extras.some((e) => e.status === "Proposed"))
            return fail(
              "Resolve the proposed extra work in Scope of work before approval.",
            );
          if (!yes || staff() || v.status !== "Awaiting review")
            return fail("Review the work and confirm approval.");
          v.status = "Completed";
          v.completedAt = et();
          v.performed = scope(j);
          j.status = Boolean(v.back) !== back ? "Unscheduled" : "Completed";
          if (j.status === "Completed") {
            j.performed = scope(j);
            j.closedOn = day();
          }
          syncStage(j, "Visit completed · " + j.status);
          log(
            j,
            (v.worker === owner ? "Self-approved" : "Reviewed") +
              " by " +
              owner +
              " · Awaiting review → Completed",
          );
          persist("Visit completed · job " + j.status);
        })}
      </>
    );
  if (type === "Field recommendation")
    return (
      <>
        {notes}
        {save("Send to owner · demo", () => {
          if (!note.trim()) return fail("Describe additional work.");
          log(j, "Recommendation for review · " + note);
          D.notices.unshift({
            text: j.id + " · Review technician recommendation",
            id: uid("N"),
          });
          persist("Recommendation recorded");
        })}
      </>
    );
  if (type === "Change location")
    return (
      <>
        <Location x={x} patch={patch} />
        <Services x={x} patch={patch} />
        <p>
          Changing this destination keeps the old property. Any scheduled visit
          will require a new confirmation.
        </p>
        {save("Confirm location change", () => {
          const c = customer(j.cust),
            selected = find(c.sites, x.pid),
            v = live(j);
          if (
            !confirmed(x.site) ||
            (x.pid && (!selected || changed(selected, x.site)))
          )
            return fail("Verify the selected address.");
          if (
            !price(x).total ||
            [x.site.ft, x.site.hvac, x.site.floors].some(
              (n) => n && (!Number.isSafeInteger(+n) || +n < 1),
            )
          )
            return fail("Check property details and pricing.");
          if (
            (v && !["Scheduled", "Unconfirmed"].includes(v.status)) ||
            ["Completed", "Cancelled"].includes(j.status)
          )
            return fail("Reconcile active work first.");
          const site = { ...x.site, id: x.pid || uid("P") };
          if (!selected) c.sites.push(clone(site));
          log(j, "Previous address · " + address(j.site));
          Object.assign(j, {
            site,
            pid: site.id,
            codes: x.codes,
            discount: x.discount,
            quote: x.quote,
            total:
              price(x).total +
              sum(
                j.extras.filter((e) => e.status === "Accepted"),
                (e) => e.amount,
              ),
          });
          Object.assign(lead(j.lead), { site: clone(site), pid: site.id });
          if (v) {
            v.status = j.status = "Unconfirmed";
            lead(j.lead).stage = "Awaiting scheduling";
          }
          log(lead(j.lead), "Job destination updated · " + address(site));
          persist("Location saved · review appointment");
        })}
      </>
    );
  if (type === "Change services")
    return (
      <>
        <Services x={x} patch={patch} />
        {save("Save services", () => {
          if (!price(x).total) return fail("Complete pricing.");
          Object.assign(j, {
            codes: x.codes,
            site: x.site,
            discount: x.discount,
            quote: x.quote,
            total:
              price(x).total +
              sum(
                j.extras.filter((e) => e.status === "Accepted"),
                (e) => e.amount,
              ),
          });
          log(j, "Scope updated · " + scope(j));
          log(lead(j.lead), "Job scope updated · " + scope(j));
          persist("Services updated");
        })}
      </>
    );
  if (["Estimate", "Invoice", "Recommendation"].includes(type)) {
    const invoice = type === "Invoice",
      rec = type === "Recommendation",
      a = invoice || rec ? job(selected) : lead(selected),
      total = invoice
        ? a?.total
        : a && !rec
          ? (job(a.job)?.total ?? price(a).total)
          : 0;
    return (
      <>
        {!id && (
          <Field
            l={invoice ? "Completed job" : "Lead"}
            val={selected}
            set={Select}
            opts={
              invoice
                ? choices(
                    D.jobs.filter(
                      (j) => j.status === "Completed" && !jobDoc(j),
                    ),
                    (j) => j.id + " · " + name(who(j)),
                  )
                : choices(
                    D.leads.filter((l) => l.stage !== "Lost"),
                    (l) => l.id + " · " + name(l.person),
                  )
            }
          />
        )}
        {a && (
          <>
            <p>
              {rec || invoice ? scope(a) : services(job(a.job) || a)} ·{" "}
              {usd(total)}
            </p>
            {rec ? <Field l="Recommended work *" val={note} set={N} /> : notes}
            {invoice ? check("Save as draft", yes, Y) : money}
            <p>
              Simulation only. No tax, delivery or real charges.{" "}
              {!invoice &&
                !rec &&
                "Leave amount empty to use preliminary pricing."}
            </p>
          </>
        )}
        {save(
          invoice
            ? "Create invoice"
            : rec
              ? "Propose additional estimate"
              : "Save estimate",
          () => {
            if (!a || (invoice && (jobDoc(a) || a.status !== "Completed")))
              return fail("Select an eligible record.");
            const cost = invoice || !amount ? total : cents(amount);
            if (!cost || (rec && !note.trim()))
              return fail("Enter a valid quote and description.");
            const doc = {
              id: uid(invoice ? "INV" : "EST"),
              kind: invoice ? "Invoice" : "Estimate",
              title: rec
                ? note
                : invoice
                  ? services(a)
                  : job(a.job)
                    ? scope(job(a.job))
                    : services(a),
              job: invoice || rec ? a.id : a.job,
              lead: invoice || rec ? a.lead : a.id,
              cust: a.cust,
              amount: cost,
              on: day(),
              events: [],
              revisions: [],
              status: invoice ? (yes ? "Draft" : "Issued") : "Proposed",
              rec,
              note,
            };
            if (invoice) {
              Object.assign(doc, snapshot(a));
              if (doc.subtotal - doc.discount !== doc.amount)
                return fail("Review line amounts before issue.");
            }
            D.docs.unshift(doc);
            if (rec)
              a.extras.push({
                id: doc.id,
                text: note,
                amount: cost,
                status: "Proposed",
              });
            if (!invoice && !rec && !a.job) a.stage = "Estimate sent";
            log(a, doc.id + " · " + doc.title);
            persist(
              "Demo document created",
              "",
              rec ? null : () => show("Document", doc.id),
            );
          },
        )}
      </>
    );
  }
  if (type === "Document")
    return (
      <>
        <Tag v={f.status} />
        <h3>
          {f.id} · {name(who(f))}
        </h3>
        <p>
          {f.title} · {date(f.on, "num")} · {f.note}
        </p>
        <h2>{usd(f.amount)}</h2>
        {f.kind === "Invoice" ? (
          <>
            <InvoiceSummary f={f} />
            {f.status === "Draft" && (
              <B
                on={() => {
                  f.status = "Issued";
                  f.on = day();
                  log(job(f.job), id + " issued");
                  persist("Invoice issued", "", () => show("Document", id));
                }}
              >
                Issue invoice
              </B>
            )}
            {f.status === "Issued" && !f.events.length && (
              <B on={() => show("Void invoice", id)}>Void invoice</B>
            )}
            {f.voidReason && <p>Voided · {f.voidReason}</p>}
            {f.status === "Issued" && balance(f) > 0 && (
              <B tone="primary" on={() => show("Record payment", id)}>
                Record payment
              </B>
            )}
            {f.status === "Issued" && received(f) > 0 && (
              <B on={() => show("Refund", id)}>Refund</B>
            )}
            <h3>Payment history</h3>
            {f.events.map((e) => (
              <details key={e.id}>
                <summary>
                  Demo receipt {e.id} · {usd(e.amount)}
                </summary>
                {date(e.on, "num")} · {e.method}{" "}
                {e.against && " · For " + e.against}{" "}
                {e.credit ? " · Credit " + usd(e.credit) : ""}
              </details>
            ))}
          </>
        ) : (
          <>
            {f.revisions.map((e, i) => (
              <p key={i}>
                Revision {i + 1} · {usd(e.amount)} · {e.note}
              </p>
            ))}
            {f.job &&
              job(f.job) &&
              !f.rec &&
              (f.title !== scope(job(f.job)) ||
                f.amount !== job(f.job).total) && (
                <p className="warn">
                  Historical estimate · current job differs. {scope(job(f.job))}{" "}
                  · {usd(job(f.job).total)}
                </p>
              )}
            {!f.rec && f.status === "Proposed" && (
              <B on={() => show("Decline quote", id)}>Decline quote</B>
            )}
            {!f.rec && f.status === "Proposed" && (
              <B on={() => show("Revise estimate", id)}>Revise estimate</B>
            )}
          </>
        )}
        {f.job && link("Open job", "jobs/" + f.job)}
        {link("All finances", "finances")}
      </>
    );
  if (type === "Void invoice")
    return (
      <>
        {notes}
        {save("Confirm void", () => {
          if (!note.trim() || f.status !== "Issued" || f.events.length)
            return fail(
              "Provide a reason for an unpaid invoice without transactions.",
            );
          f.status = "Voided";
          f.voidReason = note;
          log(job(f.job), id + " voided · " + note);
          persist("Invoice voided", "", () => show("Document", id));
        })}
      </>
    );
  if (type === "Decline quote")
    return (
      <>
        {notes}
        {save("Confirm refusal", () => {
          if (!note.trim()) return fail("Record the reason.");
          f.status = "Declined";
          f.refusal = note;
          const l = lead(f.lead);
          if (!l.job && l.stage === "Estimate sent") l.stage = "Qualified";
          l.qualified = true;
          log(l, "Quote declined · " + note);
          persist("Quote declined · lead retained");
        })}
      </>
    );
  if (f)
    return (
      <>
        {money}
        {type === "Refund" && (
          <>
            <Field
              l="Original payment"
              val={choice}
              set={Choice}
              opts={[
                ["", "Choose receipt"],
                ...f.events
                  .filter((e) => e.amount > 0 && refundable(f, e.id) > 0)
                  .map((e) => [e.id, e.id + " · " + usd(refundable(f, e.id))]),
              ]}
            />
            <Field
              l="Refund treatment"
              val={reason}
              set={Reason}
              opts={[
                ["", "Choose treatment"],
                ["credit", "Reduce customer obligation"],
                ["reverse", "Reverse payment · balance becomes due"],
              ]}
            />
            <p>
              Enter the reason in Notes. A credit reduces the amount owed. A
              reversal restores the balance.
            </p>
          </>
        )}
        {type === "Record payment" ? (
          <Field
            l="Method"
            val={method}
            set={M}
            opts={["Demo card", "Cash", "Check"]}
          />
        ) : (
          notes
        )}
        {save("Confirm simulation", () => {
          const n = cents(amount);
          if (!n)
            return fail("Enter a positive amount with up to two decimals.");
          if (type === "Revise estimate") {
            f.revisions.push({ amount: f.amount, note: f.note });
            f.amount = n;
            f.note = note;
          } else {
            const refund = type === "Refund";
            if (f.status !== "Issued")
              return fail("Only issued documents accept payments.");
            if (refund && (!choice || !reason || !note.trim()))
              return fail("Select a receipt, treatment and reason.");
            if (n > (refund ? refundable(f, choice) : balance(f)))
              return fail("Amount exceeds the available balance.");
            f.events.unshift({
              id: uid("RC"),
              amount: refund ? -n : n,
              on: day(),
              method: refund ? "Refund · " + reason + " · " + note : method,
              against: refund ? choice : null,
              credit: refund && reason === "credit" ? n : 0,
            });
          }
          persist(type + " saved", "", () => show("Document", id));
        })}
      </>
    );
  return <Empty>Return to the record and try again.</Empty>;
}
createRoot(document.getElementById("root")!).render(<Layout />);
