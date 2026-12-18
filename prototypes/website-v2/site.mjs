import { readFileSync } from "node:fs";
const load = (file) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
export const { services: list, terms: t } = load(
  "./WEBSITE_COMMERCIAL_BASELINE.json",
);
const legal = load("./legal.json");
const photos = Object.entries(load("../../src/cms/projects.json"))
  .filter(([, p]) => p.active === "yes")
  .map(([key, p]) => ({ ...p, key: key.split("/")[1] }))
  .sort((a, b) => a.order - b.order);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const by = (id) => list.find((s) => s.id === id || s.slug === id);
const icons = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  phone:
    "M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2Z",
  sms: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-6 4zM8 9h8m-8 4h5",
  pin: "M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  estimate: "M7 4H4v18h16V4h-3M8 2h8v5H8ZM8 12h8m-8 5h6",
  menu: "M2 6h20M2 12h20M2 18h20",
  close: "m5 5 14 14M19 5 5 19",
  check: "m4 12 6 6L21 6",
  shield: "M12 2 3 6v5q1 8 9 11 8-3 9-11V6ZM8 12l3 3 5-6",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  duct: "M2 9V4h20v8h-2M5 12H2V9h20m-14 3v3q0 4-4 4m8-7v9m4-9v3q0 4 4 4M6 7h.2M9 7h.2",
  dryer:
    "M4 2h16v20H4ZM4 7h16M7 4.5h.2M10 4.5h.2M17 14.5a5 5 0 1 1-10 0 5 5 0 1 1 10 0M7 15q2-2 5 0t5 0",
  chimney:
    "M2 21h20M4 21V11H2V7h20v4h-2v10M4 11h16M6 7V2h5v5m-3 14v-4a4 4 0 0 1 8 0v4",
  home: "M2 11 12 2l10 9M5 9v12h14V9m-9 12v-7h4v7",
  expand: "M3 9V3h6M3 3l7 7M21 15v6h-6m6 0-7-7",
  drag: "m8 7-5 5 5 5m8-10 5 5-5 5",
  down: "m6 9 6 6 6-6",
  back: "M20 12H4m7-7-7 7 7 7",
};
function icon(k) {
  return `<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const links = {
  "/services.html": "Services",
  "/pricing.html": "Pricing",
  "/before-after.html": "Before & After",
  "/service-areas.html": "Service Areas",
  "/about.html": "About",
  "/faq.html": "FAQ",
};
const headings = {
  "/": "Professional Air Duct, Dryer Vent &amp; Chimney Cleaning",
  "/services.html": "Find the right service",
  "/pricing.html": "Services &amp; pricing",
  "/service-areas.html": "Service areas in CT, MA &amp; RI",
  "/faq.html": "Frequently asked questions",
  "/about.html": "About Cleanbury",
  "/before-after.html": "Before &amp; after",
  "/privacy": "Privacy policy",
  "/terms": "Terms of service",
};
export const routes = {
  ...headings,
  ...Object.fromEntries(list.map((s) => [s.url, s.publicName || s.name])),
};
const nav = (p) =>
  Object.entries(links)
    .map(
      ([url, label]) =>
        `<a href="${url}"${url === p ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");
const logo = `<a href="/" class="logo"><img width="168" height="67" src="/assets/cleanbury.webp" alt="Cleanbury home"></a>`;
const estimate = (id = "", label = "Get an Estimate", cls = "") =>
  `<button class="btn ${cls}" ${label === "Estimate" ? 'aria-label="Estimate for ' + esc(by(id).name) + '"' : ""} data-estimate="${esc(id)}">${label} ${icon("arrow")}</button>`;
const contact = (type = "phone", text = "(860) 854-3909") =>
  `<a class="direct" href="${type === "phone" ? "tel" : "sms"}:+18608543909">${icon(type)}${text}</a>`;
const more = (href, label) =>
  `<a class="more" href="${href}">${label} ${icon("arrow")}</a>`;
const close = `<button type="button" class="round" data-close aria-label="Close dialog">${icon("close")}</button>`;
const intro = (tag, title, copy = "") =>
  `<div class="intro"><span class="kicker">${tag}</span><h1>${title}</h1>${copy ? `<p class="lead">${copy}</p>` : ""}</div>`;
const sizeNotes = {
  duct: "Up to 1,000 sq. ft., one HVAC system. Includes all supply and return vents.",
  dryer:
    "One standard dryer vent. Long runs, bends and roof access may cost extra.",
  chimney:
    "One wood-burning fireplace or stove with one flue. Standard sweeping.",
};
const pricingNotes = {
  duct: sizeNotes.duct + " Furnace and HVAC component cleaning are excluded.",
  dryer:
    sizeNotes.dryer +
    " Includes inspection, exterior hood check and airflow verification.",
  chimney:
    sizeNotes.chimney +
    " Specialized cleaning may cost extra with your approval.",
  "fresh-home":
    "Save $40 on standard duct and dryer vent cleaning. No other promotions or discounts. " +
    by("fresh-home").conditions,
};
function essentials() {
  return `<div class="three">${Object.entries(sizeNotes)
    .map(([k, note]) => {
      let s = by(k);
      return `<section><div class="symbol">${icon(k)}</div><h3><a href="${s.url}">${s.name}</a></h3><p class="price">Starting at <b>$${s.amountCents / 100}</b></p><p>${note}</p><div class="actions">${more(s.url, "What’s included")}<button class="more" aria-label="Estimate for ${s.name}" data-estimate="${k}">Estimate</button></div></section>`;
    })
    .join("")}</div>`;
}
function pack() {
  return `<section class="pack"><div><span class="kicker">Save $40</span><h2>Fresh Home Bundle</h2><p>Standard Air Duct Cleaning + Dryer Vent Cleaning</p><p>Up to 1,000 sq. ft., one HVAC system and one standard dryer vent. Extras require approval. No other discounts or promotions.</p></div><div><div class="total"><s>$319</s> $279</div>${estimate("fresh-home", "Request bundle", "lime")}${more(by("fresh-home").url, "See bundle details")}</div></section>`;
}
const faq = (rows) =>
  `<div class="accord">${rows.map(([q, a]) => `<details><summary>${esc(q)}${icon("down")}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const help = [
  [
    "My dryer needs a second cycle.",
    "Longer drying times can have several causes. Compare the two options and tell us when the change started.",
    ["dryer", "deep"],
  ],
  [
    "My home is over 1,000 sq. ft.",
    "The $220 starting price covers up to 1,000 sq. ft. with one system. Ask for a written estimate based on size, system count and access.",
    ["duct", "residential-duct"],
  ],
  [
    "I’ve just moved in.",
    "Compare standard duct and dryer vent cleaning with the Fresh Home Bundle. Check any previous service records first.",
    ["fresh-home", "duct"],
  ],
  [
    "I notice an odor.",
    "Ask about the source before choosing odor control. Deodorizing and antimicrobial treatment are separate. Antimicrobial treatment is unavailable.",
    ["deodorize", "duct"],
  ],
  [
    "I use a fireplace.",
    "Compare cleaning the fireplace itself with sweeping or inspecting the flue.",
    ["fireplace", "chimney", "inspection"],
  ],
  [
    "I manage a commercial property.",
    "Start with your building’s ductwork or the particular HVAC equipment you want reviewed.",
    ["commercial-duct", "hvac"],
  ],
];
function guide() {
  return `<section class="two guide" id="guide"><div><span class="kicker">Service guide</span><h2>Where should I start?</h2><p>Choose what sounds familiar, or ask us for help.</p>${estimate("other", "Help me choose", "light")}</div><div class="accord">${help.map(([q, a, ids]) => `<details><summary>${q}${icon("down")}</summary><p>${a}</p>${ids.map((id) => more(by(id).url, by(id).name)).join("")}</details>`).join("")}</div></section>`;
}
function pic(p, after, large = false) {
  const side = after ? "after" : "before",
    base = "/assets/project-" + p.key + "-" + side + "-";
  return `<img width="960" height="${["main-2", "return-2"].includes(p.key) ? 720 : 1280}" src="${base}720.webp" srcset="${[360, 720, 960].map((n) => base + n + ".webp " + n + "w").join(",")}" sizes="${large ? "(max-width: 850px) 92vw, 48vw" : "(max-width: 720px) 92vw, 580px"}" alt="${esc(after ? p.afterAlt : p.beforeAlt)}" ${large ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}
function shot(p, large = false) {
  const before = p.key === "main-1" ? "During cleaning" : "Before";
  return `<figure data-kind="${p.category}"><div class="slide">${pic(p, true, large)}<div class="left">${pic(p, false, large)}</div><span class="badge">${before}</span><span class="badge right">After</span><div class="knob">${icon("drag")}</div><input type="range" min="0" max="100" value="50" aria-label="Compare ${p.name} photos" aria-valuetext="50% ${before}, 50% after"></div><figcaption><span>${p.name}</span><button class="enlarge" aria-label="Enlarge ${p.name} photos">${icon("expand")} Enlarge</button></figcaption></figure>`;
}
function album(items = photos) {
  return `<div class="album">${items.map((p) => shot(p)).join("")}</div>`;
}
function zip() {
  return `<form id="coverage-form" method="dialog"><label for="postal">Check your ZIP code</label><div class="line"><input id="postal" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" required maxlength="5" placeholder="06033"><button class="btn">Check ZIP code</button></div><p role="status"></p><button type="button" data-estimate="" class="more" hidden>Get an Estimate ${icon("arrow")}</button></form>`;
}
const map = `<img class="map" src="/assets/coverage.svg" width="680" height="435" loading="lazy" alt="All of Connecticut, Massachusetts and Rhode Island are served.">`;
const conditions = `<p>Size, configuration, access and condition can affect the final price. Written estimates are available on request. Extra work and charges require your approval in advance.</p>`;
const coverage = `<p>We serve every ZIP code in Connecticut, Massachusetts and Rhode Island. No travel fees or mileage surcharges. We’ll confirm scheduling with you.</p>`;
function policies() {
  return `<section class="two policies"><div id="discounts"><h2>10% discount</h2><p>${esc(t.discounts)}</p></div><div id="warranty"><h2>30-day workmanship warranty</h2><p>${esc(t.warranty)}</p></div></section>`;
}
const house = `<img src="/house.svg" class="house" width="700" height="490" alt="Illustration of a New England home">`;

function home(b) {
  return `<section class="hero${b ? " second" : ""}"><div class="wrap heroInner"><div><span class="kicker">${icon("pin")} Glastonbury, Connecticut</span>
<h1>Professional Air Duct, <span>Dryer Vent &amp;</span> <em>Chimney Cleaning</em></h1>
<p class="lead">Serving every ZIP in Connecticut, Massachusetts and Rhode Island. No travel fees. Compare starting prices and real Cleanbury project photos.</p>
<div class="quick">${Object.keys(sizeNotes)
    .map(
      (id) =>
        `<a href="${by(id).url}"><span>${by(id).name}</span>From <b>$${by(id).amountCents / 100}</b></a>`,
    )
    .join("")}</div>
<p class="threshold">Duct pricing starts with one HVAC system and up to 1,000 sq. ft.</p>
<div class="actions">${estimate()}${more("/pricing.html", "See pricing")}</div>
</div>${
    b
      ? house
      : shot(
          photos.find((p) => p.key === "return-1"),
          true,
        )
  }</div></section>
<div class="wrap"><section class="offers"><div class="row"><h2>Our cleaning services</h2>${more("/services.html", "All services")}</div>${essentials()}${conditions}</section>${pack()}${guide()}</div>
<section class="tint"><div class="wrap pad"><span class="kicker">On the job</span><div class="row"><h2>Inside the vents</h2>${more("/before-after.html", "See all projects")}</div>${album(["dryer-2", "return-3"].map((k) => photos.find((p) => p.key === k)))}</div></section>
<div class="wrap"><section class="steps"><h2>How it works</h2><ol><li><h3>Tell us what you need</h3>Send your ZIP code and a way to reach you. You can ask for help choosing a service.</li><li><h3>Review the price</h3>We’ll discuss the work and access with you. Ask for a written estimate before scheduling.</li><li><h3>See the work</h3>Standard duct and dryer vent cleaning include photos. You approve any extras before work begins.</li></ol></section>
<section class="two zone"><div><span class="kicker">Service areas</span><h2>From our home in Glastonbury to yours</h2>${coverage}${more("/service-areas.html", "Check your ZIP")}</div>${map}</section>
<section class="two"><div><span class="kicker">Why Cleanbury</span><h2>Know what’s covered</h2><p>Eligible cleaning work comes with a 30-day workmanship warranty. See the exclusions and the terms for our 10% discount.</p>${more("/faq.html", "Service terms & FAQ")}</div>${faq(t.faq.slice(0, 3))}</section></div>`;
}
function groups(pricing = false) {
  const cats = ["Air Duct", "Dryer Vent", "Chimney", "HVAC", "Bundle"];
  return `<nav class="jump" aria-label="Service categories">${cats.map((c, i) => `<a href="#cat${i}">${c}</a>`).join("")}</nav>${cats
    .map(
      (cat, i) =>
        `<section id="cat${i}" class="catalog"><h2 id="${["air-duct", "dryer-vent", "chimney-fireplace", "hvac", "bundle"][i]}">${cat === "Bundle" ? "Bundle" : cat + " services"}</h2>${list
          .filter((s) => s.available && s.category === cat)
          .map(
            (s) =>
              `<div class="entry" data-service="${s.id}"><div><h3><a href="${s.url}">${esc(s.publicName || s.name)}</a></h3><p>${esc(pricing ? pricingNotes[s.id] || s.conditions : s.summary)}</p></div><strong>${esc(s.available ? s.price : "Unavailable")}</strong>${pricing && s.available ? estimate(s.id, "Estimate", "light") : more(s.url, "Details")}</div>`,
          )
          .join("")}</section>`,
    )
    .join("")}`;
}
function service(s) {
  const title = s.publicName || s.name;
  const items = photos.filter((p) =>
    s.id === "fresh-home" ? p.featured === "yes" : p.service === s.id,
  );
  const extras = items.slice(1);
  const related = s.related.map(by);
  return `<div class="wrap"><div class="crumb"><a href="/services.html">All services</a> / ${s.category}</div>
 <section data-service="${s.id}" class="service ${items.length ? "withPhoto" : ""}"><div>${intro(s.category === "Bundle" ? "Save $40" : s.category + " services", esc(title), esc(s.summary))}
 <p class="rate">${esc(s.available ? s.price : "Currently unavailable")}</p>
 ${s.available ? `<p>${esc(s.conditions)}</p><div class="actions">${estimate(s.id)}${more("#scope", "Review service details")}</div>` : `<p>Antimicrobial treatment is unavailable. Ask about duct cleaning or odor control separately.</p>${more(by("duct").url, "Air Duct Cleaning")} ${more(by("deodorize").url, "Air Duct Deodorizing")}`}</div>${items.length ? shot(items[0], true) : ""}</section>
 <div id="scope" class="read"><h2>${s.available ? "What to expect" : "Availability"}</h2><p>${esc(s.description)}</p>
 ${
   s.available
     ? `<div class="divide"><h3>Scope of work</h3><p>${esc(s.included)}</p></div><div class="divide"><h3>Limits &amp; exclusions</h3><p>${esc(s.excluded)}</p></div>
 <div class="divide"><h3>Price &amp; approval</h3><p>${esc(s.discounts)}</p>${conditions}${more("/faq.html#discounts", "Discounts & warranty")}</div>`
     : ""
 }
 <h2>Compare your options</h2><p>${esc(s.compare)}</p>${related.map((r) => more(r.url, esc(r.publicName || r.name))).join("")}${s.id === "deodorize" ? more(by("sanitize").url, "Air Duct Sanitizing availability") : ""}
 ${s.faq.length ? `<h2>Questions about this service</h2>${faq(s.faq)}` : ""}
 ${s.available ? `<div class="actions"><p>${esc(s.next)}</p>${estimate(s.id)}</div>` : ""}
 </div>
 ${extras.length ? `<section class="pad"><div class="row"><h2 id="projects">More from our projects</h2>${more("/before-after.html", "All photos")}</div>${album(extras)}</section>` : ""}</div>`;
}
function content(path, b) {
  if (path === "/") return home(b);
  if (path === "/privacy" || path === "/terms")
    return `<article class="wrap legal"><p>These policies describe the live website. This local preview sends no requests to Cleanbury.</p>${legal[path.slice(1)]}</article>`;
  const s = list.find((x) => x.url === path);
  if (s) return service(s);
  const h = headings[path];
  let body = "";
  if (path === "/services.html")
    body =
      intro(
        "All services",
        h,
        "Explore cleaning, inspections, repairs and installation. Start with a system below or use the service guide.",
      ) +
      more("#guide", "Help me choose") +
      groups() +
      guide();
  if (path === "/pricing.html")
    body =
      intro(
        "Estimates & scope",
        h,
        "See what the starting price covers. For a larger home or more than one HVAC system, request a written estimate.",
      ) +
      conditions +
      more("#discounts", "10% discount & warranty terms") +
      groups(true) +
      policies();
  if (path === "/faq.html")
    body = intro("Service terms", h) + faq(t.faq) + policies() + guide();
  if (path === "/before-after.html")
    body =
      intro(
        "Our work",
        h,
        "Drag the divider or use the arrow keys. Enlarge for uncropped views of the same section. Angles and lighting can vary.",
      ) +
      `<div class="jump" role="group" aria-label="Filter projects">${["All", ...new Set(photos.map((p) => p.category))].map((c) => `<button data-filter="${c}" aria-pressed="${c === "All"}">${c}</button>`).join("")}</div><p id="matches" role="status">7 projects</p><div id="photoQuote" hidden>${estimate("duct", "Estimate", "light")}</div>` +
      album() +
      `<div class="actions">${more(by("duct").url, "Air Duct Cleaning")}${more(by("dryer").url, "Dryer Vent Cleaning")}</div>`;
  if (path === "/service-areas.html")
    body = `<section class="two territory"><div>${intro("One team, three states", h)}${coverage}${zip()}</div>${map}</section><div class="read"><h2>Planning a visit</h2><p>Based in Glastonbury, we serve communities from Hartford to Boston and Providence.</p><p>Our ZIP lookup is a quick guide. If it doesn’t recognize your ZIP, we can confirm your location directly. The schedule depends on availability.</p>${conditions}<div class="actions">${contact()}${contact("sms", "Text Us")}</div></div>`;
  if (path === "/about.html")
    body = `<div class="two"><div>${intro("Glastonbury, CT · Since 2022", h, "Cleaner Homes. Safer Systems. Better Air.")}<p>Founded in Glastonbury in 2022, Cleanbury serves homeowners across Connecticut, Massachusetts and Rhode Island. Our technicians respect your property, explain the scope and ask before doing any additional work. Written estimates are available on request.</p>${more("/before-after.html", "See our work")}</div>${house}</div><div class="read"><h2 id="maintenance">Planning your annual home maintenance</h2><p>Review your systems once a year. When service makes sense depends on condition and use. Ask us about annual maintenance reminders.</p>${faq(
      [
        ["Air ducts", "Consider any changes in airflow or visible buildup."],
        [
          "Dryer vent",
          "If clothes take longer to dry, ask about the vent and exterior hood.",
        ],
        [
          "Chimney",
          "Review fireplace use and the last inspection before heating season.",
        ],
      ],
    )}<h2>Returning customers &amp; referrals</h2><p>Thank you for recommending us. Ask about referral rewards and returning customer offers when you contact us.</p>${more("/faq.html", "Service terms & warranty")}</div>`;
  return `<div class="wrap inner">${body}</div>`;
}
function forms() {
  return `<dialog id="quote" aria-labelledby="qtitle"><div class="dialogHead"><h2 id="qtitle">Get an Estimate</h2>${close}</div>
 <p>Local demonstration only. Use sample details. Nothing will be sent or booked.</p>
 <p id="context" role="status" hidden></p>
 <form method="dialog" id="estimate"><p class="full">* Required. Provide a phone number or email.</p>
 <label class="full">Service *<select name="requestedCode" required><option value="">Select a service</option>${list
   .filter((s) => s.available)
   .map((s) => `<option value="${s.id}">${esc(s.name)}</option>`)
   .join(
     "",
   )}<option value="other">Other service / Not sure yet</option></select></label>
 <label>First name *<input autocomplete="given-name" name="firstName" required maxlength="80"></label>
 <label>Last name (optional)<input autocomplete="family-name" name="lastName" maxlength="80"></label>
 <label>Phone<input type="tel" autocomplete="tel" placeholder="(860) 555-0110" name="phone" aria-describedby="result" maxlength="32"></label>
 <label>Email<input type="email" aria-describedby="result" autocomplete="email" name="email" maxlength="254"></label>
 <label class="full">Service address (optional)<input name="street" autocomplete="street-address" maxlength="160" placeholder="Street address, apartment or suite"></label>
 <label>ZIP code *<input name="zip" autocomplete="postal-code" inputmode="numeric" required pattern="[0-9]{5}" maxlength="5" title="Five digits"></label>
 <label class="full">Additional Information (optional)<textarea name="comments" rows="2" maxlength="2000" placeholder="Any other details? Please omit sensitive information."></textarea></label>
 <label hidden>Leave empty<input name="company" autocomplete="off" tabindex="-1"></label>
 <label class="full agree"><input type="checkbox" required name="consent"> I agree that Cleanbury may contact me about this request. No marketing signup. *</label>
 <div class="full"><a target="_blank" rel="noopener" href="/privacy">Privacy policy</a> · <a target="_blank" rel="noopener" href="/terms">Terms of service</a></div>
 <button class="btn full" type="submit">Preview request ${icon("arrow")}</button></form>
 <p role="status" id="result" tabindex="-1"></p>
 </dialog><dialog id="zoom" aria-labelledby="photoTitle"><div class="dialogHead"><h2 id="photoTitle">Compare photos</h2>${close}</div><div class="pair"></div></dialog>
 <dialog id="contact" aria-labelledby="contactTitle"><div class="dialogHead"><h2 id="contactTitle">Contact Cleanbury</h2>${close}</div><p></p><p>This local demo won’t open another app or send anything.</p></dialog>`;
}

export function meta(p) {
  const s = list.find((x) => x.url === p);
  const options = {
    "/air-duct-cleaning.html": [
      "Air Duct Cleaning in CT, MA & RI",
      "Starting at $220 for up to 1,000 sq. ft. and one HVAC system. See what’s included, exclusions and real duct photos.",
    ],
    "/fresh-home-bundle.html": [
      "Fresh Home Bundle – Air Duct & Dryer Vent Cleaning",
      "See the $279 Fresh Home Bundle scope, limits and $40 savings for one HVAC system and one standard dryer vent in homes up to 1,000 sq. ft.",
    ],
    "/air-duct-sanitizing.html": [
      "Air Duct Sanitizing availability",
      "Air Duct Sanitizing is currently unavailable. Learn how it differs from Air Duct Deodorizing.",
    ],
    "/": [
      "Air Duct, Dryer Vent & Chimney Cleaning in CT, MA & RI",
      "See starting prices and real projects from Cleanbury. Every ZIP in Connecticut, Massachusetts and Rhode Island is covered with no travel fees.",
    ],
    "/pricing.html": [
      "Cleaning Prices & What’s Included",
      "Compare duct cleaning from $220, dryer vent cleaning from $99 and chimney cleaning from $119. See package limits and eligible discounts.",
    ],
    "/services.html": [
      "Cleaning, Repair & Inspection Services",
      "Choose a service for your ducts, dryer vent, chimney or HVAC system. Compare related options, scope, costs and availability.",
    ],
    "/service-areas.html": [
      "Service Areas & ZIP Lookup | CT, MA & RI",
      "Check your ZIP code. Cleanbury serves every ZIP in Connecticut, Massachusetts and Rhode Island with no travel fees.",
    ],
    "/about.html": [
      "About Cleanbury in Glastonbury, CT",
      "Learn about our Connecticut roots, written estimates, project photos and how we handle additional work.",
    ],
    "/before-after.html": [
      "Duct & Dryer Vent Cleaning Before and After",
      "Compare seven Cleanbury projects. Inspect return ducts, main ductwork and dryer vents in close-up photos taken on the job.",
    ],
    "/faq.html": [
      "Cleaning FAQ, Discounts & Workmanship Warranty",
      "Read the 30-day warranty conditions, eligibility for the 10% discount and how Cleanbury handles changes to an estimate.",
    ],
    "/terms": [
      "Terms of Service",
      "Read how service requests, estimates, approval of additional work and concerns about service are handled.",
    ],
    "/privacy": [
      "Privacy Policy",
      "Read how Cleanbury processes, protects and retains service request information and how to request a correction.",
    ],
  };
  const [name, desc] = options[p] || [s?.publicName || s?.name, s?.summary];
  return {
    title: name + (p === "/about.html" ? "" : " | Cleanbury"),
    desc,
    canonical: "https://cleanburycleaning.com" + p,
  };
}
function head(m) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(m.title)}</title><meta name="description" content="${esc(m.desc)}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${m.canonical}"><link rel="icon" href="/assets/cleanbury-48.png"><link rel="stylesheet" href="/style.css"></head>`;
}
export function render(p, b = false) {
  const item = list.find((s) => s.url === p),
    code = item?.available ? item.id : "";
  return (
    head(meta(p)) +
    `<body id="home"><a class="skip" href="#main">Skip to content</a>
 <div class="strip"><div class="wrap"><a href="/service-areas.html">${icon("pin")}CT, MA &amp; RI <span>·</span> No travel fees</a><span>${icon("clock")}Mon–Sat, 9 AM–6 PM ET</span>${contact("sms", "Text Us")}</div></div>
 <header><div class="wrap">${logo}<nav id="nav" aria-label="Main">${nav(p)}</nav>${contact()}${estimate(code)}<button class="round menu" aria-controls="nav" aria-expanded="false" aria-label="Menu">${icon("menu")}</button></div></header>
 <main id="main" tabindex="-1">${content(p, b)}</main>
 <footer><div class="wrap"><section class="row ready"><h2>${item?.available ? "Request an estimate" : "How can we help?"}</h2><div class="actions">${contact()}${estimate(code, "Get an Estimate", "lime")}</div></section>
 <div class="foot"><div>${logo}<p>Serving Connecticut, Massachusetts and Rhode Island.</p></div><div><h3>Get in touch</h3>${contact()}${contact("sms", "Text Us")}<a href="mailto:CleanburyCleaning@gmail.com">CleanburyCleaning@gmail.com</a><p>2389 Main St, Suite 100<br>Glastonbury, CT 06033</p><p>Monday–Saturday, 9 AM–6 PM ET</p></div><div><h3>Explore</h3>${nav("")}</div><div><h3>Good to know</h3><a href="/fresh-home-bundle.html">Fresh Home Bundle</a><a href="/faq.html#discounts">Discounts</a><a href="/faq.html#warranty">Workmanship warranty</a><a href="/services.html#guide">Help me choose</a></div></div>
 <div class="row fine"><span>© 2026 Cleanbury Professional Cleaning Services</span><a href="/privacy">Privacy policy</a><a href="/terms">Terms of service</a></div></div></footer>
 <div class="mobilebar">${contact("phone", "Call Now")}${contact("sms", "Text Us")}<button data-estimate="${code}">${icon("estimate")}Get an Estimate</button></div>${forms()}<script src="/ui.js" defer></script></body></html>`
  );
}
export function compare() {
  return (
    head({
      title: "Cleanbury · Design review",
      desc: "Local screen comparison",
      canonical: "https://cleanburycleaning.com/",
    }) +
    `<body class="review"><header><div class="wrap">${logo}<h1>Website 2.0</h1><a class="more" id="open" href="/" target="_blank" rel="noopener">Open page ${icon("arrow")}</a></div></header><main>
 <div class="box"><label>Screen <select id="screen">${Object.entries(routes)
   .map(([p, h]) => `<option value="${p}">${h}</option>`)
   .join(
     "",
   )}<option value="/?estimate=1">Estimate form</option><option value="/?direction=B">Home B · Illustrated</option></select></label><div><button id="desk" aria-pressed="true">Desktop</button><button id="mob" aria-pressed="false">Mobile</button></div><div><button id="both" aria-pressed="true">Compare</button><button id="new" aria-pressed="false">Website 2.0</button></div></div>
 <div class="views"><section><h2>Current · screenshot</h2><div id="still" tabindex="0" role="region" aria-label="Current website screenshot"></div></section><section><h2>Website 2.0 · interactive</h2><div id="frame"></div></section></div></main><script src="/review.js" defer></script></body></html>`
  );
}
