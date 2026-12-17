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
  route = location.hash.slice(1).replaceAll("%20", " ") || "home";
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
let writing = false;
function persist(msg, to = "", after = null) {
  if (writing || storageProblem) return;
  D.audit.unshift({ at: et(), text: msg, actor: staff() ? tech : owner });
  D.version = crypto.randomUUID();
  D.clockAt = clockAt;
  const pending = JSON.stringify(D);
  writing = true;
  if (!pop) draw();
  function stop(message) {
    writing = false;
    pop = null;
    toast = "";
    storageProblem = message;
    draw();
  }
  function save() {
    try {
      if (localStorage.getItem(key) !== stored)
        return stop(
          "This tab is outdated. Your last change was not saved. Reload the latest demo.",
        );
      localStorage.setItem(key, pending);
      stored = pending;
    } catch {
      return stop(
        "Storage failed. Your last change was not saved. Check browser storage and reload.",
      );
    }
    writing = false;
    toast = msg;
    clearTimeout(timer);
    timer = setTimeout(() => {
      toast = "";
      draw();
    }, 3600);
    show(null);
    if (to) go(to);
    after?.();
  }
  if (navigator.locks)
    navigator.locks
      .request(key, save)
      .catch(() => stop("Storage lock failed. Reload the demo."));
  else save();
}
document.addEventListener(
  "click",
  (e) => {
    if (writing) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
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
  React.useLayoutEffect(() => {
    if (!pop) document.querySelector("h1")?.focus({ preventScroll: true });
  }, [route]);
  useEffect(() => {
    function change() {
      route = location.hash.slice(1).replaceAll("%20", " ") || "home";
      err = "";
      pop = null;
      draw();
      window.scrollTo(0, 0);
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
    if (route !== (location.hash.slice(1).replaceAll("%20", " ") || "home"))
      change();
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
  if (storageProblem)
    return (
      <main>
        <div className="canvas">
          <h1>Demo paused</h1>
          <p role="alert">{storageProblem}</p>
          <B on={() => location.reload()}>Reload latest demo</B>
        </div>
      </main>
    );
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
            <button className="demo" onClick={() => show("Demo clock")}>
              {clockAt ? "Demo clock" : "Live clock"} · {date(day())} ·{" "}
              {clock(nowM())} ET
            </button>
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
