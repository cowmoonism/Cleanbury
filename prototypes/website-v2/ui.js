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
  const slide = one(".slide", fig);
  const pending = all("img", fig).map(
    (img) =>
      new Promise((resolve, reject) => {
        if (img.complete) {
          if (img.naturalWidth) resolve();
          else reject();
          return;
        }
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", reject, { once: true });
      }),
  );
  Promise.all(pending)
    .then(() => slide.classList.remove("pending"))
    .catch(() => {
      slide.classList.add("unavailable");
      one(".enlarge", fig).hidden = true;
      one("figcaption span", fig).append(" (comparison could not load)");
    });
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
        request = one("a", box);
      box.hidden = btn.dataset.filter === "All";
      const dryer = btn.dataset.filter === "Dryer vent";
      for (const link of all(
        "a[href^='/services.html?estimate=1'],a[href^='" +
          location.origin +
          "/services.html?estimate=1']",
      )) {
        const target = new URL(link.href);
        if (box.hidden) target.searchParams.delete("service");
        else target.searchParams.set("service", dryer ? "dryer" : "duct");
        link.href = target.pathname + target.search;
      }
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
    if (!busy && !uncertain && checkedZip && fields.zip.value === checkedZip)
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
    if (!busy && !uncertain) fields.zip.value = zip;
  };
}
const form = one("#estimate"),
  dialog = one("#quote"),
  message = one("#result"),
  fields = form.elements;
const params = new URLSearchParams(location.search);
const campaign = {};
for (const part of ["Source", "Medium", "Term", "Campaign", "Content"]) {
  const key = "utm_" + part.toLowerCase();
  const value = params.get(key);
  if (!value || !/^[a-zA-Z0-9 _.-]{1,100}$/.test(value)) continue;
  campaign["utm" + part] = value;
  for (const link of all('a[href^="/services.html?estimate=1"]')) {
    const url = new URL(link.href);
    url.searchParams.set(key, value);
    link.href = url.pathname + url.search;
  }
}
const entry = one("[data-estimate]");
const services = new Set(
  all("option", fields.requestedCode)
    .map((option) => option.value)
    .filter(Boolean),
);
let busy = false,
  uncertain = false,
  unseen = false,
  simulation = params.get("simulate"),
  issued = 0,
  uses = 0,
  accepted = null,
  key = "",
  body = "";
let previousContext = null;
function begin(trigger, code = trigger.dataset.estimate) {
  if (!dialog.open && trigger.getClientRects().length)
    trigger.focus({ preventScroll: true });
  const notice = one("#context");
  notice.hidden = true;
  if (!busy) {
    if (unseen) {
      unseen = false;
      dialog.showModal();
      message.focus();
      return;
    }
    if (form.hidden) {
      form.reset();
      form.hidden = false;
      message.textContent = "";
      key = "";
      previousContext = null;
    }
    if (uncertain) {
      notice.hidden = false;
      notice.textContent =
        "Your previous request is still here. Retry with the same details. Editing them starts a new sample request.";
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
  if (!issued) issued = Date.now();
  dialog.showModal();
  dialog.scrollTop = 0;
}
all("[data-estimate]").forEach((btn) => (btn.onclick = () => begin(btn)));
if (entry && params.get("estimate") === "1") {
  const service = params.get("service");
  begin(
    entry,
    location.pathname === "/services.html" && services.has(service)
      ? service
      : entry.dataset.estimate,
  );
}
fields.phone.oninput = (e) => {
  const input = e.target,
    raw = input.value;
  if (
    /[^\d\s().+-]/.test(raw) ||
    (raw.includes("+") && !/^\s*\+\s*1[\d\s().-]*$/.test(raw)) ||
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
function clearFieldError() {
  const input = one("[aria-invalid=true]", form);
  if (!input) return;
  input.removeAttribute("aria-invalid");
  input.removeAttribute("aria-describedby");
  form.after(message);
  message.textContent = "";
}
function announce(text, target = message) {
  clearFieldError();
  if (target !== message) {
    target.setAttribute("aria-invalid", "true");
    target.setAttribute("aria-describedby", "result");
    target.after(message);
  }
  message.textContent = text;
  if (dialog.open) target.focus();
}
form.oninput = () => {
  clearFieldError();
  form.dataset.edited = "yes";
  if (!uncertain) message.textContent = "";
};
// Simulate only the timing and replay behavior. No credentials, requests or storage.
async function preview(requestKey, payload) {
  if (Date.now() - issued > 3300000 || uses >= 5) {
    issued = Date.now();
    uses = 0;
  }
  await new Promise((done) =>
    setTimeout(done, Math.max(450, 1600 - (Date.now() - issued))),
  );
  const scenario = simulation;
  simulation = null;
  const elapsed = Date.now() - issued;
  if (scenario === "proof" || elapsed < 1500 || elapsed > 3600000) {
    issued = 0;
    return "expired";
  }
  uses++;
  if (scenario === "retry") return "uncertain";
  if (accepted?.key === requestKey)
    return accepted.body === payload ? "replayed" : "conflict";
  accepted = { key: requestKey, body: payload };
  return scenario === "lost" ? "uncertain" : "complete";
}
form.onsubmit = async (e) => {
  e.preventDefault();
  if (!entry || !dialog.open || busy || form.hidden) return;
  clearFieldError();
  const data = Object.fromEntries(new FormData(form));
  if (data.company !== "") return announce("Unable to preview this request.");
  for (const name of [
    "firstName",
    "lastName",
    "phone",
    "email",
    "street",
    "comments",
  ]) {
    const value = data[name];
    if (
      typeof value !== "string" ||
      value.length > fields[name].maxLength ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value) ||
      (name !== "comments" && /[\t\r\n]/.test(value))
    )
      return announce(
        "Check the length and characters in this field.",
        fields[name],
      );
  }
  if (!data.firstName.trim())
    return announce("Enter your first name.", fields.firstName);
  if (!data.phone.trim() && !data.email.trim())
    return announce("Enter a phone number or email.", fields.phone);
  if (
    data.phone.trim() &&
    !/^(?:\+?1)?[2-9]\d{2}[2-9]\d{6}$/.test(data.phone.replace(/[\s().-]/g, ""))
  )
    return announce(
      "Check your US phone number, including the area code.",
      fields.phone,
    );
  if (data.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
    return announce("Enter a complete email address.", fields.email);
  if (
    data.consent !== "on" ||
    !services.has(data.requestedCode) ||
    !/^\d{5}$/.test(data.zip)
  )
    return announce("Check the required fields.");
  data.consent = true;
  data.page = location.pathname.slice(1) || "index.html";
  const encoded = JSON.stringify({ ...data, ...campaign });
  if (new TextEncoder().encode(encoded).length > 16384)
    return announce("Shorten your additional information.", fields.comments);
  if (!key || encoded !== body) {
    body = encoded;
    key = crypto.randomUUID();
  }
  busy = true;
  form.setAttribute("aria-busy", "true");
  for (const input of fields) input.disabled = true;
  message.textContent = "Checking your sample request…";
  let outcome;
  try {
    outcome = await preview(key, body);
  } finally {
    busy = false;
    form.removeAttribute("aria-busy");
    for (const input of fields) input.disabled = false;
  }
  if (
    outcome === "expired" ||
    outcome === "conflict" ||
    outcome === "uncertain"
  ) {
    uncertain = true;
    return announce(
      outcome === "expired"
        ? "Sample verification expired. Try again with the same details."
        : outcome === "conflict"
          ? "Sample request conflict. Check the previous request."
          : "Simulated connection error. Your entries are still here. Retry with the same details.",
    );
  }
  uncertain = false;
  unseen = !dialog.open;
  form.hidden = true;
  announce(
    "Preview complete for " +
      fields.requestedCode.selectedOptions[0].text +
      " in " +
      data.zip +
      (outcome === "replayed" ? ". Original preview recovered." : ".") +
      " Nothing was sent. No appointment was booked.",
  );
  one("#context").hidden = true;
  delete form.dataset.edited;
  form.reset();
  body = "";
  key = "";
  accepted = null;
};

// A smaller visual viewport can leave focus under a soft keyboard.
let keyboardFrame;
function revealFocusedControl() {
  cancelAnimationFrame(keyboardFrame);
  keyboardFrame = requestAnimationFrame(() => {
    const input = document.activeElement;
    if (
      !dialog.open ||
      !form.contains(input) ||
      !input.matches("input,textarea,select,button")
    )
      return;
    const viewport = window.visualViewport;
    const top =
      Math.max(
        one(".dialogHead", dialog).getBoundingClientRect().bottom,
        viewport?.offsetTop || 0,
      ) + 7;
    const bottom =
      Math.min(
        dialog.getBoundingClientRect().bottom,
        viewport ? viewport.offsetTop + viewport.height : window.innerHeight,
      ) - 7;
    const rect = input.getBoundingClientRect();
    const end =
      input.getAttribute("aria-invalid") === "true"
        ? message.getBoundingClientRect().bottom
        : rect.bottom;
    if (bottom > top && (rect.top < top || end > bottom))
      dialog.scrollTop += (rect.top + end - top - bottom) / 2;
  });
}
window.addEventListener("resize", revealFocusedControl);
window.visualViewport?.addEventListener("resize", revealFocusedControl);
form.addEventListener("focusin", revealFocusedControl);
