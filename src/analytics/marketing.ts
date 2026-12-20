import {
  campaignFields,
  validRoute,
} from "../../assets/website-attribution.js";
import {
  choice,
  preference,
  framePath,
  origin,
  container,
} from "./preferences.ts";
import {
  service,
  normalize,
  events,
  type ParametersFor,
  type Place,
  type PageType,
  type Issue,
  type Coverage,
} from "./contract.ts";

const pages = new Map<string, PageType>([
  ["/", "home"],
  ["/services.html", "services"],
  ["/pricing.html", "pricing"],
  ["/before-after.html", "gallery"],
  ["/service-areas.html", "areas"],
  ["/about.html", "about"],
  ["/faq.html", "faq"],
]);
function placement(el: Element, offer: boolean): Place {
  if (el.closest(".mobilebar")) return "mobile_bar";
  if (el.closest("header,.strip")) return "header";
  if (el.closest(".ready,.quoteBlock")) return "contact";
  if (el.closest("footer")) return "footer";
  if (el.closest(".hero")) return "hero";
  if (el.closest(".pack,#offers")) return "bundle";
  if (el.closest(".entry,.three")) return "catalog";
  if (el.closest("#photoQuote")) return "gallery";
  if (el.closest("#coverage-form")) return "coverage";
  return offer ? "service" : "page";
}
function saved() {
  try {
    return choice(
      document.cookie
        .split("; ")
        .find((c) => c.startsWith(preference + "="))
        ?.split("=")[1],
    );
  } catch {
    return undefined;
  }
}
function context(path: string) {
  // Never copy document.title, document.referrer or a full location.
  const campaign = campaignFields(new URLSearchParams(location.search));
  let referrer = "";
  try {
    const ref = new URL(document.referrer);
    if (
      ref.protocol === "https:" &&
      [
        "www.google.com",
        "www.bing.com",
        "www.facebook.com",
        "www.instagram.com",
        "www.yelp.com",
      ].includes(ref.hostname)
    )
      referrer = "https://" + ref.hostname + "/";
  } catch {
    /* Direct or suppressed referrer. */
  }
  return {
    page_location: origin + path,
    page_title:
      "Cleanbury | " +
      (path === "/" ? "Home" : path.slice(1, -5).replaceAll("-", " ")),
    page_referrer: referrer,
    campaign_source: campaign.utmSource,
    campaign_medium: campaign.utmMedium,
    campaign_name: campaign.utmCampaign,
    campaign_term: campaign.utmTerm,
    campaign_content: campaign.utmContent,
  };
}
type Layer = unknown[];
const denied = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};
function consent(
  layer: Layer,
  action: "default" | "update",
  value: typeof denied,
) {
  // Google Consent Mode commands use an Arguments object.
  function command(...args: unknown[]) {
    if (args.length) layer.push(arguments);
  }
  command("consent", action, value);
}
function safe<T>(run: () => T) {
  try {
    return run();
  } catch {
    return undefined;
  }
}
export function install() {
  const panel = document.querySelector<HTMLElement>("#analytics-choice");
  const settings = document.querySelector<HTMLButtonElement>(
    "#analytics-settings",
  );
  const main = document.querySelector<HTMLElement>("main[data-public-route]");
  if (
    !panel ||
    !settings ||
    !main ||
    window.top !== window ||
    location.origin !== origin
  )
    return;
  const path = location.pathname;
  if (
    main.dataset.publicRoute !== path ||
    !validRoute(path.slice(1) || "index.html")
  )
    return;
  const offer = service(main.dataset.offer);
  const page_type = pages.get(path) ?? (offer ? "service" : undefined);
  const allowed = () =>
    location.origin === origin &&
    location.pathname === path &&
    !new URLSearchParams(location.search).has("preview") &&
    !!page_type;
  let frame: HTMLIFrameElement | undefined, layer: Layer | undefined;
  let queue: Layer = [],
    epoch = 0,
    viewed = false,
    bundleSeen = false;
  let observer: IntersectionObserver | undefined;
  let source: Place = "direct",
    started = false;
  const seen = new WeakSet<Element>();
  function stop(clear = false) {
    epoch++;
    observer?.disconnect();
    const cookies = clear
      ? safe(() => frame?.contentDocument?.cookie)
      : undefined;
    frame?.remove();
    frame = undefined;
    queue = [];
    layer = undefined;
    if (clear) {
      // Limit cleanup to this tag's path and cookie prefix.
      safe(() => {
        for (const name of cookies?.split("; ").map((c) => c.split("=")[0]) ??
          []) {
          if (/^cb_ga(?:_[A-Za-z0-9]+)?$/.test(name))
            document.cookie =
              name +
              "=; Max-Age=0; Path=" +
              framePath +
              "; Secure; SameSite=Lax";
        }
      });
    }
  }
  function active() {
    if (!frame) return false;
    if (!allowed() || saved() !== "yes") {
      stop(true);
      return false;
    }
    return true;
  }
  function send<N extends keyof typeof events>(
    name: N,
    values: ParametersFor<N>,
  ) {
    safe(() => {
      if (!active()) return;
      const data = normalize(name, values);
      if (!data) return;
      if (layer) layer.push(data);
      else if (queue.length < 64) queue.push(data);
    });
  }
  function start() {
    if (frame || !allowed() || !page_type || saved() !== "yes") return;
    const element = document.createElement("iframe");
    frame = element;
    element.hidden = true;
    element.title = "Optional site analytics";
    element.referrerPolicy = "no-referrer";
    element.src = framePath;
    element.onload = () =>
      safe(() => {
        if (frame !== element || !active() || layer) return;
        const win = element.contentWindow as
          (Window & { dataLayer?: Layer }) | null;
        if (!win || win.location.href !== origin + framePath || win.dataLayer)
          return;
        layer = win.dataLayer = [];
        consent(layer, "default", denied);
        consent(layer, "update", { ...denied, analytics_storage: "granted" });
        layer.push(
          context(path),
          { "gtm.start": Date.now(), event: "gtm.js" },
          ...queue,
        );
        queue = [];
        const script = win.document.createElement("script");
        script.async = true;
        script.referrerPolicy = "no-referrer";
        script.src = "https://www.googletagmanager.com/gtm.js?id=" + container;
        win.document.head.append(script);
      });
    document.body.append(element);
    if (!viewed) {
      viewed = true;
      send("page_view", { page_type });
      if (offer) send("view_service", { ...offer, page_type });
      if (page_type === "pricing" || page_type === "services")
        send("view_pricing", { page_type });
      if (page_type === "gallery") send("gallery_open", { page_type });
    }
    function bundle(place: Place) {
      if (bundleSeen || !active()) return;
      bundleSeen = true;
      send("view_bundle", { bundle_code: "fresh-home", placement: place });
    }
    if (offer?.service_code === "fresh-home") bundle("service");
    const block = document.querySelector(".pack,#offers");
    if (block && window.IntersectionObserver) {
      observer = new IntersectionObserver(
        (entries) => {
          if (
            entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.25)
          )
            bundle("bundle");
        },
        { threshold: 0.25 },
      );
      observer.observe(block);
    }
  }
  let editing = false;
  const channel = safe(() => new BroadcastChannel(preference));
  function refresh() {
    const value = saved();
    panel!.hidden = !!value;
    editing = false;
    if (value === "yes" && allowed()) safe(start);
    else stop(true);
  }
  if (channel) channel.onmessage = refresh;
  window.addEventListener("pagehide", () => stop());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      viewed = bundleSeen = false;
      refresh();
    }
  });
  window.addEventListener("popstate", () => {
    if (!allowed()) stop();
  });
  (
    window as Window & { navigation?: EventTarget }
  ).navigation?.addEventListener("currententrychange", () => {
    if (!allowed()) stop();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && (!editing || saved() !== "yes")) refresh();
  });
  settings.onclick = () => {
    editing = true;
    const state = panel.querySelector("#analytics-state");
    if (state)
      state.textContent =
        saved() === "yes" ? "Currently on. " : "Currently off. ";
    panel.hidden = false;
    panel.querySelector("button")?.focus();
  };
  for (const button of panel.querySelectorAll("button")) {
    button.onclick = () => {
      const answer = choice(button.value);
      if (!answer) return;
      if (answer === "no") stop(true);
      safe(() => {
        document.cookie =
          preference +
          "=" +
          answer +
          "; Path=/; Secure; SameSite=Lax; Max-Age=15552000";
      });
      panel.hidden = true;
      editing = false;
      main.focus({ preventScroll: true });
      if (answer === "yes") safe(start);
      safe(() => channel?.postMessage("refresh"));
    };
  }
  refresh();
  if (!page_type) return;
  const select = document.querySelector<HTMLSelectElement>("#estimate select");
  const selected = () => service(select?.value)?.service_code;
  const contact = () => ({
    page_type,
    placement: source,
    service_code: selected(),
  });
  document.addEventListener(
    "click",
    (e) => {
      if (!(e.target instanceof Element)) return;
      const a = e.target.closest("a");
      if (a?.protocol === "tel:" || a?.protocol === "sms:")
        send(a.protocol === "tel:" ? "click_call" : "click_sms", {
          placement: placement(a, !!offer),
          page_type,
          service_code: offer?.service_code,
        });
    },
    { capture: true, passive: true },
  );
  document.querySelector("#estimate")?.addEventListener("input", (e) => {
    if (!e.isTrusted || started) return;
    started = true;
    send("estimate_start", contact());
  });
  select?.addEventListener("change", (e) => {
    const code = selected();
    if (e.isTrusted && code) send("service_select", { service_code: code });
  });
  document
    .querySelector("#postal")
    ?.addEventListener("invalid", () =>
      send("zip_check", { coverage_result: "invalid_format" }),
    );
  function comparison(fig: Element) {
    if (seen.has(fig) || !active()) return;
    const category = fig.getAttribute("data-kind");
    const project_category =
      category === "Return duct"
        ? "return_duct"
        : category === "Main duct"
          ? "main_duct"
          : category === "Dryer vent"
            ? "dryer_vent"
            : undefined;
    if (!project_category) return;
    seen.add(fig);
    send("view_before_after", { project_category });
  }
  for (const fig of document.querySelectorAll("figure[data-kind]")) {
    fig
      .querySelector("input")
      ?.addEventListener("input", () => comparison(fig));
    fig.querySelector(".enlarge")?.addEventListener("click", () => {
      if (document.querySelector<HTMLDialogElement>("#zoom")?.open) {
        send("gallery_open", { page_type });
        comparison(fig);
      }
    });
  }
  return {
    open(trigger: Element, direct = false) {
      source = direct ? "direct" : placement(trigger, !!offer);
      send("estimate_open", contact());
    },
    zip(coverage_result: Coverage) {
      send("zip_check", { coverage_result });
    },
    error(error_category: Issue) {
      send("estimate_error", { error_category });
    },
    operation(code: string) {
      // One closure per application idempotency key. Never read that key.
      const item = service(code),
        version = epoch,
        place = source;
      let pending = !!item && safe(active);
      return () => {
        started = false;
        if (!pending || !item || version !== epoch) return;
        pending = false;
        send("generate_lead", { ...item, page_type, placement: place });
      };
    },
  };
}
