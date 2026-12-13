const dialog = document.getElementById("quote");
const form = document.getElementById("quoteform");
const status = document.getElementById("form-status");
const menu = document.querySelector(".menu");
const nav = document.getElementById("nav");
let quoteTrigger;
document.querySelectorAll(".quote").forEach((button) => {
  button.addEventListener("click", () => {
    quoteTrigger = button;
    status.textContent = "";
    document.getElementById("service-select").value =
      button.dataset.service || "";
    dialog.showModal();
    form.elements.namedItem("name").focus();
  });
});
document
  .querySelector(".close")
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => quoteTrigger?.focus());
dialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const controls = [
    ...dialog.querySelectorAll("button, input, select, textarea, a[href]"),
  ].filter((element) => !element.disabled);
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
  const values = new FormData(form);
  status.textContent = `Preview ready for ${values.get("name")}: ${values.get("service")} in ZIP ${values.get("zip")}. No data was sent.`;
});
