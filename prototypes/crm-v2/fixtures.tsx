const sampleNames = [
  "Mia Bennett",
  "Eli Parker",
  "Lena Ortiz",
  "Owen Hayes",
  "Ivy Foster",
  "Noah Grant",
  "Miles Perry",
  "Leah Brooks",
  "Kai Jensen",
  "Zoe Martin",
  "Ari Quinn",
  "Sofia Wells",
  "Jon Ellis",
  "Mae Bell",
  "Clara Ross",
  "Nick Walsh",
  "Ava Reed",
  "Cleo Diaz",
  "Evan Page",
  "Nora Blake",
  "Ryan Stone",
  "Ada Meyer",
  "Luca Gray",
  "Isla Hart",
  "Nina Webb",
  "Max King",
  "Avery Test",
  "Morgan Demo",
  "Kit Sample",
  "Jude Finch",
  "June Clark",
  "Theo Ford",
  "Ian Love",
  "Kim Moon",
  "Liv Doyle",
  "Rio Nash",
  "Beau Park",
  "Jay Moss",
];
const towns = [
  ["Glastonbury", "CT", "06033"],
  ["Hartford", "CT", "06103"],
  ["West Hartford", "CT", "06107"],
  ["Manchester", "CT", "06040"],
  ["Springfield", "MA", "01103"],
  ["Providence", "RI", "02903"],
];
const profile = (i) => {
  const [first, last] = sampleNames[i].split(" ");
  return {
    first,
    last,
    phone: mask("86055501" + String(i).padStart(2, "0")),
    email: first.toLowerCase() + "." + last.toLowerCase() + "@example.invalid",
  };
};
const site = (i) => {
  const [city, state, zip] = towns[i % 6];
  return {
    ...blank(),
    street:
      11 +
      i * 3 +
      " " +
      [
        "Juniper Example Ln",
        "Cedar Sample Way",
        "Test Meadow Rd",
        "Birch Demo St",
      ][i % 4],
    city,
    state,
    zip,
    kind: "Single Family House",
    ft: "950",
    hvac: "1",
    dryer: "Standard",
    verified: true,
  };
};
function seed() {
  clockAt = instant(workday(et(Date.now()).slice(0, 10)) + "T11:45");
  const d: any = {
    leads: [],
    customers: [],
    jobs: [],
    visits: [],
    docs: [],
    tasks: [],
    audit: [],
    notices: [
      {
        id: "N1",
        text: "Reminder delivery failed · sample event",
        failed: true,
      },
    ],
    multi: false,
    role: "Owner",
    clockAt,
    today: day(),
    horizon: workday(),
  };
  const t = d.horizon;
  for (let i = 0; i < 24; i++)
    d.customers.push({
      id: "CU-" + (301 + i),
      person: profile(i),
      sites: [
        { ...site(i), id: "P" + i },
        ...(i < 4 ? [{ ...site(i + 11), id: "S" + i }] : []),
      ],
      since: add(t, -90 - i),
      source: "Website",
      notes: [],
    });
  for (let i = 0; i < 36; i++) {
    const l: any = {
      ...base(),
      id: "LD-" + (1048 - i),
      person: profile(i < 10 ? i + 26 : (i - 10) % 24),
      source: ["Website", "Phone", "Referral", "SMS"][i % 4],
      stage:
        i < 5
          ? "New"
          : i < 8
            ? "Attempted"
            : i < 10
              ? "Contacted"
              : i < 32
                ? "Booked"
                : i < 34
                  ? "Lost"
                  : "Estimate sent",
      codes: [["duct"], ["dryer"], ["chimney"], ["bundle"]][i % 4],
      created: i < 5 ? et(now() - (i + 1) * 11 * 60000) : add(t, -i) + "T09:00",
      site:
        i === 0
          ? { ...blank(), zip: "06033" }
          : i === 2
            ? { ...site(2), ft: "2500", hvac: "2", verified: false }
            : site(i),
    };
    if (i === 0) l.source = "Website";
    if (i === 2) l.codes = ["duct"];
    if (i >= 5) {
      l.last = l.created.slice(0, 11) + "10:00";
      l.history.push({
        at: l.last,
        text:
          i < 8 ? "Phone Call · No answer" : "Phone Call · Reached customer",
      });
      if (i >= 8) l.response = l.last;
    }
    if (i >= 5 && i <= 9)
      d.tasks.push({
        id: "R" + i,
        lead: l.id,
        title: "Call " + name(l.person),
        due: et(now() + (i - 8) * 3600000),
        status: "Open",
        rep: owner,
      });
    if (l.stage === "Lost") l.reason = i === 32 ? "Price" : "Timing";
    if (i >= 10 && i < 32) {
      const n = i - 10,
        c = d.customers[n < 20 ? n : n - 20];
      l.cust = c.id;
      l.pid = c.sites[0].id;
      l.site = clone(c.sites[0]);
      l.person = clone(c.person);
      l.codes = [["duct"], ["bundle"], ["dryer"], ["chimney"]][n % 4];
      let start = t;
      for (let k = 3; k < n && n < 10; k++) start = workday(add(start, 1));
      if (n >= 10) {
        for (let k = 9; k < n; k++) {
          start = add(start, -1);
          if (!weekday(start)) start = add(start, -1);
        }
      }
      const status =
        n === 1
          ? "In progress"
          : n === 0 || n >= 12
            ? "Completed"
            : n === 10
              ? "Cancelled"
              : n === 4
                ? "Unconfirmed"
                : "Scheduled";
      const j = {
        id: "JB-" + (822 - n),
        lead: l.id,
        cust: c.id,
        site: clone(l.site),
        pid: l.pid,
        codes: l.codes,
        total: price(l).total,
        notes: [],
        extras: [],
        created: l.created.slice(0, 10),
        status: n === 11 ? "Unscheduled" : status,
        history: [],
        quote: "",
        discount: "",
      };
      l.job = j.id;
      if (status === "Completed") {
        j.performed = services(j);
        j.closedOn = start;
      }
      l.qualified = true;
      l.stage =
        status === "Cancelled"
          ? "Cancelled"
          : n === 11 || n === 4 || n === 5
            ? "Awaiting scheduling"
            : "Booked";
      d.jobs.push(j);
      if (n !== 11)
        d.visits.push({
          id: "V" + n,
          job: j.id,
          date: start,
          time: n < 4 ? [540, 675, 810, 945][n] : 600,
          duration: [90, 105, 60, 90][n % 4],
          buffer: 15,
          worker: n === 5 ? "" : owner,
          status,
          note: "",
          checks: [],
          photos: [],
        });
      if (status === "Completed") {
        const amount = j.total,
          paid = n === 0 || n > 15 ? amount : n === 14 ? 5000 : 0;
        d.docs.push({
          id: "INV-" + (502 - n),
          kind: "Invoice",
          job: j.id,
          cust: c.id,
          lead: l.id,
          title: services(j),
          amount,
          on: start,
          events: paid
            ? [{ on: start, amount: paid, method: "Demo card" }]
            : [],
          revisions: [],
          status: "Issued",
        });
      }
    }
    l.requested = services(l);
    l.original = {
      person: clone(l.person),
      site: clone(l.site),
      service: l.requested,
    };
    d.leads.push(l);
    if (i >= 34)
      d.docs.push({
        id: "EST-" + i,
        kind: "Estimate",
        lead: l.id,
        title: l.requested,
        on: add(day(), -1),
        amount: price(l).total,
        status: "Proposed",
        revisions: [],
        events: [],
      });
  }
  for (const rows of [d.leads, d.jobs, d.customers, d.tasks, d.visits, d.docs])
    for (const row of rows) row.fixture = true;
  for (const v of d.visits)
    if (v.worker && v.status !== "Unconfirmed")
      v.bookedOn = d.jobs.find((j) => j.id === v.job).created;
  for (const f of d.docs.filter((x) => x.kind === "Invoice")) {
    Object.assign(f, snapshot(d.jobs.find((j) => j.id === f.job)));
    for (const e of f.events) e.id = uid("RC");
  }
  return d;
}
