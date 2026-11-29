import { submitFormspree } from "../formspree.js";

const form = document.querySelector("#voucher-form");
const nameField = form.elements.namedItem("jmeno");
const countField = form.elements.namedItem("pocet_treninku");
const customGroup = document.querySelector("#voucher-custom");
const customCount = document.querySelector("#voucher-custom-count");
const submit = form.querySelector('button[type="submit"]');
const submitLabel = submit.querySelector(".submit-label");
const status = form.querySelector(".form-status");
const fields = [...form.querySelectorAll("input:not([hidden]), select, textarea")];
const messages = {
  pending: "",
  success: "Děkuji za váš zájem o dárkový poukaz! Brzy vás budu kontaktovat s dalšími informacemi a platebními údaji.",
  error: "Poptávku se nepodařilo odeslat. Zkuste to prosím znovu nebo mi napište na vojta.burian@gmail.com.",
  unconfirmed: "Nepodařilo se ověřit, zda poptávka dorazila. Pokud se vám neozvu, napište mi na vojta.burian@gmail.com."
};

function updateCustomCount() {
  const isCustom = countField.value === "vlastni";
  customGroup.hidden = !isCustom;
  customCount.disabled = !isCustom;
  customCount.required = isCustom;
}

function showStatus(kind) {
  status.dataset.kind = kind;
  status.textContent = messages[kind];
}

countField.addEventListener("change", updateCustomCount);
nameField.addEventListener("input", () => nameField.setCustomValidity(""));

const requestedCount = new URLSearchParams(location.search).get("pocet");
if (["1", "3", "5", "vlastni"].includes(requestedCount)) countField.value = requestedCount;
updateCustomCount();
form.hidden = false;

for (const link of document.querySelectorAll("[data-count]")) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (submit.disabled) return;
    countField.value = link.dataset.count;
    updateCustomCount();
    if (location.hash !== "#objednavka") history.pushState(null, "", "#objednavka");
    form.scrollIntoView({ block: "start" });
    form.querySelector("h3").focus({ preventScroll: true });
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled) return;

  const name = nameField.value.trim();
  nameField.setCustomValidity(name ? "" : "Vyplňte prosím své jméno a příjmení.");
  if (!form.reportValidity()) return;

  const data = new FormData(form);
  if (data.get("_gotcha")) {
    showStatus("error");
    return;
  }
  data.set("jmeno", name);
  data.set("pocet_treninku", countField.value === "vlastni" ? String(customCount.valueAsNumber) : countField.value);

  // Both forms use the same Formspree endpoint and its message field.
  data.set("zprava", data.get("zprava").trim() || "Bez poznámky");

  fields.forEach((field) => { field.disabled = true; });
  submit.disabled = true;
  submitLabel.textContent = "Odesílám…";
  form.setAttribute("aria-busy", "true");
  showStatus("pending");

  try {
    const result = await submitFormspree(form, data);
    if (result === "success") form.reset();
    showStatus(result);
  } finally {
    fields.forEach((field) => { field.disabled = false; });
    updateCustomCount();
    submit.disabled = false;
    form.removeAttribute("aria-busy");
    submitLabel.textContent = "Poptat dárkový poukaz";
  }
});
