const icons = {
  Home: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  Leads: "M4 4h16l2 11v5H2v-5ZM2 14h6l2 3h4l2-3h6M8 8h8",
  Calendar: "M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4M8 14h1m5 0h1m-7 3h1",
  Jobs: "M3 7h18v14H3ZM8 7V4h8v3M3 12q9 4 18 0M12 12v4",
  Customers:
    "M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21v-2q0-5 7-5t7 5v2M17 5q5 4 0 7M18 15q4 1 4 6",
  Finances: "M21 7H4a2 2 0 0 1 0-4h14v4M2 5v14q0 2 2 2h17V7m0 5h-6v4h6",
  Reports: "M4 20V9m7 11V4m7 16v-7M2 21h20",
  Website:
    "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  Settings:
    "M10 2h4l1 3 3-1 3 4-2 3v2l2 3-3 4-3-1-1 3h-4l-1-3-3 1-3-4 2-3v-2L3 8l3-4 3 1ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6",
  plus: "M5 12h14M12 5v14",
  x: "M5 5l14 14M19 5 5 19",
  right: "m9 5 7 7-7 7",
  left: "m15 5-7 7 7 7",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  time: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
  pin: "M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  route: "M3 11 21 3l-8 18-2-8Z",
  bell: "M4 17q2-3 2-8a6 6 0 0 1 12 0q0 5 2 8ZM10 21h4",
  phone: "M4 3h4l2 5-3 3q2 4 6 6l3-3 5 2v4q-1 3-7 1Q3 17 2 6Z",
  sms: "M3 4h18v13H9l-6 4ZM8 9h8m-8 4h5",
  mail: "M3 5h18v14H3ZM3 6l9 7 9-7",
  check: "M4 12l5 5L20 6",
  money: "M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H6",
  alert: "M12 3 2 21h20ZM12 10v4m0 3v.5",
  more: "M4 12h1m6 0h1m6 0h1",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5",
  board: "M3 4h7v16H3ZM14 4h7v10h-7Z",
  camera: "M2 7h5l2-3h6l2 3h5v14H2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
};
function I({ n, s = 19 }) {
  return (
    <svg
      width={s}
      height={s}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[n]} />
    </svg>
  );
}
let draw,
  pop = null,
  toast = "",
  timer,
  err = "",
  focusAlert = false,
  lastFocus,
  route = location.hash.slice(1) || "home";
function go(to) {
  pop = null;
  err = "";
  if (to !== route) location.hash = to;
  else draw();
}
function show(type, target = "", extra = null) {
  if (!pop) lastFocus = document.activeElement;
  pop = type ? { type, target, extra } : null;
  err = "";
  draw();
  if (!type) setTimeout(() => lastFocus?.focus(), 0);
}
function fail(s) {
  err = s;
  focusAlert = true;
  draw();
}
function persist(msg, to = "") {
  D.audit.unshift({ at: et(), text: msg, actor: staff() ? tech : owner });
  try {
    localStorage.setItem(key, JSON.stringify(D));
  } catch {
    return fail("Browser storage is full. Reset your demo or free up space.");
  }
  toast = msg;
  clearTimeout(timer);
  timer = setTimeout(() => {
    toast = "";
    draw();
  }, 3600);
  show(null);
  if (to) go(to);
}
function B({ children, on, icon, tone = "", title = "", ...props }) {
  return (
    <button
      type="button"
      className={"btn " + tone}
      onClick={typeof on === "string" ? () => go(on) : on}
      title={title || undefined}
      aria-label={title || undefined}
      {...props}
    >
      {icon && <I n={icon} s={18} />}
      {children}
    </button>
  );
}
const link = (text, on, icon = "") => (
  <B tone="link" on={on} icon={icon}>
    {text}
  </B>
);
function Tag({ v }) {
  let c = /Paid|Completed|Confirmed|Booked|Reached|Accepted|Approved/.test(v)
    ? "green"
    : /Lost|Overdue|Cancelled|Failed|Missing|Unpaid/.test(v)
      ? "red"
      : /New|Scheduled|Upcoming/.test(v)
        ? "blue"
        : /In progress|Contacted/.test(v)
          ? "purple"
          : /Due|Review|Unconfirmed|Attempted|Outstanding|Partial/i.test(v)
            ? "amber"
            : "gray";
  return <span className={"tag " + c}>{v}</span>;
}
function Av({ p }) {
  return (
    <span className={"avatar a" + (p.first.charCodeAt(0) % 5)}>
      {p.first[0]}
      {p.last?.[0]}
    </span>
  );
}
function Empty({ children = "Nothing here yet." }) {
  return <p className="empty">{children}</p>;
}
function Field({ l, val, set, opts = null, type = "text", ...props }) {
  const ref = useRef(null);
  function edit(e) {
    const t = e.target;
    if (type !== "tel") return set(t.value);
    const raw = t.value,
      n =
        digits(raw.slice(0, t.selectionStart)).length -
        (digits(raw).length === 11 && digits(raw)[0] === "1" ? 1 : 0),
      v = mask(raw);
    set(v);
    t.value = v;
    let pos = 0;
    while (pos < v.length && digits(v.slice(0, pos)).length < n) pos++;
    t.setSelectionRange(pos, pos);
  }
  return (
    <label>
      {l}
      {opts ? (
        <select value={val} onChange={edit} {...props}>
          {opts.map((o) => (
            <option
              key={Array.isArray(o) ? o[0] : o}
              value={Array.isArray(o) ? o[0] : o}
            >
              {Array.isArray(o) ? o[1] : o}
            </option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea value={val} onChange={edit} {...props} />
      ) : (
        <input
          ref={ref}
          type={type}
          value={val}
          onChange={edit}
          onKeyDown={(e) => {
            if (type !== "tel" || !["Delete", "Backspace"].includes(e.key))
              return;
            let t = e.target,
              a = t.selectionStart,
              b = t.selectionEnd;
            if (a !== b) return;
            if (e.key === "Delete") {
              while (b < val.length && !/\d/.test(val[b])) b++;
            } else {
              while (a > 0 && !/\d/.test(val[a - 1])) a--;
            }
            if (a !== b)
              t.setSelectionRange(
                e.key === "Delete" ? a : b === 0 ? 0 : Math.max(0, a - 1),
                e.key === "Delete" ? Math.min(val.length, b + 1) : b,
              );
          }}
          {...props}
        />
      )}
    </label>
  );
}
const F = (x, k, l, patch, opts = null, type = "text", props = {}) => (
  <Field
    l={l}
    val={x[k] ?? ""}
    set={(v) => patch({ [k]: v })}
    opts={opts}
    type={type}
    {...props}
  />
);
const check = (text, v, f) => (
  <label className="check">
    <input
      type="checkbox"
      checked={!!v}
      onChange={(e) => f(e.target.checked)}
    />
    {text}
  </label>
);
function Title({ title, sub = "", children }) {
  return (
    <header className="title">
      <div>
        <h1 tabIndex={-1}>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="row">{children}</div>
    </header>
  );
}
function Card({ title = "", action = null, children, cls = "" }) {
  return (
    <section className={"card " + cls}>
      {title && (
        <div className="between heading">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
function Tabs({ items, active, set }) {
  return (
    <div className="tabs">
      {items.map((i) => (
        <button key={i} onClick={() => set(i)} aria-pressed={i === active}>
          {i}
        </button>
      ))}
    </div>
  );
}
const problem = () =>
  err && (
    <div className="warn" role="alert" tabIndex={-1}>
      {err}
    </div>
  );
const nav = [
  "Home",
  "Leads",
  "Calendar",
  "Jobs",
  "Customers",
  "Finances",
  "Reports",
  "Website",
  "Settings",
];
function Nav({ mobile = false }) {
  const current = route.split("/")[0];
  return (
    <nav
      className={mobile ? "mobile" : "rail"}
      aria-label={mobile ? "Mobile" : "Main"}
    >
      {(staff()
        ? ["My Day", "Calendar", "Jobs", "More"]
        : mobile
          ? [...nav.slice(0, 4), "More"]
          : nav
      ).map((n, i) => {
        const path = n === "My Day" ? "day" : n.toLowerCase();
        return (
          <React.Fragment key={n}>
            {!mobile && !staff() && [0, 5, 7].includes(i) && (
              <small>
                {i === 0 ? "Workspace" : i === 5 ? "Business" : "Manage"}
              </small>
            )}
            <a
              href={"#" + path}
              aria-current={path === current ? "page" : undefined}
            >
              <I n={n === "More" ? "more" : n === "My Day" ? "sun" : n} />
              {n}
              {!mobile && n === "Leads" && (
                <b>{D.leads.filter((l) => l.stage === "New").length}</b>
              )}
            </a>
          </React.Fragment>
        );
      })}
    </nav>
  );
}
function Layout() {
  const [, update] = useState(0);
  draw = () => update((v) => v + 1);
  React.useLayoutEffect(() => {
    if (focusAlert) {
      focusAlert = false;
      document.querySelector("[role=alert]")?.focus();
    }
  });
  useEffect(() => {
    function change() {
      route = location.hash.slice(1) || "home";
      err = "";
      pop = null;
      draw();
      window.scrollTo(0, 0);
      setTimeout(
        () =>
          !pop && document.querySelector("h1")?.focus({ preventScroll: true }),
        20,
      );
    }
    function shortcut(e) {
      if (
        e.key === "/" &&
        !pop &&
        !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
      ) {
        e.preventDefault();
        show("Search");
      }
    }
    window.addEventListener("hashchange", change);
    if (route !== (location.hash.slice(1) || "home")) change();
    window.addEventListener("keydown", shortcut);
    const interval = setInterval(() => draw(), 30000);
    return () => {
      clearInterval(interval);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", shortcut);
    };
  }, []);
  const [path, id, arg] = route.split("/"),
    p = staff() ? tech : owner;
  const screen =
    staff() && !["calendar", "day", "jobs", "more"].includes(path) ? (
      <Home field />
    ) : path === "home" || path === "day" ? (
      <Home field={path === "day"} />
    ) : path === "leads" ? (
      lead(id) ? (
        <Lead l={lead(id)} />
      ) : (
        <Leads mode={id} />
      )
    ) : path === "booking" ? (
      <Booking l={lead(id)} when={arg} />
    ) : path === "calendar" ? (
      <Calendar dateKey={id} highlight={arg} />
    ) : path === "jobs" ? (
      job(id) ? (
        <Job j={job(id)} />
      ) : (
        <Jobs mode={id} />
      )
    ) : path === "customers" ? (
      <Customers c={customer(id)} />
    ) : path === "finances" ? (
      <Finances mode={id} />
    ) : path === "reports" ? (
      <Reports />
    ) : (
      <Other path={path} />
    );
  return (
    <>
      <aside>
        <a href={staff() ? "#day" : "#home"} className="brand">
          <img src="cleanbury.webp" alt="Cleanbury" />
        </a>
        <Nav />
        <div className="user">
          <span className="avatar">{staff() ? "JL" : "SB"}</span>
          <div>
            {p}
            <small>{staff() ? "Technician" : "Owner-Operator"}</small>
          </div>
        </div>
      </aside>
      <main>
        <div className="bar">
          <button
            className="search"
            onClick={() => show("Search")}
            aria-label="Search"
          >
            <I n="search" />
            <span>Search anything…</span>
            <kbd>/</kbd>
          </button>
          <div className="row">
            <B
              on={path === "day" && !staff() ? "home" : "day"}
              icon="sun"
              tone={path === "day" ? "pale" : "bare"}
            >
              {path === "day" && !staff() ? "Office" : "My Day"}
            </B>
            <B
              icon="bell"
              title="Notifications"
              tone={D.notices.some((n) => n.failed) ? "bare bell" : "bare"}
              on={() => show("Notifications")}
            />
            {!staff() && (
              <B tone="primary" icon="plus" on={() => show("Create")}>
                Create
              </B>
            )}
          </div>
        </div>
        <div className="canvas" key={route}>
          <div className="between context">
            <span>
              Cleanbury <span className="slash">/</span>{" "}
              {path === "day"
                ? "My Day"
                : path[0].toUpperCase() + path.slice(1)}
            </span>
            <span className="demo">Demo · {clock(nowM())} ET</span>
          </div>
          {!pop && problem()}
          {screen}
        </div>
      </main>
      <Nav mobile />
      {pop && <Drawer key={pop.type + pop.target} {...pop} />}
      <div role="status" className={toast ? "toast" : "sr"}>
        {toast}
      </div>
    </>
  );
}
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
              <small>{services(j)}</small>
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
    next =
      vs.find(
        (v) =>
          v.status === "Scheduled" && v.worker === (staff() ? tech : owner),
      ) || vs.find((v) => !closed(v)),
    active = vs.find((v) => v.status === "In progress"),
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
          {field && active && (
            <Card title="In progress" cls="current">
              <h3>
                {name(who(job(active.job)))} · {services(job(active.job))}
              </h3>
              <B tone="primary" on={"jobs/" + active.job}>
                Continue work
              </B>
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
                    sub={services(l) + " · " + l.site.zip}
                    on={"leads/" + l.id}
                    end={stamp(l.created)}
                  />
                ))}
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
                {services(j)} · {next.duration} min
              </p>
              <div className="line">
                <I n="time" />
                {span(next)}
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
          "Booked",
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
              "Booked",
              "Lost",
            ].map((s) => (
              <section key={s}>
                <Tag v={s} />
                {rows
                  .filter((l) => l.stage === s)
                  .map((l) => (
                    <button key={l.id} onClick={() => go("leads/" + l.id)}>
                      <strong>{name(l.person)}</strong>
                      <small>{services(l)}</small>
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
                {services(l)}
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
                  if (n === "Snooze") x.due = et(Date.now() + 3600000);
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
          <Card title={services(l)} action={<Tag v={siteState(l.site)} />}>
            <p>Requested · {l.requested}</p>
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
            <Quote l={l} />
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
              <B
                on={() =>
                  patch({
                    cust: c.id,
                    person: clone(c.person),
                    pid: "",
                    site: blank(),
                  })
                }
              >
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
function Location({ x, patch }) {
  const p = x.site,
    edit = (q) => {
      let site = { ...p, ...q };
      if (changed(p, site)) site.verified = false;
      patch({ site, quote: "" });
    };
  return (
    <>
      <div className="between">
        <h3>Service address</h3>
        <Tag v={siteState(p)} />
      </div>
      {x.cust && (
        <Field
          l="Property"
          val={x.pid}
          opts={[
            ["", "New property"],
            ...customer(x.cust).sites.map((a) => [a.id, address(a)]),
          ]}
          set={(id) =>
            patch({
              pid: id,
              site: id ? clone(find(customer(x.cust).sites, id)) : blank(),
              quote: "",
            })
          }
        />
      )}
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
      {complete(p) ? (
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
function Services({ x, patch }) {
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
      <h3>Services</h3>
      <div className="pair">
        {[...new Set([...Object.keys(catalog).slice(0, 5), ...c])].map(item)}
      </div>
      <details>
        <summary>More services & repairs</summary>
        <div className="pair">
          {Object.keys(catalog)
            .slice(5)
            .filter((k) => !h(k))
            .map(item)}
        </div>
      </details>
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
function Editor({ x, patch, short = false }) {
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
        set={(cust) =>
          patch({
            cust,
            pid: "",
            person: cust ? clone(customer(cust).person) : person(),
            site: blank(),
            quote: "",
          })
        }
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
  let optionDate = v.date || workday(),
    slots = openings(v).filter((t) => t !== v.time);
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
          {conflict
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
  const [x, X] = useState(() => clone(l || base())),
    [v, V] = useState(() => draftVisit(when)),
    lock = useRef(false);
  const patch = (p) => X({ ...x, ...p }),
    p = price(x);
  function save(unscheduled = false) {
    if (lock.current || lead(x.id)?.job) return;
    if (!validPerson(x.person))
      return fail("Enter a first name and a valid phone or email.");
    if (!complete(x.site) || !x.site.verified)
      return fail("Complete and confirm the service address before booking.");
    if (
      [x.site.ft, x.site.hvac, x.site.floors].some(
        (t) => t && (!Number.isSafeInteger(+t) || +t <= 0),
      )
    )
      return fail("Use positive whole numbers for property details.");
    if (!x.codes.length || !p.total)
      return fail("Choose a service and resolve the custom quote first.");
    if (!unscheduled && !validSlot(v))
      return fail("Choose a free slot, a valid buffer and a technician.");
    const c0 = customer(x.cust),
      old = x.pid && find(c0?.sites || [], x.pid);
    if (
      old &&
      changed(old, x.site) &&
      D.jobs.some(
        (j) =>
          j.pid === x.pid && !["Cancelled", "Completed"].includes(j.status),
      )
    )
      return fail(
        "This property has open jobs. Use a new property or reconcile those visits first.",
      );
    lock.current = true;
    const c = c0 || newCustomer(x.person, x.source),
      pid = x.pid || uid("P"),
      id = uid("JB");
    const site = { ...x.site, id: pid };
    if (old) Object.assign(old, site);
    else c.sites.push(site);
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
    if (!unscheduled) D.visits.unshift({ ...v, job: id });
    const q = {
      ...x,
      site,
      stage: "Booked",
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
    persist(msg, "jobs/" + id);
    if (!unscheduled)
      setTimeout(() => {
        if (route === "jobs/" + id && !pop) show("Appointment confirmed", v.id);
      }, 100);
  }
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
      <div className="cols">
        <div className="stack">
          <Card title="1 · Customer & scope">
            <Editor x={x} patch={patch} />
          </Card>
          <Card title="2 · Appointment">
            <SlotFields v={v} set={V} />
          </Card>
        </div>
        <Card cls="summary" title="3 · Review booking">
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
          <B tone="primary wide" on={() => save()}>
            Confirm Booking
          </B>
          {link("Save unscheduled job", () => save(true))}
        </Card>
      </div>
    </>
  );
}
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
              weekday(d) > 0 &&
              d >= day() &&
              !collides({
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
const owned = (j) => !staff() || visits(j).length > 0;
function JobList({ rows }) {
  return rows.length ? (
    rows.map((j) => (
      <PersonRow
        key={j.id}
        p={who(j)}
        on={"jobs/" + j.id}
        sub={j.id + " · " + services(j) + " · " + j.site.city}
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
              matches([j.id, who(j), j.site, services(j)], q) &&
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
    v.status !== "Scheduled" ||
    !v.worker ||
    !j.site.verified ||
    (staff() && v.worker !== tech)
  )
    return show("Appointment", v.id);
  v.status = j.status = "In progress";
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
        {services(j)} · {v.duration} min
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
const jobDoc = (j) => invoices().find((f) => f.job === j.id);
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
      <Title title={name(who(j))} sub={j.id + " · " + services(j)}>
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
            <h3>{services(j)}</h3>
            {!staff() && <p>Estimated total · {usd(j.total)}</p>}
            {j.extras.map((e) => (
              <div className="item" key={e.id}>
                {e.text} · {!staff() && usd(e.amount)} <Tag v={e.status} />
                {!staff() && e.status === "Proposed" && (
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
                    <B on={() => show("Change services", j.id)}>
                      Change services
                    </B>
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
                        j.status = "Completed";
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
          </Card>
          {!staff() && (
            <Card
              title="Finances"
              action={
                <Tag
                  v={
                    inv
                      ? balance(inv)
                        ? "Outstanding"
                        : "Paid"
                      : "Not invoiced"
                  }
                />
              }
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
          v={
            d.kind === "Invoice"
              ? !balance(d)
                ? "Paid"
                : balance(d) < d.amount
                  ? "Partial"
                  : "Outstanding"
              : d.status
          }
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
          ["Invoiced", sum(inv, (d) => d.amount), "Invoices"],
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
              {link(e.doc, () => show("Document", e.doc))}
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
    docs = invoices().filter((x) => within(x.on)),
    cash = paymentEvents().filter((e) => within(e.on)),
    vs = D.visits.filter((v) => within(v.date) && v.status === "Completed"),
    jobs = [...new Set(vs.map((v) => job(v.job)))].filter(
      (j) => j.status === "Completed",
    );
  const rows = [
    ["Leads", leads.length],
    [
      "Lead conversion",
      leads.length
        ? Math.round((100 * leads.filter((l) => l.job).length) / leads.length) +
          "%"
        : "—",
    ],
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
      : type === "Change services"
        ? clone(j)
        : { ...base(), ...(c && { cust: c.id, person: clone(c.person) }) },
  );
  const patch = (p) => X({ ...x, ...p }),
    [q, Q] = useState(""),
    [note, N] = useState(""),
    [amount, A] = useState(
      f
        ? String((type === "Revise estimate" ? f.amount : balance(f)) / 100)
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
  const [slot, V] = useState(() => clone(visit(extra) || draftVisit()));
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
              name(l.person) + " · " + services(l),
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
                <B key={t} on={() => Due(et(Date.now() + t * 60000))}>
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
            l.stage = "Lost";
            l.reason = out || note;
            D.tasks
              .filter((t) => t.lead === id && pending(t))
              .forEach((t) => (t.status = "Cancelled"));
          }
          if (v) {
            v.status = "Cancelled";
            job(v.job).status = "Unscheduled";
          }
          if (type === "Cancel job") {
            if (live(j)) live(j).status = "Cancelled";
            j.status = "Cancelled";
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
          if (!a || !a.site.verified || !validSlot(slot) || (!old && live(a)))
            return fail(
              "Choose a verified open job and available technician time.",
            );
          const update = { ...slot, status: "Scheduled", job: a.id };
          if (old) Object.assign(old, update);
          else D.visits.push(update);
          a.status = "Scheduled";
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
          j.status = Boolean(v.back) !== back ? "Unscheduled" : "Completed";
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
          log(j, "Scope updated");
          persist("Services updated");
        })}
      </>
    );
  if (["Estimate", "Invoice", "Recommendation"].includes(type)) {
    const invoice = type === "Invoice",
      rec = type === "Recommendation",
      a = invoice || rec ? job(selected) : lead(selected),
      total = invoice ? a?.total : a && !rec ? price(a).total : 0;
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
              {services(a)} · {usd(total)}
            </p>
            {rec ? <Field l="Recommended work *" val={note} set={N} /> : notes}
            {!invoice && money}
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
              title: rec ? note : services(a),
              job: invoice || rec ? a.id : a.job,
              lead: invoice || rec ? a.lead : a.id,
              cust: a.cust,
              amount: cost,
              on: day(),
              events: [],
              revisions: [],
              status: invoice ? "Issued" : "Proposed",
              rec,
              note,
            };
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
            persist("Demo document created");
            if (!rec) setTimeout(() => show("Document", doc.id), 10);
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
            <div className="quote">Balance {usd(balance(f))}</div>
            {balance(f) > 0 && (
              <B tone="primary" on={() => show("Record payment", id)}>
                Record payment
              </B>
            )}
            {balance(f) < f.amount && (
              <B on={() => show("Refund", id)}>Refund</B>
            )}
            <h3>Payment history</h3>
            {f.events.map((e, i) => (
              <details key={i}>
                <summary>
                  Demo receipt #{i + 1} · {usd(e.amount)}
                </summary>
                {f.id} · {date(e.on, "num")} · {e.method} · {usd(e.amount)}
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
            {!f.rec && (
              <B on={() => show("Revise estimate", id)}>Revise estimate</B>
            )}
          </>
        )}
        {f.job && link("Open job", "jobs/" + f.job)}
        {link("All finances", "finances")}
      </>
    );
  if (f)
    return (
      <>
        {money}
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
            if (n > (refund ? f.amount - balance(f) : balance(f)))
              return fail("Amount exceeds the available balance.");
            f.events.unshift({
              amount: refund ? -n : n,
              on: day(),
              method: refund ? "Refund · " + note : method,
            });
          }
          persist(type + " saved");
          setTimeout(() => show("Document", id), 10);
        })}
      </>
    );
  return <Empty>Return to the record and try again.</Empty>;
}
createRoot(document.getElementById("root")!).render(<Layout />);
