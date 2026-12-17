const dialog = document.getElementById("quote");
const form = document.getElementById("quoteform");
const status = document.getElementById("form-status");
const menu = document.querySelector(".menu");
const nav = document.getElementById("nav");
let quoteTrigger;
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
    quoteTrigger = button;
    pageTop = globalThis.scrollY;
    document.body.style.setProperty("--page-offset", -pageTop + "px");
    document.body.classList.add("quote-open");
    if (form.getAttribute("aria-busy") === "true") {
      dialog.showModal();
      fitDialog();
      status.focus();
      return;
    }
    form.hidden = false;
    status.classList.remove("received");
    status.textContent = "";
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
  fetch("/api/leads", { credentials: "omit", cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((config) => {
      if (!config?.services?.length) return;
      const services = document.getElementById("service-select");
      const lookup = new Map(config.services.map((s) => [s.name, s.code]));
      if (!online) lookup.set("Air Duct Sanitizing", "sanitize");
      const chosen = services.value;
      services.replaceChildren(
        new Option("Select a service", ""),
        ...config.services.map((s) => new Option(s.name, s.code)),
      );
      services.value = lookup.get(chosen) || "";
      const first = form.elements.namedItem("name");
      first.parentElement.firstChild.textContent = "First name *";
      first.placeholder = "First name";
      first.autocomplete = "given-name";
      first.maxLength = 80;
      const phone = form.elements.namedItem("phone");
      phone.required = false;
      phone.parentElement.firstChild.textContent = "Phone";
      phone.maxLength = 32;
      if (online) {
        const email = form.elements.namedItem("email");
        email.parentElement.firstChild.textContent = "Email";
        email.removeAttribute("placeholder");
        phone.removeAttribute("placeholder");
      }
      const zip = form.elements.namedItem("zip");
      zip.required = false;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = false;
      submit.textContent = "Send request";
      const notice = dialog.querySelector(".demo");
      notice.textContent = online
        ? "Cleanbury uses your information to review and respond to this request. No appointment is booked."
        : "Local demonstration. Use synthetic information only. This is a request, not a confirmed appointment or final estimate.";
      first.parentElement.insertAdjacentHTML(
        "afterend",
        '<label>Last name<input name="lastName" autocomplete="family-name" maxlength="80"></label>',
      );
      services.parentElement.firstChild.textContent = "Service *";
      services.parentElement.insertAdjacentHTML(
        "beforebegin",
        `
    <label>City<input name="city" autocomplete="address-level2" maxlength="80"></label>
    <label>State<input name="state" autocomplete="address-level1" maxlength="2" placeholder="CT"></label>
    <label class="wide">Service address<input name="street" autocomplete="street-address" maxlength="160"></label>`,
      );
      services.parentElement.insertAdjacentHTML(
        "afterend",
        `
    <label>Preferred date<input type="date" name="preferredDate"></label>
    <label>Eastern time<select name="window"><option value="">No preference</option><option value="540,720">9 am - noon</option><option value="720,900">Noon - 3 pm</option><option value="900,1080">3 - 6 pm</option></select></label>
    <label class="wide">Property information<input name="property" maxlength="500"></label>
    <label hidden>Leave empty<input name="company" tabindex="-1" autocomplete="off"></label>`,
      );
      submit.insertAdjacentHTML(
        "beforebegin",
        online
          ? '<label class="wide inquiry-check"><input type="checkbox" name="consent" required> I agree that Cleanbury may contact me about this request. No marketing signup. *</label><p class="wide"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a> · <a href="/terms" target="_blank" rel="noopener">Service terms</a></p>'
          : '<label class="wide inquiry-check"><input type="checkbox" name="consent" required> I agree that Cleanbury may contact me about this request. No marketing signup. *</label>',
      );
      form.insertAdjacentHTML(
        "afterbegin",
        online
          ? '<p class="wide">* Required. Provide a phone number or email. Do not include sensitive information or access codes.</p>'
          : '<p class="wide">* Required. Provide at least one phone number or email. Use synthetic details only.</p>',
      );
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
          if (sent) {
            form.reset();
            sent = false;
            submit.disabled = false;
            key = "";
            last = "";
          }
          if (!busy) services.value = lookup.get(button.dataset.service) || "";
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
          if (v.window && !v.preferredDate)
            return announce("Select a date for your preferred time.");
          const data = {
            firstName: v.name,
            lastName: v.lastName,
            email: v.email,
            phone: v.phone,
            zip: v.zip,
            requestedCode: v.service,
            city: v.city,
            state: v.state,
            street: v.street,
            property: v.property,
            comments: v.message,
            company: v.company,
            consent: v.consent === "on",
            preferredDate: v.preferredDate,
            page: location.pathname.slice(1) || "index.html",
          };
          if (v.window)
            [data.preferredStart, data.preferredEnd] = v.window
              .split(",")
              .map(Number);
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
          busy = true;
          submit.disabled = true;
          form.setAttribute("aria-busy", "true");
          for (const field of form.elements) field.disabled = true;
          status.textContent = "Sending request...";
          try {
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
              if (r.status === 403)
                return announce(
                  "Please wait two seconds and retry. For an expired form, refresh the page.",
                );
              if (r.status === 429)
                return announce(
                  "Too many requests. Wait one minute and retry.",
                );
              if (r.status === 400)
                return announce(
                  "Check your contact information, state, ZIP and preferred date. Use a US phone number.",
                );
              if (r.status === 409)
                return announce(
                  "Request conflict. Check the previous confirmation before sending again.",
                );
              throw Error();
            }
            const { reference } = await r.json();
            if (!/^CB-[0-9A-F]{16}$/.test(reference)) throw Error();
            sent = true;
            form.hidden = true;
            status.classList.add("received");
            form.reset();
            last = "";
            key = "";
            announce(
              "Request received. Reference " +
                reference +
                ". No appointment has been booked.",
            );
          } catch {
            announce(
              "We could not confirm receipt. Retry with the same details.",
            );
          } finally {
            busy = false;
            form.removeAttribute("aria-busy");
            for (const field of form.elements) field.disabled = false;
            submit.disabled = sent;
          }
        },
        true,
      );
    })
    .catch(() => {});
}
