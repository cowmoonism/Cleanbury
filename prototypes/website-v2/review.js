const el = (id) => document.getElementById(id);
const screenList = el("screen"),
  frame = el("frame"),
  still = el("still");
let mobile = false;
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
  screenList.value = path;
  el("open").href = path;
  const img = new Image();
  let slug = path.split("?")[0].slice(1).replace(".html", "") || "index";
  if (slug === "before-after") slug = "air-duct-cleaning";
  img.src =
    "/current/" +
    (path.includes("estimate")
      ? mobile
        ? "estimate-mobile"
        : "estimate-desktop"
      : slug + (mobile ? "-mobile" : "-desktop")) +
    ".webp";
  img.alt = path.includes("estimate")
    ? "Current estimate form"
    : "Current " + slug + " page";
  still.previousElementSibling.textContent = path.includes("estimate")
    ? "Current · estimate form"
    : path.includes("before-after")
      ? "Current · duct project section on service page"
      : "Current · screenshot";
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
el("both").onclick = () => {
  pick("both", "new");
  document.body.classList.remove("solo");
  fit();
};
el("new").onclick = () => {
  pick("new", "both");
  document.body.classList.add("solo");
  fit();
};
screenList.onchange = show;
show();
