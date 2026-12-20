import { preferences } from "../analytics/preferences.ts";
import {
  settings,
  price,
  money,
  amounts,
  type Site,
  type Fields,
} from "./model.ts";
import { estimateForm } from "./estimate.ts";
import { offers, portfolio, type Photo, type Offer } from "./offers.ts";
import { cmsFaq, cmsTerms, pageCopy } from "./website2.ts";
import {
  head,
  heroSizes,
  heroSources,
  pathFor,
  esc,
  media,
} from "./website-head.ts";
const icons: Record<string, string> = {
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
function icon(k: string) {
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

type Options = {
  site: Site;
  slug: string;
  index: boolean;
  online: boolean;
  preview: boolean;
  analytics?: { saved?: string };
  legal?: string;
};
// All fragments are built per request from one publication. Only the server-rendered
// legal component may supply markup. Editorial fields always enter as text.
export function website({
  site,
  slug,
  index,
  online,
  preview,
  legal,
  analytics,
}: Options) {
  const enabled = !!analytics && online && index && !preview;
  const p = pathFor(slug);
  const list = offers(site),
    photos = portfolio(site, online);
  const biz = site[settings],
    tel = "+1" + biz.phone.replace(/\D/g, "");
  const t = {
    ...cmsTerms(site),
    faq: cmsFaq(site, slug),
  };
  const page = pageCopy(site, slug);
  const by = (id: string) => {
    const offer = list.find((s) => s.id === id);
    if (!offer) throw Error("Invalid offer");
    return offer;
  };
  const { combined, savings } = amounts(site);
  const save = money(savings);
  const charge = (id: string) => money(price(site, id));
  const hero = photos.find((x) => x.featured === "yes") || photos[0];
  const highlights = photos
    .filter((x) => x !== hero && (x.featured === "yes" || x.key === "return-3"))
    .slice(0, 2);
  const item = list.find((x) => x.slug === slug);
  const record = [
    site["Pages/" + slug],
    item && site["Services/" + item.id],
  ].find((row) => row?.image);
  const illustration = record
    ? `<img class="house" src="${media(record.image, preview)}" alt="${esc(record.imageAlt)}">`
    : "";
  const nav = (p: string) =>
    Object.entries(links)
      .map(
        ([url, label]) =>
          `<a href="${url}"${url === p ? ' aria-current="page"' : ""}>${label}</a>`,
      )
      .join("");
  const logo = `<a href="/" class="logo"><img width="168" height="67" src="/assets/cleanbury.webp" alt="Cleanbury home"></a>`;
  const estimate = (id = "", label = "Get an Estimate", cls = "") =>
    `<button class="btn ${cls}" ${label === "Estimate" && id && id !== "other" ? 'aria-label="Estimate for ' + esc(by(id).name) + '"' : ""} data-estimate="${esc(id)}">${esc(label)} ${icon("arrow")}</button>`;
  const contact = (type = "phone", text = biz.phone) =>
    `<a class="direct" href="${type === "phone" ? "tel" : "sms"}:${tel}">${icon(type)}${esc(text)}</a>`;
  const more = (href: string, label: string) =>
    `<a class="more" href="${href}">${esc(label)} ${icon("arrow")}</a>`;
  const intro = (tag: string, title: string, copy = "") =>
    `<div class="intro"><span class="kicker">${tag}</span><h1>${title}</h1>${copy ? `<p class="lead">${copy}</p>` : ""}</div>`;
  const sizeNotes: Fields = {
    duct: "Up to 1,000 sq. ft., one HVAC system. Includes all supply and return vents.",
    dryer:
      "One standard dryer vent. Long runs and complex bends can cost extra. Roof access is quoted separately.",
    chimney:
      "One wood-burning fireplace or stove with one flue. Standard sweeping.",
  };
  const pricingNotes: Fields = {
    deodorize:
      "For odor control when appropriate after cleaning. Cleaning is priced separately.",
    duct: sizeNotes.duct + " Furnace and HVAC component cleaning are excluded.",
    dryer:
      sizeNotes.dryer +
      " Includes inspection, exterior hood check and airflow verification.",
    chimney:
      sizeNotes.chimney +
      " Specialized cleaning may cost extra with your approval.",
    "fresh-home":
      `Save ${save} on standard air duct and dryer vent cleaning, which start at ${money(combined)} together. ` +
      by("fresh-home").conditions,
  };
  function essentials() {
    return `<div class="three">${Object.entries(sizeNotes)
      .map(([k, note]) => {
        const s = by(k);
        if (!s.available) return "";
        return `<section><div class="symbol">${icon(k)}</div><h3><a href="${s.url}">${esc(s.name)}</a></h3><p class="price">Starting at <b>${charge(k)}</b></p><p>${note}</p><div class="actions">${more(s.url, "Service details")}<button class="more" aria-label="Estimate for ${esc(s.name)}" data-estimate="${k}">Estimate</button></div></section>`;
      })
      .join("")}</div>`;
  }
  function pack() {
    if (!by("fresh-home").available) return "";
    return `<section class="pack"><div><span class="kicker">Save ${save}</span><h2>Fresh Home Bundle</h2><p>Standard Air Duct Cleaning + Dryer Vent Cleaning</p><p>Up to 1,000 sq. ft., one HVAC system and one standard dryer vent. Extras require approval. No other discounts or promotions.</p></div><div><p class="separate">Starting at ${money(combined)} separately</p><div class="total">${charge("fresh-home")}</div>${estimate("fresh-home", "Request bundle", "lime")}${more(by("fresh-home").url, "See bundle details")}</div></section>`;
  }
  const faq = (rows: [string, string][]) =>
    `<div${p === "/" ? ' id="faq"' : ""} class="accord">${rows.map(([q, a]) => `<details><summary>${esc(q)}${icon("down")}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
  const help: [string, string, string[]][] = [
    [
      "My dryer needs a second cycle.",
      "Longer drying times can have several causes. See how routine cleaning differs from work on a vent with heavy buildup.",
      ["dryer", "deep"],
    ],
    [
      "My home is over 1,000 sq. ft.",
      "The same standard cleaning is available for larger homes. For an individual estimate, include your approximate square footage and number of HVAC systems if you know them.",
      ["residential-duct"],
    ],
    [
      "I’ve just moved in.",
      "Compare standard duct and dryer vent cleaning with the Fresh Home Bundle. Check any previous service records first.",
      ["fresh-home", "duct"],
    ],
    [
      "I notice an odor.",
      "The source of an odor matters. Deodorizing and antimicrobial treatment are separate. Antimicrobial treatment is unavailable.",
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
    return `<section class="two guide" id="guide"><div><span class="kicker">Service guide</span><h2>Where should I start?</h2><p>Choose what sounds familiar, or ask us for help.</p>${estimate("other", "Help me choose", "light")}</div><div class="accord">${help
      .map(
        ([q, a, ids]) =>
          `<details><summary>${q}${icon("down")}</summary><p>${a}</p>${ids
            .filter((id) => by(id).available)
            .map((id) => more(by(id).url, by(id).name))
            .join("")}</details>`,
      )
      .join("")}</div></section>`;
  }
  function pic(p: Photo, after: boolean, large = false) {
    const side = after ? "after" : "before",
      base = "/assets/project-" + p.key + "-" + side + "-";
    const img = `<img decoding="${large ? "auto" : "async"}" width="960" height="${["main-2", "return-2"].includes(p.key) ? 720 : 1280}" src="${base}720.webp" srcset="${[360, 720, 960].map((n) => base + n + ".webp " + n + "w").join(",")}" sizes="${large ? "(max-width: 850px) 92vw, 48vw" : "(max-width: 720px) 92vw, 580px"}" alt="${esc(after ? p.afterAlt : p.beforeAlt)}" ${large ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
    if (large && p.key === "return-1")
      return `<picture><source type="image/webp" srcset="${heroSources(side)}" sizes="${heroSizes}">${img}</picture>`;
    return img;
  }
  function shot(p: Photo | undefined, large = false) {
    if (!p) return "";
    const before = p.key === "main-1" ? "During cleaning" : "Before";
    return `<figure data-kind="${esc(p.category)}"><div class="slide${preview ? "" : " pending"}">${pic(p, true, large)}<div class="left">${pic(p, false, large)}</div><span class="badge">${before}</span><span class="badge right">After</span><div class="knob">${icon("drag")}</div><input type="range" min="0" max="100" value="50" aria-label="Compare ${esc(p.name)} photos" aria-valuetext="50% ${before}, 50% after"></div><figcaption><span>${esc(p.name)}${p.description ? `<small> ${esc(p.description)}</small>` : ""}</span><button class="enlarge" aria-label="Enlarge ${esc(p.name)} photos">${icon("expand")} Enlarge</button></figcaption></figure>`;
  }
  function album(items: (Photo | undefined)[] = photos) {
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
  const house = `<img src="/assets/house.svg" class="house" width="700" height="490" alt="Illustration of a New England home">`;

  function home() {
    return `<section class="hero"><div class="wrap heroInner"><div><span class="kicker">${icon("pin")} Glastonbury, Connecticut</span>
<h1>${page.heading === "Air Duct, Dryer Vent & Chimney Cleaning" ? "Air Duct, <span>Dryer Vent &amp;</span> <em>Chimney Cleaning</em>" : esc(page.heading)}</h1>
<p class="lead">${esc(page.introduction)}</p>
<div id="pricing" class="quick">${Object.keys(sizeNotes)
      .filter((id) => by(id).available)
      .map(
        (id) =>
          `<a href="${by(id).url}"><span>${esc(by(id).name)}</span>From <b>${charge(id)}</b><small>${({ duct: "Homes up to 1,000 sq. ft. · 1 system", dryer: "1 standard dryer vent", chimney: "1 wood-burning unit · 1 flue" } as Fields)[id]}</small></a>`,
      )
      .join("")}</div>
<div class="actions">${estimate("", page.estimate)}${more("/pricing.html", "See pricing")}</div>
</div>${illustration || shot(hero, true)}</div></section>
<div class="wrap"><section id="services" class="offers"><div class="row"><h2>${esc(page.servicesHeading)}</h2>${more("/services.html", "All services")}</div>${essentials()}<div class="assurances"><span>${esc(page.benefit)}</span><a href="/before-after.html">Before &amp; after photos</a><a href="/faq.html#warranty">30-day workmanship warranty on eligible cleaning services</a></div></section>${pack()}${guide()}</div>
${highlights.length ? `<section id="projects" class="tint"><div class="wrap pad"><span class="kicker">On the job</span><div class="row"><h2>Inside the vents</h2>${more("/before-after.html", "See all projects")}</div>${album(highlights)}</div></section>` : ""}
<div class="wrap"><section class="steps"><h2>How it works</h2><ol><li><h3>Choose a service</h3>Send your ZIP code and a way to reach you. You can ask for help choosing a service.</li><li><h3>Review the price</h3>We’ll review the work and access with you. Written estimates are available on request. You approve any extras before work begins.</li><li><h3>See the results</h3>We document standard air duct, dryer vent and chimney cleaning with before and after photos.</li></ol></section>
<section id="areas" class="two zone"><div><span class="kicker">Service areas</span><h2>From Glastonbury across three states</h2>${coverage}${more("/service-areas.html", "Check your ZIP")}${more("/about.html#maintenance", "Annual home maintenance")}</div>${map}</section>
<section id="about" class="two"><div><span class="kicker">Why Cleanbury</span><h2>Know what’s covered</h2><p>Eligible cleaning work comes with a 30-day workmanship warranty. See the exclusions and the terms for our 10% discount.</p>${more("/faq.html", "Service terms & FAQ")}</div>${faq(t.faq.slice(0, 3))}</section></div>`;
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
                `<div${s.id === "fresh-home" ? ' id="offers"' : ""} class="entry" data-service="${s.id}"><div><h3><a href="${s.url}">${esc(s.name)}</a></h3><p>${esc(pricing ? pricingNotes[s.id] || s.conditions : s.summary)}</p>${!pricing && ["duct", "dryer", "chimney", "fresh-home"].includes(s.id) ? `<p class="limits">${esc(sizeNotes[s.id] || `Save ${save}. Up to 1,000 sq. ft., one HVAC system and one standard dryer vent. No other discounts or promotions.`)}</p>` : ""}</div><strong>${esc(s.available ? s.price : "Unavailable")}</strong>${pricing && s.available ? estimate(s.id, "Estimate", "light") : more(s.url, "Details")}</div>`,
            )
            .join("")}</section>`,
      )
      .join("")}`;
  }
  function project(id: string) {
    return photos.find((p) => p.key === id);
  }
  function termsPanel(s: Offer) {
    const eligible = ["duct", "dryer", "chimney", "camera"].includes(s.id);
    const cleaning = [
      "duct",
      "residential-duct",
      "commercial-duct",
      "dryer",
      "deep",
      "chimney",
      "fireplace",
      "hvac",
      "coil",
      "blower",
      "fresh-home",
    ].includes(s.id);
    const parts = ["filter", "cap", "bird-guard"].includes(s.id);
    const label =
      s.id === "fresh-home"
        ? "Bundle excludes other discounts and promotions"
        : eligible
          ? "10% discount eligibility and exclusions"
          : parts
            ? "Discount excludes separately charged parts and materials"
            : "Check discount eligibility";
    return `<aside class="termsPanel" aria-labelledby="policy"><h2 id="policy">Pricing &amp; Service Terms</h2>
 <ul><li>Written estimates available on request</li><li>No travel fees in CT, MA or RI</li><li>You approve extra work and charges in advance</li></ul>
 ${eligible || parts || s.id === "fresh-home" ? `<a href="/faq.html#discounts">${label}</a>` : ""}
 ${["duct", "dryer", "chimney"].includes(s.id) ? '<a href="/faq.html#warranty">30-day workmanship warranty for eligible cleaning only</a>' : cleaning ? '<a href="/faq.html#warranty">Warranty eligibility and exclusions</a>' : ["uv", "dryer-install", "cap", "filter", "dryer-repair", "chimney-repair", "duct-repair", "bird-guard"].includes(s.id) ? '<a href="/faq.html#warranty">Separate written warranty terms may apply</a>' : ""}
 <a href="/terms">Full service terms</a></aside>`;
  }
  function service(s: Offer) {
    const title = s.name;
    const ids =
      {
        duct: ["return-3", "main-2", "return-2", "main-1"],
        dryer: ["dryer-1", "dryer-2"],
        "fresh-home": ["dryer-2", "return-1"],
      }[s.id] || [];
    const items = ids.map(project).filter((v): v is Photo => !!v);
    const related = s.related
      .filter((id) => list.some((o) => o.id === id && o.available && o !== s))
      .map(by);
    if (
      s.id === "hvac" &&
      !related.includes(by("duct")) &&
      by("duct").available
    )
      related.unshift(by("duct"));
    const standard = ["duct", "dryer", "chimney", "fresh-home"].includes(s.id);
    const heading = standard
      ? "What’s included"
      : s.id === "deep"
        ? "When buildup changes the job"
        : s.category === "HVAC"
          ? "The equipment involved"
          : s.id === "residential-duct"
            ? "What standard home duct cleaning covers"
            : "What this service addresses";
    return `<div class="wrap"><nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/services.html">Services</a> / ${esc(title)}</nav>
 <section data-service="${s.id}" class="service ${items.length ? "withPhoto" : s.available ? "textService" : ""}"><div class="serviceBody">${intro(s.category === "Bundle" ? `Save ${save}` : s.category + " services", esc(title), esc(s.summary))}
 <div class="quoteBlock"><p class="rate">${esc(s.available ? s.price : "Currently unavailable")}</p>
 ${s.available ? `<p class="qualifier">${esc(s.conditions)}</p><div class="actions">${estimate(s.id, page.estimate)}${more("#policy", "Pricing terms")}</div>` : `<p>We are not accepting requests for antimicrobial treatment.</p>`}</div></div>${illustration || shot(items[0], true)}</section>
 <div class="detailGrid"><div id="scope" class="read"><h2>${s.available ? "When to consider it" : "Availability"}</h2><p>${esc(s.description)}</p>
 ${s.available ? `<div class="divide"><h3>${heading}</h3><p>${esc(s.included)}</p></div><div class="divide"><h3>${standard ? "Limits &amp; exclusions" : "Service limits"}</h3><p>${esc(s.excluded)}</p></div>` : ""}
 <h2>Compare your options</h2><p>${esc(s.compare)}</p><div class="related">${related.map((r) => more(r.url, r.name)).join("")}${s.id === "deodorize" ? more(by("sanitize").url, "Air Duct Sanitizing availability") : ""}</div>
 ${s.faq.length ? `<h2>Common questions</h2>${faq([...s.faq, ...t.faq])}` : ""}
 ${s.available ? `<div class="actions"><p>${esc(s.next)}</p>${estimate(s.id)}</div>` : ""}
 </div>${s.available ? termsPanel(s) : ""}</div>
 ${items.length > 1 ? `<section class="pad extra"><div class="row"><h2 id="projects">${s.id === "fresh-home" ? "Examples from separate projects" : "More from our projects"}</h2>${more("/before-after.html", "All photos")}</div>${album(items.slice(1))}</section>` : ""}</div>`;
  }
  function content(path: string) {
    if (path === "/") return home();
    if (path === "/privacy" || path === "/terms")
      return `<article class="wrap legal">${legal}</article>`;
    const s = list.find((x) => x.url === path);
    if (s) return service(s);
    const h = esc(page.heading);
    let body = "";
    if (path === "/services.html")
      body =
        intro("All services", h, esc(page.introduction)) +
        more("#guide", "Help me choose") +
        groups() +
        guide();
    if (path === "/pricing.html")
      body =
        intro("Estimates & scope", h, esc(page.introduction)) +
        more("#discounts", "10% discount & warranty terms") +
        groups(true) +
        conditions +
        policies();
    if (path === "/faq.html")
      body =
        intro("Service terms", h, esc(page.introduction)) +
        faq(t.faq) +
        policies() +
        guide();
    if (path === "/before-after.html")
      body =
        intro("Our work", h, esc(page.introduction)) +
        `<div class="jump" role="group" aria-label="Filter projects">${["All", ...new Set(photos.map((p) => p.category))].map((c) => `<button data-filter="${esc(c)}" data-service="${c === "All" ? "" : esc(photos.find((x) => x.category === c)?.service || "")}" aria-pressed="${c === "All"}">${c}</button>`).join("")}</div><p id="matches" role="status">${photos.length} ${photos.length === 1 ? "project" : "projects"}</p><div id="photoQuote" hidden><button class="btn light" data-estimate="duct">Estimate for Air Duct Cleaning</button></div>` +
        album() +
        `<div class="actions">${more(by("duct").url, "Air Duct Cleaning")}${more(by("dryer").url, "Dryer Vent Cleaning")}</div>`;
    if (path === "/service-areas.html")
      body = `<section class="two territory"><div>${intro("One team, three states", h, esc(page.introduction))}${coverage}${zip()}${more("/services.html", "Find a service")}</div>${map}</section><div class="read"><h2>Planning a visit</h2><p>${esc(page.planning)}</p><p>Our ZIP lookup is a quick guide. If it doesn’t recognize your ZIP, we can confirm your location directly. The schedule depends on availability.</p>${conditions}<div class="actions">${contact()}${contact("sms", "Text Us")}</div></div>`;
    if (path === "/about.html")
      body = `<div class="two"><div>${intro("Glastonbury, CT · Since 2022", h, esc(page.introduction))}
<p>${esc(page.story)}</p>
${coverage}${more("/service-areas.html", "Check your ZIP")}</div>${illustration || house}</div>
<section class="two company"><div><h2>Before we begin</h2><p>${esc(page.approval)}</p><p>We document standard air duct, dryer vent and chimney cleaning with before and after photos. For eligible cleaning services, our 30-day workmanship warranty covers verified issues within the original scope at no extra labor charge.</p>${more("/faq.html#warranty", "Warranty terms and exclusions")}${more("/faq.html#discounts", "10% discount terms")}</div>${shot(project("return-2"))}</section>
<div class="read"><h2 id="maintenance">Annual Home Maintenance</h2><p>${esc(page.maintenance)}</p>
<div class="maintenance">${[
        ["duct", "Changes in airflow or visible buildup"],
        ["dryer", "Longer drying times or lint around the exterior hood"],
        [
          "chimney",
          "Fireplace use and the last inspection before heating season",
        ],
      ]
        .map(
          ([key, line]) =>
            `<div>${more(by(key).url, by(key).name)}<p>${line}</p></div>`,
        )
        .join("")}</div>
<h2 id="loyalty">Referral Rewards &amp; Returning Customers</h2><p>${esc(page.returning)}</p></div>`;
    const legacyAnchor: Record<string, string> = {
      "/about.html": "about",
      "/faq.html": "faq",
      "/pricing.html": "pricing",
      "/service-areas.html": "areas",
      "/services.html": "services",
    };
    return `<div${legacyAnchor[path] ? ` id="${legacyAnchor[path]}"` : ""} class="wrap inner ${path === "/pricing.html" ? "pricingPage" : ""}">${illustration && path !== "/about.html" ? illustration : ""}${body}${path !== "/faq.html" && t.faq.length ? faq(t.faq) : ""}</div>`;
  }

  const code = item?.available ? item.id : "";
  const action = (cls = "", sticky = false) =>
    sticky
      ? `<button data-estimate="${code}">${icon("estimate")}Get an Estimate</button>`
      : estimate(code, page.estimate, cls);
  return (
    head(
      site,
      slug,
      item,
      index,
      p === "/" && hero?.key === "return-1" && !illustration,
      preview,
      enabled,
    ) +
    `<body id="home">${preview ? '<p role="status" class="wrap">Unpublished preview · Requests disabled</p><div inert class="draft">' : ""}<a class="skip" tabindex="0" href="#main">Skip to content</a>
 <div class="strip" role="region" aria-label="Service area and hours"><div class="wrap"><a href="/service-areas.html">${icon("pin")}CT, MA &amp; RI <span>·</span> No travel fees</a><span>${icon("clock")}${esc(biz.shortHours)} ET</span>${contact("sms", "Text Us")}</div></div>
 <header><div class="wrap">${logo}<nav id="nav" aria-label="Main">${nav(p)}</nav>${contact()}${action()}<button class="round menu" aria-controls="nav" aria-expanded="false" aria-label="Menu">${icon("menu")}</button></div></header>${enabled ? preferences(analytics?.saved) : ""}
 <main id="main" tabindex="-1"${enabled ? ` data-public-route="${esc(p)}" data-offer="${esc(code)}"` : ""}>${content(p)}</main>
 <footer><div class="wrap"><section class="row ready"><h2>${item?.available ? "Request an estimate" : "How can we help?"}</h2><div class="actions">${contact()}${action("lime")}</div></section>
 <div class="foot"><div>${logo}<p>Serving Connecticut, Massachusetts and Rhode Island.</p></div><div><h3>Get in touch</h3>${contact()}${contact("sms", "Text Us")}<a href="mailto:${esc(biz.email)}">${esc(biz.email)}</a><p>${esc(biz.street)}<br>${esc(biz.city)}</p><p>${esc(biz.hours)} ET</p></div><div><h3>Explore</h3>${nav("")}</div><div><h3>Good to know</h3><a href="/fresh-home-bundle.html">Fresh Home Bundle</a><a href="/faq.html#discounts">Discounts</a><a href="/faq.html#warranty">Workmanship warranty</a><a href="/services.html#guide">Help me choose</a></div></div>
 <div class="row fine"><span>© 2026 Cleanbury Professional Cleaning Services</span><a href="/privacy">Privacy policy</a><a href="/terms">Terms of service</a>${enabled ? '<button id="analytics-settings" aria-controls="analytics-choice">Analytics settings</button>' : ""}</div></div></footer>
 <div class="mobilebar" role="region" aria-label="Quick contact">${contact("phone", "Call Now")}${contact("sms", "Text Us")}${action("", true)}</div>${preview ? "</div>" : estimateForm(list.filter((s) => s.available)) + '<script type="module" src="/assets/website.js"></script>'}</body></html>`
  );
}
