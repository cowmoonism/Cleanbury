import { campaignFields, validRoute } from "./website-attribution.js";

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
all("figure[data-kind]").forEach((fig) => {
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
  one(".enlarge", fig).onclick = (event) => {
    event.currentTarget.focus({ preventScroll: true });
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
      all("figure[data-kind]").forEach((f) => {
        f.hidden =
          btn.dataset.filter !== "All" && f.dataset.kind !== btn.dataset.filter;
        if (!f.hidden) total++;
      });
      one("#matches").textContent =
        total + (total === 1 ? " project" : " projects");
      const box = one("#photoQuote"),
        request = one("[data-estimate]", box);
      const code = btn.dataset.service;
      galleryChoice = services.has(code) ? code : "";
      box.hidden = !galleryChoice;
      if (galleryChoice) {
        request.dataset.estimate = galleryChoice;
        request.textContent =
          "Estimate for " +
          Array.from(fields.requestedCode.options).find(
            (option) => option.value === code,
          ).text;
      }
    }),
);

const form = one("#estimate"),
  dialog = one("#quote"),
  message = one("#result"),
  notice = one("#context"),
  fields = form.elements,
  submit = one("[type=submit]", form),
  services = new Set(
    all("option", fields.requestedCode)
      .map((option) => option.value)
      .filter(Boolean),
  );
// This optional module must never delay or gate intake.
let metrics, confirmOperation;
if (one("#analytics-choice")) {
  import("./marketing.js")
    .then(({ install }) => {
      metrics = install();
      if (dialog.open && !form.hidden && !busy) metrics?.open(dialog, true);
    })
    .catch(() => {
      // No tracker available. Keep every service action available.
      one("#analytics-choice").hidden = true;
      one("#analytics-settings").hidden = true;
    });
}
let galleryChoice = "",
  busy = false,
  uncertain = false,
  unseen = false,
  key = "",
  body = "";

const lookup = one("#coverage-form");
let checkedZip = "";
if (lookup) {
  const button = one("[data-estimate]", lookup),
    label = one("[role=status]", lookup),
    input = one("input", lookup);
  input.oninput = () => {
    if (!busy && !uncertain && checkedZip && fields.zip.value === checkedZip)
      fields.zip.value = "";
    checkedZip = "";
    label.textContent = "";
    button.hidden = true;
  };
  lookup.onsubmit = async (e) => {
    e.preventDefault();
    const zip = input.value;
    let state,
      available = false;
    try {
      const response = await fetch("/assets/zips.json", {
        credentials: "omit",
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) {
        const states = await response.json();
        state = Object.keys(states).find((s) => states[s].includes(zip));
        available = true;
      }
    } catch {
      // Keep the inquiry available if the ZIP directory cannot be loaded.
    }
    if (zip !== input.value) return;
    metrics?.zip(
      state ? "covered" : available ? "manual_review" : "unavailable",
    );
    label.textContent = state
      ? "We serve " + zip + " in " + state + ". No travel fees."
      : "Please contact us to confirm this ZIP. Every ZIP in CT, MA and RI is covered.";
    checkedZip = zip;
    button.hidden = false;
    if (!busy && !uncertain) fields.zip.value = zip;
  };
}

// First touch within this tab. Persist only allowlisted route and campaign
// values. Never put form contents, full URLs or request identifiers in storage.
const page = location.pathname.slice(1) || "index.html";
const params = new URLSearchParams(location.search);
function attribution() {
  const storageKey = "cleanbury.landing";
  const now = Date.now();
  let landingPage = page,
    campaign = campaignFields(params);
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(storageKey));
    if (
      stored &&
      validRoute(stored.landingPage) &&
      Number.isFinite(stored.time) &&
      now >= stored.time &&
      now - stored.time < 30 * 60 * 1000
    ) {
      landingPage = stored.landingPage;
      const saved = new URLSearchParams();
      for (const part of ["Source", "Medium", "Term", "Campaign", "Content"]) {
        const value = stored.campaign?.["utm" + part];
        if (typeof value === "string")
          saved.set("utm_" + part.toLowerCase(), value);
      }
      campaign = campaignFields(saved);
    }
    if (validRoute(page))
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ landingPage, campaign, time: now }),
      );
  } catch {
    // Private browsing and storage restrictions must not block intake.
  }
  return { landingPage, ctaPage: page, page, ...campaign };
}
const source = attribution();

let config, loading;
async function configure() {
  if (config && Date.now() - config.receivedAt < 3300000 && config.uses < 5)
    return config;
  if (!loading) {
    loading = fetch("/api/leads", {
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const { services: catalog, challenge } = await response.json();
        if (!catalog?.length || typeof challenge !== "string" || !challenge)
          throw Error();
        config = {
          codes: new Set(catalog.map((service) => service.code)),
          challenge,
          receivedAt: Date.now(),
          uses: 0,
        };
        return config;
      })
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

function showRetryNotice() {
  notice.hidden = !uncertain;
  if (uncertain)
    notice.textContent =
      "Your previous request may have arrived. Editing your details starts a new request.";
}

function begin(trigger, code = trigger.dataset.estimate) {
  if (dialog.open) return;
  if (trigger.getClientRects().length) trigger.focus({ preventScroll: true });
  if (unseen) {
    unseen = false;
    dialog.showModal();
    message.focus();
    return;
  }
  if (!busy) {
    if (form.hidden) {
      form.hidden = false;
      message.textContent = "";
    }
    if (!uncertain) {
      // A generic opener resumes the draft, even when only the service
      // was preselected. A service-specific action can change that choice.
      const explicit =
        trigger.closest(".entry,.three,.pack,#photoQuote,.quoteBlock") ||
        galleryChoice ||
        code === "other";
      const choice = code || galleryChoice;
      if (services.has(choice) && (explicit || !fields.requestedCode.value))
        fields.requestedCode.value = choice;
      galleryChoice = "";
      if (checkedZip && !fields.zip.value) fields.zip.value = checkedZip;
      else if (lookup?.contains(trigger) && !fields.zip.value)
        fields.zip.value = lookup.elements.zip.value;
      clearFieldError();
    }
    submit.disabled = true;
    configure()
      .then(() => {
        submit.disabled = false;
        showRetryNotice();
      })
      .catch(() => {
        metrics?.error("configuration");
        notice.hidden = false;
        notice.textContent =
          "Online requests are unavailable. Reopen the form to retry or call Cleanbury.";
      });
  }
  dialog.showModal();
  metrics?.open(trigger);
  dialog.scrollTop = 0;
}
all("[data-estimate]").forEach((btn) => (btn.onclick = () => begin(btn)));
if (params.get("estimate") === "1") {
  const entry = all("header [data-estimate], .mobilebar [data-estimate]").find(
    (btn) => btn.getClientRects().length,
  );
  const requested = params.getAll("service");
  if (entry) {
    if (!requested.length) begin(entry);
    else
      begin(
        entry,
        requested.length === 1 && services.has(requested[0])
          ? requested[0]
          : "",
      );
  }
}

// Keep the caret next to the same digit while formatting pasted and edited
// numbers. Do not silently strip unsupported country codes or extensions.
const phone = fields.phone;
const digits = (value) => value.replace(/\D/g, "");
function formatPhone() {
  const raw = phone.value;
  if (
    /[^\d\s().+-]/.test(raw) ||
    (raw.includes("+") && !/^\s*\+\s*1[\d\s().-]*$/.test(raw))
  )
    return;
  let n = digits(raw);
  let index = digits(raw.slice(0, phone.selectionStart)).length;
  if (n.length === 11 && n.startsWith("1")) {
    n = n.slice(1);
    index--;
  }
  if (n.length > 10 || n.startsWith("1")) return;
  const formatted =
    n.length > 6
      ? "(" + n.slice(0, 3) + ") " + n.slice(3, 6) + "-" + n.slice(6)
      : n.length > 3
        ? "(" + n.slice(0, 3) + ") " + n.slice(3)
        : n;
  if (raw === formatted) return;
  phone.value = formatted;
  let position = 0;
  while (index > 0 && position < formatted.length) {
    if (/\d/.test(formatted[position])) index--;
    position++;
  }
  phone.setSelectionRange(position, position);
}
phone.oninput = formatPhone;
phone.onbeforeinput = (event) => {
  if (
    !event.cancelable ||
    phone.selectionStart !== phone.selectionEnd ||
    !/^deleteContent(Backward|Forward)$/.test(event.inputType)
  )
    return;
  const pos = phone.selectionStart;
  const before = event.inputType === "deleteContentBackward";
  const match = before
    ? phone.value.slice(0, pos).match(/\d[() -]+$/)
    : phone.value.slice(pos).match(/^[() -]+\d/);
  if (match) {
    event.preventDefault();
    phone.setRangeText(
      "",
      before ? pos - match[0].length : pos,
      before ? pos : pos + match[0].length,
      "start",
    );
    phone.dispatchEvent(new Event("input", { bubbles: true }));
  }
};

function clearFieldError() {
  const input = one("[aria-invalid=true]", form);
  if (!input) return;
  input.removeAttribute("aria-invalid");
  if (input === phone || input === fields.email)
    input.setAttribute("aria-describedby", "contact-help");
  else input.removeAttribute("aria-describedby");
  form.after(message);
  message.textContent = "";
}
function announce(text, target = message) {
  if (target !== message) metrics?.error("validation");
  clearFieldError();
  if (target !== message) {
    target.setAttribute("aria-invalid", "true");
    target.setAttribute("aria-describedby", "result");
    if (target === fields.consent) target.parentElement.after(message);
    else target.after(message);
  }
  message.textContent = text;
  if (dialog.open) {
    target.focus();
    revealFocusedControl();
  }
}
form.oninput = () => {
  clearFieldError();
  if (!uncertain && !busy) message.textContent = "";
};

form.onsubmit = async (event) => {
  event.preventDefault();
  if (!dialog.open || busy || form.hidden || submit.disabled) return;
  clearFieldError();
  const data = Object.fromEntries(new FormData(form));
  if (data.company !== "") return announce("Unable to send this request.");
  if (!services.has(data.requestedCode))
    return announce("Select a service or choose Other.", fields.requestedCode);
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
      Array.from(value).some(
        (char) =>
          char.charCodeAt(0) < 32 &&
          (name !== "comments" || !"\t\r\n".includes(char)),
      )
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
  if (!/^\d{5}$/.test(data.zip))
    return announce("Enter a five-digit ZIP code.", fields.zip);
  if (data.consent !== "on")
    return announce(
      "Please agree to service contact to send this request.",
      fields.consent,
    );
  const encoded = JSON.stringify({ ...data, consent: true, ...source });
  if (new TextEncoder().encode(encoded).length > 16384)
    return announce("Shorten your additional information.", fields.comments);
  if (!key || encoded !== body) {
    body = encoded;
    key = crypto.randomUUID();
    confirmOperation = metrics?.operation(data.requestedCode);
  }
  busy = true;
  form.setAttribute("aria-busy", "true");
  for (const input of fields) input.disabled = true;
  message.textContent = "Sending request…";
  let issue = "configuration",
    error,
    reference,
    attempted = false;
  try {
    const active = await configure();
    if (!active.codes.has(data.requestedCode)) {
      config = null;
      issue = "unavailable";
      error =
        "This service is currently unavailable. Please contact Cleanbury.";
    } else {
      const delay = 1600 - (Date.now() - active.receivedAt);
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      active.uses++;
      attempted = true;
      const response = await fetch("/api/leads", {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
          "X-Request-Proof": active.challenge,
        },
        body,
        signal: AbortSignal.timeout(15000),
      });
      issue =
        response.status === 403
          ? "configuration"
          : [400, 413].includes(response.status)
            ? "validation"
            : response.status === 429
              ? "unavailable"
              : "server";
      if (response.ok) {
        const receipt = await response.json();
        if (!/^CB-[0-9A-F]{16}$/.test(receipt.reference)) throw Error();
        reference = receipt.reference;
        if (response.status !== 200 || typeof reference !== "string")
          confirmOperation = undefined;
      } else if (response.status === 403) {
        config = null;
        error =
          "Please retry to reconnect the form. Your details are still here.";
      } else if (response.status === 429) {
        error = "Too many requests. Wait one minute and retry.";
      } else if (response.status === 400 || response.status === 413) {
        error =
          "Check your contact information, service and five-digit ZIP code.";
      } else if (response.status === 409) {
        error =
          "Request conflict. Check the previous confirmation before sending again.";
      } else throw Error();
    }
  } catch (failure) {
    if (failure?.name === "TimeoutError") issue = "timeout";
    else if (attempted && issue === "configuration") issue = "network";
    uncertain ||= attempted;
    error = uncertain
      ? "We could not confirm receipt. Retry with the same details."
      : "Please retry to reconnect the form. Your details are still here.";
  } finally {
    busy = false;
    form.removeAttribute("aria-busy");
    for (const input of fields) input.disabled = false;
  }
  if (!reference) {
    metrics?.error(issue);
    showRetryNotice();
    return announce(error);
  }
  confirmOperation?.();
  confirmOperation = undefined;
  uncertain = false;
  unseen = !dialog.open;
  form.hidden = true;
  form.reset();
  body = key = checkedZip = galleryChoice = "";
  notice.hidden = true;
  announce(
    "Request received. We'll contact you to discuss your service and confirm availability. Reference " +
      reference +
      ". No appointment has been booked.",
  );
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
// On mobile a keyboard can shrink only the visual viewport. Keep the dialog
// scroll range usable without moving it while the visitor is pinch zooming.
function fitDialog() {
  const viewport = window.visualViewport;
  if (
    viewport &&
    viewport.scale === 1 &&
    viewport.height < window.innerHeight
  ) {
    dialog.style.top = viewport.offsetTop + "px";
    dialog.style.bottom =
      Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) +
      "px";
    dialog.style.maxHeight = viewport.height * 0.88 + "px";
  } else {
    dialog.style.top = dialog.style.bottom = dialog.style.maxHeight = "";
  }
  revealFocusedControl();
}
window.addEventListener("resize", fitDialog);
window.visualViewport?.addEventListener("resize", fitDialog);
window.visualViewport?.addEventListener("scroll", fitDialog);
fitDialog();
form.addEventListener("focusin", revealFocusedControl);
