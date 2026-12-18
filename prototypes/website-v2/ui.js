"use strict";
const one = (q, parent = document) => parent.querySelector(q);
const all = (q, parent = document) => Array.from(parent.querySelectorAll(q));
const menu = one(".menu"),
  nav = one("#nav");
function toggle(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  if (open) one("a", nav).focus();
}
menu.onclick = () => toggle(!nav.classList.contains("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
});
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target) && !nav.contains(e.target)) toggle(false);
});
document.addEventListener("focusin", (e) => {
  if (!menu.contains(e.target) && !nav.contains(e.target)) toggle(false);
});
all("[data-close]").forEach(
  (x) => (x.onclick = () => x.closest("dialog").close()),
);
all("a[href^='tel:'],a[href^='sms:'],a[href^='mailto:']").forEach((a) => {
  a.onauxclick = a.onclick = (e) => {
    e.preventDefault();
    const d = one("#contact");
    one("p", d).textContent =
      { "tel:": "Call ", "sms:": "Text ", "mailto:": "Email " }[a.protocol] +
      (a.protocol === "mailto:"
        ? "CleanburyCleaning@gmail.com"
        : "(860) 854-3909");
    d.showModal();
  };
});
all("figure").forEach((fig) => {
  const slider = one("input", fig),
    before = one(".badge", fig).textContent;
  const badges = all(".badge", fig);
  slider.oninput = () => {
    const n = Number(slider.value);
    const pixels = (slider.clientWidth * n) / 100;
    badges.forEach(
      (badge, i) =>
        (badge.style.visibility =
          (i ? slider.clientWidth - pixels : pixels) > badge.offsetWidth + 20
            ? "visible"
            : "hidden"),
    );
    fig.style.setProperty("--split", n + "%");
    slider.setAttribute(
      "aria-valuetext",
      n + "% " + before + ", " + (100 - n) + "% after",
    );
  };
  new ResizeObserver(slider.oninput).observe(slider);
  one(".enlarge", fig).onclick = () => {
    const d = one("#zoom"),
      box = one(".pair", d);
    one("h2", d).textContent = one("figcaption span", fig).textContent;
    box.replaceChildren(
      ...all("img", fig)
        .reverse()
        .map((img, i) => {
          const panel = document.createElement("div"),
            copy = img.cloneNode(true);
          copy.loading = "eager";
          copy.sizes = "(max-width:650px) 90vw, 48vw";
          panel.textContent = i ? "After" : before;
          panel.append(copy);
          return panel;
        }),
    );
    d.showModal();
    d.scrollTop = 0;
  };
});
all("[data-filter]").forEach(
  (btn) =>
    (btn.onclick = () => {
      all("[data-filter]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === btn)),
      );
      let total = 0;
      all("figure").forEach((f) => {
        f.hidden =
          btn.dataset.filter !== "All" && f.dataset.kind !== btn.dataset.filter;
        if (!f.hidden) total++;
      });
      one("#matches").textContent = total + " projects";
      const box = one("#photoQuote"),
        request = one("button", box);
      box.hidden = btn.dataset.filter === "All";
      const dryer = btn.dataset.filter === "Dryer vent";
      request.dataset.estimate = dryer ? "dryer" : "duct";
      request.textContent = dryer
        ? "Estimate for Dryer Vent Cleaning"
        : "Estimate for Air Duct Cleaning";
    }),
);
const lookup = one("#coverage-form");
let checkedZip = "";
if (lookup) {
  const button = one("[data-estimate]", lookup),
    label = one("[role=status]", lookup),
    input = one("input", lookup);
  const areas = fetch("/zips.json")
    .then((r) => r.json())
    .catch(() => ({}));
  input.oninput = () => {
    if (!uncertain && checkedZip && fields.zip.value === checkedZip)
      fields.zip.value = "";
    checkedZip = "";
    label.textContent = "";
    button.hidden = true;
    delete button.dataset.zip;
  };
  lookup.onsubmit = async (e) => {
    e.preventDefault();
    const zip = input.value,
      states = await areas;
    if (zip !== input.value) return;
    const state = Object.keys(states).find((s) => states[s].includes(zip));
    label.textContent = state
      ? "We serve " + zip + " in " + state + ". No travel fees."
      : "Please contact us to confirm this ZIP. Every ZIP in CT, MA and RI is covered.";
    checkedZip = zip;
    button.hidden = false;
    button.dataset.zip = zip;
    if (!uncertain) fields.zip.value = zip;
  };
}
const form = one("#estimate"),
  dialog = one("#quote"),
  message = one("#result"),
  fields = form.elements;
const params = new URLSearchParams(location.search);
let busy = false,
  uncertain = false,
  retry = params.get("simulate") === "retry",
  started = Date.now(),
  key = "",
  body = "";
let previousContext = null;
function begin(trigger) {
  const code = trigger.dataset.estimate;
  const notice = one("#context");
  notice.hidden = true;
  if (!busy) {
    if (form.hidden) {
      form.reset();
      form.hidden = false;
      message.textContent = "";
      key = "";
      started = Date.now();
      previousContext = null;
    }
    if (uncertain) {
      notice.hidden = false;
      notice.textContent =
        "Your previous request is still here. Check the service before retrying. Changing it will start a different sample request.";
    } else {
      if (
        trigger.closest(".entry,.three,.pack,#photoQuote") ||
        (code !== previousContext && (code || !form.dataset.edited))
      )
        fields.requestedCode.value = code;
      if (checkedZip && !fields.zip.value) fields.zip.value = checkedZip;
      previousContext = code;
    }
  }
  dialog.showModal();
  dialog.scrollTop = 0;
}
all("[data-estimate]").forEach((btn) => (btn.onclick = () => begin(btn)));
if (params.get("estimate") === "1") begin(one("[data-estimate]"));
fields.phone.oninput = (e) => {
  const input = e.target,
    raw = input.value;
  if (
    /[^\d\s().+-]/.test(raw) ||
    input.selectionStart !== raw.length ||
    e.inputType?.includes("delete")
  )
    return;
  let n = raw.replace(/\D/g, "");
  if (n.length === 11 && n.startsWith("1")) n = n.slice(1);
  if (n.length > 10 || n.startsWith("1")) return;
  input.value =
    n.length > 6
      ? "(" + n.slice(0, 3) + ") " + n.slice(3, 6) + "-" + n.slice(6)
      : n.length > 3
        ? "(" + n.slice(0, 3) + ") " + n.slice(3)
        : n;
};
function announce(text, target = message) {
  message.textContent = text;
  if (dialog.open) target.focus();
}
form.oninput = () => {
  form.dataset.edited = "yes";
  if (!uncertain) message.textContent = "";
};
form.onsubmit = async (e) => {
  e.preventDefault();
  if (busy || form.hidden) return;
  const data = Object.fromEntries(new FormData(form));
  for (const k in data) data[k] = data[k].trim();
  if (data.company) return announce("Unable to preview this request.");
  if (!data.firstName) return announce("Enter your first name.");
  if (!data.phone && !data.email)
    return announce("Enter a phone number or email.", fields.phone);
  if (
    data.phone &&
    !/^(?:\+?1)?[2-9]\d{2}[2-9]\d{6}$/.test(data.phone.replace(/[\s().-]/g, ""))
  )
    return announce(
      "Check your US phone number, including the area code.",
      fields.phone,
    );
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
    return announce("Enter a complete email address.", fields.email);
  if (!data.consent || !data.requestedCode || !/^\d{5}$/.test(data.zip))
    return announce("Check the required fields.");
  data.consent = true;
  data.page = location.pathname.slice(1) || "index.html";
  for (const part of ["Source", "Medium", "Term", "Campaign", "Content"]) {
    const val = params.get("utm_" + part.toLowerCase());
    if (val && /^[a-zA-Z0-9 _.-]{1,100}$/.test(val)) data["utm" + part] = val;
  }
  const encoded = JSON.stringify(data);
  if (!key || encoded !== body) {
    body = encoded;
    key = crypto.randomUUID();
  }
  // Memory only. No live challenge, network submission, persistent storage or logging.
  busy = true;
  form.setAttribute("aria-busy", "true");
  for (const input of fields) input.disabled = true;
  message.textContent = "Checking your sample request…";
  await new Promise((done) =>
    setTimeout(done, Math.max(450, 1600 - (Date.now() - started))),
  );
  busy = false;
  form.removeAttribute("aria-busy");
  for (const input of fields) input.disabled = false;
  if (retry) {
    retry = false;
    uncertain = true;
    return announce(
      "Simulated connection error. Your entries are still here. Retry to preview.",
    );
  }
  uncertain = false;
  form.hidden = true;
  announce(
    "Preview complete for " +
      fields.requestedCode.selectedOptions[0].text +
      " in " +
      data.zip +
      ". Nothing was sent. No appointment was booked.",
  );
  one("#context").hidden = true;
  delete form.dataset.edited;
  form.reset();
  body = "";
  key = "";
};
