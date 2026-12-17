import { websiteMetadata } from "../server/origins.ts";
import { createElement, Fragment, type ReactNode } from "react";
import {
  keys,
  settings,
  promotion,
  expand,
  visible,
  type Site,
  type Fields,
} from "./model.ts";

type Block = {
  tag: string;
  props: Fields;
  children: Part[];
  slot?: string;
  code?: string;
  offer?: string;
  illustration?: Block;
};
type Part = string | Block | { item: string; field: string; original?: string };
const attr: Fields = {
  "stop-opacity": "stopOpacity",
  patternunits: "patternUnits",
  "stroke-opacity": "strokeOpacity",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-dasharray": "strokeDasharray",
  "font-size": "fontSize",
  class: "className",
  tabindex: "tabIndex",
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
  autocomplete: "autoComplete",
  inputmode: "inputMode",
  "stop-color": "stopColor",
  "font-family": "fontFamily",
  "font-weight": "fontWeight",
  "text-anchor": "textAnchor",
  "stroke-width": "strokeWidth",
  maxlength: "maxLength",
};
function properties(input: Fields, biz: Fields) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (k === "style")
      out.style = Object.fromEntries(
        v
          .split(";")
          .filter(Boolean)
          .map((pair) => {
            const [key, value] = pair.split(":");
            return [key.replace(/-./g, (x) => x[1].toUpperCase()), value];
          }),
      );
    else if (k === "href" && v.startsWith("tel:"))
      out.href = "tel:+1" + biz.phone.replace(/\D/g, "");
    else if (k === "href" && v.startsWith("mailto:"))
      out.href = "mailto:" + biz.email;
    else
      out[attr[k] || k] = ["defer", "required", "hidden", "disabled"].includes(
        k,
      )
        ? true
        : v;
  }
  return out;
}
export function activePage(site: Site, slug: string) {
  const offer = keys(site, "Services").find((k) => site[k].page === slug);
  return !offer || visible(site[offer]);
}
function FAQ({ row }: { row: Fields }) {
  return (
    <details>
      <summary>{row.question}</summary>
      <p>{row.answer}</p>
    </details>
  );
}
function Area({ row }: { row: Fields }) {
  return (
    <div className="area">
      <span className="pin">⌖</span>
      <b>
        {row.city}, {row.state}
      </b>
      <span>{row.radius}-mile service radius</span>
      {row.description && <p>{row.description}</p>}
    </div>
  );
}
function Promo({ row, full }: { row: Fields; full: boolean }) {
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/New_York",
  }).format(new Date());
  if (
    !visible(row) ||
    (row.starts && day < row.starts) ||
    (row.ends && day > row.ends)
  )
    return null;
  return (
    <div className="promo">
      <b>{row.name}</b>
      <p>
        {row.description} {full ? row.additional + " " : ""}
        {row.restrictions}
      </p>
      <a href="faq.html#discounts">Offer details ↗</a>
    </div>
  );
}
function Contact({ biz }: { biz: Fields }) {
  return (
    <>
      {biz.description && <p>{biz.description}</p>}
      {biz.social && <a href={biz.social}>Social profile</a>}
      {biz.profile && <a href={biz.profile}>Business profile</a>}
    </>
  );
}
export function Website({
  site,
  slug,
  origin,
  layout,
  preview,
  online = false,
  index = false,
}: {
  site: Site;
  slug: string;
  origin: string;
  layout: Block;
  preview: boolean;
  online?: boolean;
  index?: boolean;
}) {
  const seo = site["SEO/" + slug],
    page = site["Pages/" + slug],
    biz = site[settings];
  const offers = keys(site, "Services").map((k) => site[k]);
  const service = offers.find((row) => row.page === slug);
  const media = (id: string) =>
    preview ? "/api/cms?image=" + id : "/api/images/" + id;
  const source = page.image ? page : service;
  const faq = keys(site, "FAQ").filter(
    (k) =>
      site[k].pages.split(",").includes(slug) ||
      page.faq.split(",").includes(k.slice(4)),
  );
  const areas = keys(site, "Service Areas").filter(
    (k) => visible(site[k]) && site[k].pages.split(",").includes(slug),
  );
  function text(value: string) {
    return expand(site, value)
      .replaceAll("(860) 854-3909", () => biz.phone)
      .replaceAll("CleanburyCleaning@gmail.com", () => biz.email)
      .replaceAll("2389 Main St, Suite 100", () => biz.street)
      .replaceAll("Glastonbury, CT 06033", () => biz.city)
      .replaceAll("Monday – Saturday, 9 AM – 6 PM", () => biz.hours)
      .replaceAll("Mon – Sat: 9 AM – 6 PM", () => biz.shortHours);
  }
  function render(part: Part, index: number): ReactNode {
    if (typeof part === "string")
      return text(
        online
          ? part
              .replace(", sanitizing (from {{sanitize}})", "")
              .replace(
                "Air Duct Sanitizing and Chimney Camera Inspection",
                "Chimney Camera Inspection",
              )
          : part,
      );
    if ("item" in part) {
      const value = text(site[part.item][part.field]);
      return part.original
        ? part.original.replace(part.original.trim(), () => value)
        : value;
    }
    const { tag, props, slot, children, code, offer } = part;
    if (online && tag === "main" && slug === "air-duct-sanitizing")
      return (
        <main key={index} id="home" tabIndex={-1}>
          <section className="detail-hero availability">
            <div className="wrap">
              <div className="crumb">
                <a href="/">Home</a> / <a href="/services.html">Services</a> /
                Air Duct Sanitizing
              </div>
              <div className="detail-grid">
                <div>
                  <div className="eyebrow">Service availability</div>
                  <h1>Air Duct Sanitizing</h1>
                  <p className="lead">
                    Sanitizing is an antimicrobial treatment. It is separate
                    from cleaning the ductwork or addressing lingering odors.
                  </p>
                  <div className="notice">
                    <strong>Temporarily unavailable</strong>
                    <p>
                      We are not accepting requests for antimicrobial treatment.
                      If you need help with dust or odors, explore the options
                      below.
                    </p>
                  </div>
                </div>
                {part.illustration && render(part.illustration, 0)}
              </div>
            </div>
          </section>
          <section className="detail-body">
            <div className="wrap">
              <h2>Other ways we can help</h2>
              <div className="alternatives">
                {["duct", "deodorize"].map((code) => {
                  const option = site["Services/" + code];
                  return (
                    visible(option) && (
                      <article className="detail-price" key={code}>
                        <h3>
                          <a href={"/" + option.page + ".html"}>
                            {option.name}
                          </a>
                        </h3>
                        <p>
                          {code === "duct"
                            ? "For dust and debris in supply and return vents and accessible ductwork."
                            : "If odors persist after cleaning, ask whether deodorizing is appropriate for your system."}
                        </p>
                        <button
                          className="btn quote"
                          data-service={option.name}
                          aria-label={"Request an estimate for " + option.name}
                        >
                          Request an estimate ↗
                        </button>
                      </article>
                    )
                  );
                })}
              </div>
            </div>
          </section>
        </main>
      );
    if (online && props.class === "copyright")
      return (
        <div className="copyright" key={index}>
          <span>
            ©{" "}
            {new Intl.DateTimeFormat("en-US", {
              year: "numeric",
              timeZone: "America/New_York",
            }).format(new Date())}{" "}
            {biz.company}. All rights reserved.
          </span>
          <span className="footer-links">
            <a href="/privacy">Privacy policy</a>
            <a href="/terms">Terms of service</a>
          </span>
        </div>
      );
    if (online && props.class === "treatment") return null;
    if (online && props.class === "demo")
      return (
        <p className="demo" key={index}>
          Online requests are unavailable until the form connects. Please call{" "}
          {biz.phone} if needed.
        </p>
      );
    if (online && props.type === "submit")
      return (
        <button type="submit" className="btn" key={index} disabled>
          Send request
        </button>
      );
    const row = code ? site["Services/" + code] : undefined;
    if (row && !visible(row) && ["article", "a"].includes(tag)) return null;
    if (slot === promotion)
      return <Promo key={index} row={site[slot]} full={slug === "pricing"} />;
    if (slot) return null;
    if (preview && ["script", "dialog"].includes(tag)) return null;
    const p = properties(props, biz);
    p.key = index;
    if (
      online &&
      tag === "button" &&
      props.class?.split(" ").includes("quote") &&
      !props["data-service"] &&
      service &&
      visible(service)
    )
      p["data-service"] = service.name;
    if (
      online &&
      props.autocomplete &&
      ["name", "email", "tel"].includes(props.autocomplete)
    )
      delete p.placeholder;
    if (offer && offer !== "other") {
      const current = site["Services/" + offer];
      p["data-service"] = current.name;
      if (!visible(current)) p.disabled = true;
    }
    if (preview && tag === "button") p.disabled = true;
    let nodes: ReactNode[] = children.map(render);
    if (tag === "select" && props.id === "service-select")
      nodes = [
        <option key="empty" value="">
          Select a service
        </option>,
        ...offers
          .filter(visible)
          .map((s) => <option key={s.page}>{s.name}</option>),
        <option key="other">Other service</option>,
      ];
    if (tag === "footer") nodes.push(<Contact key="contact" biz={biz} />);
    if (props.class === "areas")
      nodes = areas.map((k) => <Area key={k} row={site[k]} />);
    if (
      children.some(
        (c) =>
          typeof c !== "string" && "slot" in c && c.slot?.startsWith("FAQ/"),
      )
    )
      nodes = faq.map((k) => <FAQ key={k} row={site[k]} />);
    if (props.class === "catalog") {
      if (service)
        nodes = (service.related || service.components || "")
          .split(",")
          .filter(Boolean)
          .map((c) => {
            const r = site["Services/" + c];
            const block = children.find(
              (x) => typeof x !== "string" && "tag" in x && x.code === c,
            );
            return block ? (
              render(block, children.indexOf(block))
            ) : visible(r) ? (
              <a key={c} href={r.page + ".html"}>
                <h3>{r.name}</h3>
                <p>{text(r["short description"])}</p>
              </a>
            ) : null;
          });
      else if (slug === "services")
        nodes = [...children]
          .sort((a, b) => {
            const order = (v: Part) =>
              typeof v !== "string" && "tag" in v && v.code
                ? Number(site["Services/" + v.code].order)
                : 0;
            return order(a) - order(b);
          })
          .map(render);
    }
    if (tag === "main" && !["index", "faq"].includes(slug) && faq.length)
      nodes.push(
        <section key="faq" className="wrap">
          <h2>Frequently asked questions</h2>
          {faq.map((k) => (
            <FAQ key={k} row={site[k]} />
          ))}
        </section>,
      );
    const element = createElement(
      tag === "lineargradient" ? "linearGradient" : tag,
      p,
      ...nodes,
    );
    if (tag === "h1" && source?.image)
      return (
        <Fragment key={index}>
          {element}
          <img
            src={media(source.image)}
            alt={source.imageAlt}
            style={{ maxWidth: "100%", height: "auto" }}
          />
        </Fragment>
      );
    return element;
  }
  const title = text(seo.title),
    description =
      online &&
      service &&
      seo.description ===
        "Contact Cleanbury to discuss your system, access and service requirements."
        ? service.name +
          " in Connecticut, Massachusetts and Rhode Island. " +
          text(seo.description)
        : text(seo.description);
  const businessId = origin + "/#business";
  const entity = !online
    ? undefined
    : slug === "index"
      ? {
          "@type": "LocalBusiness",
          "@id": businessId,
          name: biz.company,
          url: origin + "/",
          telephone: biz.phone,
          address: biz.street + ", " + biz.city,
          image: origin + "/assets/cleanbury.webp",
        }
      : service && visible(service)
        ? {
            "@type": "Service",
            name: service.name,
            description,
            provider: {
              "@id": businessId,
              name: biz.company,
              "@type": "LocalBusiness",
            },
          }
        : undefined;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <base href={"/" + slug + ".html"} />
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta
          name="robots"
          content={
            index && seo.indexing === "yes"
              ? "index,follow"
              : "noindex,nofollow"
          }
        />
        <link rel="canonical" href={origin + seo.canonical} />
        <meta property="og:url" content={origin + seo.canonical} />
        <meta property="og:url" content={origin + seo.canonical} />
        <meta property="og:type" content="website" />
        {!preview && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: websiteMetadata(
                origin + seo.canonical,
                title,
                description,
                entity,
              ),
            }}
          />
        )}
        <meta property="og:title" content={seo.ogTitle || title} />
        <meta
          property="og:description"
          content={seo.ogDescription || description}
        />
        {online && !seo.ogImage && (
          <meta
            property="og:image"
            content={origin + "/assets/cleanbury.webp"}
          />
        )}
        {seo.ogImage && (
          <meta property="og:image" content={origin + media(seo.ogImage)} />
        )}
        <link rel="stylesheet" href="/assets/styles.css" />
        {[48, 180, 512].map((n) => (
          <link
            key={n}
            rel={n === 180 ? "apple-touch-icon" : "icon"}
            sizes={n + "x" + n}
            href={"/assets/cleanbury-" + n + ".png"}
          />
        ))}
      </head>
      <body data-intake={online ? "online" : undefined}>
        {preview && (
          <div
            role="status"
            style={{
              position: "fixed",
              bottom: 0,
              left: 0,
              zIndex: 9999,
              padding: 12,
              background: "#123B30",
              color: "white",
            }}
          >
            Unpublished preview · Requests disabled
          </div>
        )}
        {layout.children.map(render)}
      </body>
    </html>
  );
}
