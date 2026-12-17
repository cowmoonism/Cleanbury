// Intent events stay in the current document. Never attach a URL, field or reference.
function measure(action) {
  document.dispatchEvent(new globalThis.CustomEvent("cleanbury:" + action));
}
document.addEventListener("click", (event) => {
  const href = event.target.closest?.("a")?.getAttribute("href");
  if (href?.startsWith("tel:")) measure("click_call");
  if (href?.startsWith("sms:")) measure("click_sms");
});
const dialog = document.getElementById("quote");
const form = document.getElementById("quoteform");
const status = document.getElementById("form-status");
const menu = document.querySelector(".menu");
const nav = document.getElementById("nav");
let quoteTrigger;
let configured = false;
let keepResult = false;
let pageTop;
const heading = document.createElement("div");
heading.className = "quote-heading";
const inner = dialog.querySelector(".modal-inner");
inner.prepend(heading);
heading.append(dialog.querySelector(".close"), dialog.querySelector("h2"));
const viewport = globalThis.visualViewport;
function fitDialog() {
  if (!dialog.open || !viewport) return;
  // Follow the keyboard, but leave pinch zoom entirely to the browser.
  if (viewport.scale !== 1) {
    dialog.style.removeProperty("--viewport-height");
    dialog.style.removeProperty("--viewport-top");
    return;
  }
  dialog.style.setProperty("--viewport-height", viewport.height + "px");
  dialog.style.setProperty("--viewport-top", viewport.offsetTop + "px");
  const field = document.activeElement;
  if (!dialog.contains(field) || field === dialog || field.matches(".close"))
    return;
  const box = field.getBoundingClientRect();
  const area = dialog.getBoundingClientRect();
  const clearance = heading.offsetHeight + 10;
  if (box.bottom > area.bottom - 12)
    dialog.scrollTop += box.bottom - area.bottom + 12;
  else if (box.top < area.top + clearance)
    dialog.scrollTop -= area.top + clearance - box.top;
}
const updateDialog = () => globalThis.requestAnimationFrame(fitDialog);
viewport?.addEventListener("resize", updateDialog);
viewport?.addEventListener("scroll", updateDialog);
dialog.addEventListener("focusin", updateDialog);
document.querySelectorAll(".quote").forEach((button) => {
  button.addEventListener("click", (event) => {
    if (dialog.open) return;
    closeMenu();
    measure("estimate_open");
    quoteTrigger = button;
    pageTop = globalThis.scrollY;
    document.body.style.setProperty("--page-offset", -pageTop + "px");
    document.body.classList.add("quote-open");
    if (form.getAttribute("aria-busy") === "true" || keepResult) {
      dialog.showModal();
      fitDialog();
      status.focus();
      return;
    }
    form.hidden = false;
    status.classList.remove("received");
    status.textContent = "";
    if (!configured)
      document.getElementById("service-select").value =
        button.dataset.service || "";
    dialog.showModal();
    dialog.scrollTop = 0;
    fitDialog();
    if (
      event.detail === 0 ||
      !globalThis.matchMedia("(pointer: coarse)").matches
    )
      form.elements.namedItem("name").focus({ preventScroll: true });
  });
});
document
  .querySelector(".close")
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  document.body.classList.remove("quote-open");
  document.body.style.removeProperty("--page-offset");
  if (pageTop !== undefined)
    globalThis.scrollTo({ top: pageTop, behavior: "instant" });
  quoteTrigger?.focus({ preventScroll: true });
});
dialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const controls = [
    ...dialog.querySelectorAll("button, input, select, textarea, a[href]"),
  ].filter(
    (element) => !element.disabled && element.getClientRects().length > 0,
  );
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    first && last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
// Native modal dialogs trap focus and handle Escape (the cancel event).
dialog.addEventListener("click", (event) => {
  const bounds = dialog.getBoundingClientRect();
  if (
    event.target === dialog &&
    (event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom)
  )
    dialog.close();
});
function closeMenu() {
  nav.classList.remove("open");
  menu.setAttribute("aria-expanded", "false");
}
menu.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
});
nav
  .querySelectorAll("a")
  .forEach((link) => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    closeMenu();
    menu.focus();
  }
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (document.body.dataset.intake === "online") {
    status.textContent =
      "Online requests are temporarily unavailable. Please call Cleanbury.";
    return;
  }
  const values = new FormData(form);
  status.textContent = `Preview ready for ${values.get("name")}: ${values.get("service")} in ZIP ${values.get("zip")}. No data was sent.`;
});

// The standalone prototype and the Render export never enable the staff demo.
const online =
  document.body.dataset.intake === "online" && location.protocol === "https:";
if (
  online ||
  (location.hostname === "127.0.0.1" && location.protocol === "http:")
) {
  let loading = false;
  const configure = () => {
    if (loading || configured) return;
    loading = true;
    fetch("/api/leads", {
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(install)
      .catch(() => {
        if (online)
          status.textContent =
            "Online requests are unavailable. Reopen this form to retry or call Cleanbury.";
      })
      .finally(() => {
        loading = false;
      });
  };
  const install = (config) => {
    if (!config?.services?.length) throw Error();
    configured = true;
    status.textContent = "";
    const services = document.getElementById("service-select");
    const lookup = new Map(config.services.map((s) => [s.name, s.code]));
    if (!online) lookup.set("Air Duct Sanitizing", "sanitize");
    const chosen = services.value || quoteTrigger?.dataset.service;
    if (quoteTrigger?.dataset.zip && !form.elements.namedItem("zip").value)
      form.elements.namedItem("zip").value = quoteTrigger.dataset.zip;
    services.replaceChildren(
      new Option("Select a service", ""),
      ...config.services.map((s) => new Option(s.name, s.code)),
    );
    services.value = lookup.get(chosen) || "";
    const first = form.elements.namedItem("name");
    first.parentElement.firstChild.textContent = "First Name *";
    first.parentElement.classList.add("wide");
    first.placeholder = "John";
    first.autocomplete = "given-name";
    first.maxLength = 80;
    const phone = form.elements.namedItem("phone");
    phone.required = false;
    phone.maxLength = 32;
    phone.placeholder = "(555) 123-4567";
    const email = form.elements.namedItem("email");
    email.parentElement.firstChild.textContent = "Email";
    email.placeholder = "john@example.com";
    email.maxLength = 254;
    for (const el of [phone, email])
      el.setAttribute("aria-describedby", "contact-help");
    const zip = form.elements.namedItem("zip");
    zip.required = true;
    zip.maxLength = 5;
    zip.parentElement.firstChild.textContent = "ZIP Code *";
    zip.parentElement.insertAdjacentHTML(
      "beforebegin",
      `
        <p class="wide" id="contact-help">Please provide a phone number or email.</p>
        <label class="wide">Street Address (optional)<input name="street" autocomplete="address-line1" maxlength="160" placeholder="123 Main St, Apt 4B"></label>
      `,
    );
    services.parentElement.firstChild.textContent = "Service *";
    services.parentElement.classList.remove("wide");
    const message = form.elements.namedItem("message");
    message.parentElement.firstChild.textContent =
      "Additional Information (optional)";
    message.placeholder =
      "Tell us about your home, preferred appointment date or any special requests.";
    message.maxLength = 2000;
    const submit = form.querySelector('[type="submit"]');
    submit.textContent = "Get My Free Estimate";
    submit.insertAdjacentHTML(
      "beforebegin",
      `
        <label hidden>Leave empty<input name="company" tabindex="-1" autocomplete="off"></label>
        <label class="wide inquiry-check"><input type="checkbox" name="consent" required> I agree that Cleanbury may contact me about this request. No marketing signup. *</label>
        ${online ? '<p class="wide"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a> · <a href="/terms" target="_blank" rel="noopener">Terms of Service</a></p>' : ""}
      `,
    );
    submit.insertAdjacentHTML(
      "afterend",
      '<p class="wide obligation">No obligation. No travel fees.</p>',
    );
    dialog.querySelector(".demo").textContent = online
      ? "Do not include sensitive information or access codes. No appointment is booked."
      : "Local demonstration. Use synthetic information only.";
    submit.disabled = false;
    let receivedAt = Date.now();
    status.tabIndex = -1;
    status.setAttribute("aria-live", "polite");
    let busy = false,
      last = "",
      key = "",
      sent = false;
    const announce = (text) => {
      status.textContent = text;
      status.focus();
    };
    form.addEventListener("input", () => {
      if (sent) {
        sent = false;
        submit.disabled = false;
        status.textContent = "";
      }
    });
    document.querySelectorAll(".quote").forEach((button) =>
      button.addEventListener("click", () => {
        if (keepResult) {
          if (sent) keepResult = false;
          return;
        }
        if (sent) {
          form.reset();
          sent = false;
          submit.disabled = false;
          key = "";
          last = "";
        }
        if (!busy) {
          if (button.dataset.service)
            services.value = lookup.get(button.dataset.service) || "";
          if (button.dataset.zip) zip.value = button.dataset.zip;
        }
      }),
    );
    form.addEventListener(
      "submit",
      async (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (busy || sent) return;
        const v = Object.fromEntries(new FormData(form));
        if (!v.email.trim() && !v.phone.trim())
          return announce("Enter an email address or phone number.");
        if (
          v.phone.trim() &&
          !/^(?:\+?1)?[2-9]\d{2}[2-9]\d{6}$/.test(
            v.phone.replace(/[\s().-]/g, ""),
          )
        )
          return announce(
            "Check your US phone number, including the area code.",
          );
        if (!v.name.trim()) return announce("Enter your first name.");
        const data = {
          firstName: v.name,
          email: v.email,
          phone: v.phone,
          zip: v.zip,
          requestedCode: v.service,
          street: v.street,
          comments: v.message,
          company: v.company,
          consent: v.consent === "on",
          page: location.pathname.slice(1) || "index.html",
        };
        const query = new URLSearchParams(location.search);
        for (const part of [
          "Source",
          "Medium",
          "Term",
          "Campaign",
          "Content",
        ]) {
          const value = query.get("utm_" + part.toLowerCase());
          if (value && /^[a-zA-Z0-9 _.-]{1,100}$/.test(value))
            data["utm" + part] = value;
        }
        const body = JSON.stringify(data);
        if (body !== last) {
          key = crypto.randomUUID();
          last = body;
        }
        measure("estimate_submit");
        busy = true;
        submit.disabled = true;
        form.setAttribute("aria-busy", "true");
        for (const field of form.elements) field.disabled = true;
        status.textContent = "Sending request...";
        try {
          if (online) {
            if (Date.now() - receivedAt > 3300000) {
              const next = await fetch("/api/leads", {
                credentials: "omit",
                cache: "no-store",
                signal: AbortSignal.timeout(8000),
              });
              if (!next.ok) throw Error();
              const fresh = await next.json();
              if (!fresh.challenge) throw Error();
              config.challenge = fresh.challenge;
              receivedAt = Date.now();
            }
            const delay = 1600 - (Date.now() - receivedAt);
            if (delay > 0)
              await new Promise((resolve) => setTimeout(resolve, delay));
          }
          const r = await fetch("/api/leads", {
            method: "POST",
            credentials: "omit",
            headers: {
              "Content-Type": "application/json",
              "Idempotency-Key": key,
              ...(online ? { "X-Request-Proof": config.challenge } : {}),
            },
            body,
            signal: AbortSignal.timeout(15000),
          });
          if (!r.ok) {
            if (r.status === 403) {
              receivedAt = 0;
              return announce(
                "Please retry to reconnect the form. Your details are still here.",
              );
            }
            if (r.status === 429)
              return announce("Too many requests. Wait one minute and retry.");
            if (r.status === 400)
              return announce(
                "Check your contact information, service and five-digit ZIP code.",
              );
            if (r.status === 409)
              return announce(
                "Request conflict. Check the previous confirmation before sending again.",
              );
            throw Error();
          }
          const { reference } = await r.json();
          if (!/^CB-[0-9A-F]{16}$/.test(reference)) throw Error();
          measure("lead_created");
          sent = true;
          form.hidden = true;
          status.classList.add("received");
          form.reset();
          last = "";
          key = "";
          announce(
            "Thank you! We've received your request. We'll contact you to discuss your service and confirm availability. Reference " +
              reference +
              ". No appointment has been booked.",
          );
        } catch {
          announce(
            "We could not confirm receipt. Retry with the same details.",
          );
        } finally {
          // An uncertain result must reopen with the same payload and key.
          // Show a receipt that arrived while closed once before starting over.
          keepResult = !sent || !dialog.open;
          busy = false;
          form.removeAttribute("aria-busy");
          for (const field of form.elements) field.disabled = false;
          submit.disabled = sent;
        }
      },
      true,
    );
  };
  configure();
  if (online) {
    document
      .querySelectorAll(".quote")
      .forEach((button) => button.addEventListener("click", configure));
  }
}

const checker = document.getElementById("coverage-form");
if (checker) {
  const field = checker.querySelector("input"),
    result = checker.querySelector('[role="status"]'),
    estimate = checker.querySelector(".quote");
  const served = new Set(checker.dataset.zips.split(","));
  field.addEventListener("input", () => {
    result.textContent = "";
    estimate.hidden = true;
  });
  checker.addEventListener("submit", (event) => {
    event.preventDefault();
    measure("zip_check");
    if (served.has(field.value)) measure("zip_check_success");
    result.textContent = served.has(field.value)
      ? "Great news! We serve your area. No travel fees apply."
      : "Please contact us to confirm service availability.";
    estimate.dataset.zip = field.value;
    estimate.hidden = false;
  });
}
const viewer = document.getElementById("viewer");
if (viewer) {
  const shots = Array.from(document.querySelectorAll(".pair a"));
  const [closePhoto, previous, next] = viewer.querySelectorAll("button");
  const photo = viewer.querySelector("img");
  let position = 0,
    trigger;
  function showPhoto(i) {
    position = (i + shots.length) % shots.length;
    const link = shots[position];
    photo.alt = link.querySelector("img").alt;
    photo.src = link.href;
    viewer.querySelector("p").textContent =
      link.closest("article").querySelector("h3").textContent +
      " · " +
      link.dataset.phase +
      " (" +
      (position + 1) +
      " of " +
      shots.length +
      ")";
  }
  shots.forEach((link, i) =>
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      measure("gallery_open");
      trigger = link;
      showPhoto(i);
      viewer.showModal();
      closePhoto.focus();
    }),
  );
  closePhoto.addEventListener("click", () => viewer.close());
  previous.addEventListener("click", () => showPhoto(position - 1));
  next.addEventListener("click", () => showPhoto(position + 1));
  viewer.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") showPhoto(position + 1);
    if (event.key === "ArrowLeft") showPhoto(position - 1);
    if (
      event.key === "Tab" &&
      event.shiftKey &&
      document.activeElement === closePhoto
    ) {
      event.preventDefault();
      next.focus();
    } else if (
      event.key === "Tab" &&
      !event.shiftKey &&
      document.activeElement === next
    ) {
      event.preventDefault();
      closePhoto.focus();
    }
  });
  viewer.addEventListener("close", () =>
    trigger?.focus({ preventScroll: true }),
  );
}
