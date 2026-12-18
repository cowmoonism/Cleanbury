const el = (id) => document.getElementById(id);
const screenList = el("screen"),
  frame = el("frame"),
  still = el("still");
let mobile = false,
  ref = "current";
function fit() {
  const f = frame.firstChild;
  if (!f) return;
  const width = mobile ? 390 : 1440,
    scale = Math.min(1, frame.clientWidth / width);
  f.width = width;
  f.height = Math.round(frame.clientHeight / scale);
  f.style.transform = "scale(" + scale + ")";
}
function updateStill(path) {
  const url = new URL(path, location.origin);
  const isForm = url.searchParams.get("estimate") === "1";
  const variant = url.searchParams.get("direction") === "B";
  screenList.value = isForm
    ? "/?estimate=1"
    : variant
      ? "/?direction=B"
      : url.pathname;
  el("open").href = path;
  const img = new Image();
  const slug = isForm
    ? "estimate"
    : variant && ref === "r1"
      ? "illustrated"
      : url.pathname.slice(1).replace(".html", "") || "index";
  const missing = slug === "before-after" && ref === "current";
  img.src =
    "/" +
    ref +
    "/" +
    (missing ? "air-duct-cleaning" : slug) +
    (mobile ? "-mobile" : "-desktop") +
    ".webp";
  const description =
    (ref === "current" ? "Production" : "Revision 1") +
    (missing
      ? " · duct service page (no gallery)"
      : isForm
        ? " · estimate form"
        : " · screenshot");
  img.alt = description + " " + slug;
  still.setAttribute("aria-label", description);
  still.previousElementSibling.textContent = description;
  still.replaceChildren(img);
  still.scrollTop = 0;
}
function show() {
  const path = screenList.value;
  updateStill(path);
  const f = document.createElement("iframe");
  f.title = "Explore Website 2.0";
  f.src = path;
  f.onload = () => {
    if (frame.firstChild !== f) return;
    const { pathname, search } = f.contentWindow.location;
    if (screenList.value !== pathname + search) updateStill(pathname + search);
  };
  frame.replaceChildren(f);
  fit();
}
new ResizeObserver(fit).observe(frame);
function pick(a, b) {
  el(a).setAttribute("aria-pressed", "true");
  el(b).setAttribute("aria-pressed", "false");
}
el("mob").onclick = () => {
  mobile = true;
  pick("mob", "desk");
  document.body.classList.add("phone");
  show();
};
el("desk").onclick = () => {
  mobile = false;
  pick("desk", "mob");
  document.body.classList.remove("phone");
  show();
};
for (const key of ["both", "new", "rev1"]) {
  el(key).onclick = () => {
    for (const other of ["both", "new", "rev1"])
      el(other).setAttribute("aria-pressed", String(key === other));
    document.body.classList.toggle("solo", key === "new");
    if (key !== "new") {
      ref = key === "rev1" ? "r1" : "current";
      updateStill(el("open").getAttribute("href"));
    }
    fit();
  };
}
screenList.onchange = show;
show();
