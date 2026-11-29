import { submitFormspree } from "../formspree.js";

const categories = {
  junior: {
    rate: 950n,
    court: "V ceně pouze při tréninku v Park Holiday v Benicích. Jinde se kurt hradí zvlášť."
  },
  clen: {
    rate: 920n,
    court: "V Park Holiday podle podmínek členství. Jinde se kurt hradí zvlášť."
  },
  neclen: {
    rate: 920n,
    court: "Kurt není zahrnutý v základní ceně."
  }
};
const numberFormat = new Intl.NumberFormat("cs-CZ");
const money = (amount) => `${numberFormat.format(amount)} Kč`;

const form = document.querySelector("#voucher-form");
const { jmeno: nameField, kategorie_obdarovaneho: categoryField, pocet_treninku: countField,
  preferovana_lokalita: locationField, vcetne_pronajmu_kurtu: rentalField } = form.elements;
const categoryPicker = document.querySelector(".voucher-categories");
const categoryRadios = [...categoryPicker.querySelectorAll("input")];
const priceCards = [...document.querySelectorAll("[data-price]")];
const optionLinks = [...document.querySelectorAll("[data-count]")];
const courtTerms = [...document.querySelectorAll("[data-court]")];
const rentalNote = document.querySelector("#voucher-rental-note");
const customGroup = document.querySelector("#voucher-custom");
const customCount = document.querySelector("#voucher-custom-count");
const submit = form.querySelector('button[type="submit"]');
const submitLabel = submit.querySelector(".submit-label");
const status = form.querySelector(".form-status");
const fields = [...form.querySelectorAll("input:not([hidden]), select, textarea")];
const summary = {
  category: document.querySelector("#summary-category"),
  count: document.querySelector("#summary-count"),
  duration: document.querySelector("#summary-duration"),
  locationRow: document.querySelector("#summary-location-row"),
  location: document.querySelector("#summary-location"),
  rental: document.querySelector("#summary-rental"),
  priceLabel: document.querySelector("#summary-price-label"),
  price: document.querySelector("#summary-price")
};
const messages = {
  pending: "",
  success: "Děkuji za váš zájem o dárkový poukaz! Brzy vás budu kontaktovat s potvrzením poptávky a platebními údaji.",
  error: "Poptávku se nepodařilo odeslat. Zkuste to prosím znovu nebo mi napište na vojta.burian@gmail.com.",
  unconfirmed: "Nepodařilo se ověřit, zda poptávka dorazila. Pokud se vám neozvu, napište mi na vojta.burian@gmail.com."
};

function trainingCount() {
  const count = countField.value === "vlastni" ? customCount.valueAsNumber : Number(countField.value);
  return Number.isSafeInteger(count) && count > 0 ? BigInt(count) : null;
}

function updateCustomCount() {
  const isCustom = countField.value === "vlastni";
  customGroup.hidden = !isCustom;
  customCount.disabled = !isCustom;
  customCount.required = isCustom;
}

function updateSummary() {
  const category = categories[categoryField.value];
  const count = trainingCount();
  const preferredLocation = locationField.value.trim();

  rentalNote.hidden = !rentalField.checked;
  summary.category.textContent = categoryField.selectedOptions[0].textContent;
  summary.count.textContent = count ? numberFormat.format(count) : "—";
  summary.duration.textContent = count ? `${numberFormat.format(count * 60n)} min` : "—";
  summary.locationRow.hidden = !preferredLocation;
  summary.location.textContent = preferredLocation;
  summary.rental.textContent = rentalField.checked
    ? "Poukaz včetně kurtu na vyžádání. Konečnou cenu potvrdím individuálně."
    : category.court;

  const label = rentalField.checked ? "Cena trenérských služeb" : "Základní cena poukazu";
  const price = count ? money(count * category.rate) : "Vyberte počet tréninků";
  if (summary.priceLabel.textContent !== label) summary.priceLabel.textContent = label;
  if (summary.price.textContent !== price) summary.price.textContent = price;
}

function updateCategory() {
  const category = categoryField.value;
  const { rate } = categories[category];
  categoryRadios.forEach((radio) => { radio.checked = radio.value === category; });
  priceCards.forEach((price) => {
    const count = price.dataset.price;
    price.textContent = count === "vlastni" ? `${money(rate)}/h` : money(BigInt(count) * rate);
  });
  courtTerms.forEach((terms) => { terms.hidden = terms.dataset.court !== category; });
  optionLinks.forEach((link) => {
    link.href = `?pocet=${link.dataset.count}&kategorie=${category}#objednavka`;
  });
  updateSummary();
}

function showStatus(kind) {
  status.dataset.kind = kind;
  status.textContent = messages[kind];
}

categoryPicker.addEventListener("change", ({ target }) => {
  categoryField.value = target.value;
  updateCategory();
});
categoryField.addEventListener("change", updateCategory);
countField.addEventListener("change", () => {
  updateCustomCount();
  updateSummary();
});
customCount.addEventListener("input", updateSummary);
locationField.addEventListener("input", updateSummary);
rentalField.addEventListener("change", updateSummary);
nameField.addEventListener("input", () => nameField.setCustomValidity(""));

const params = new URLSearchParams(location.search);
const requestedCount = params.get("pocet");
const requestedCategory = params.get("kategorie");
if (Object.hasOwn(categories, requestedCategory)) categoryField.value = requestedCategory;
if (["1", "3", "5", "vlastni"].includes(requestedCount)) countField.value = requestedCount;
updateCustomCount();
updateCategory();
form.hidden = false;

for (const link of optionLinks) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (submit.disabled) return;
    countField.value = link.dataset.count;
    updateCustomCount();
    updateSummary();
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

  const count = trainingCount();
  data.set("jmeno", name);
  data.set("kategorie_obdarovaneho", categoryField.selectedOptions[0].textContent);
  data.set("pocet_treninku", String(count));
  data.set("zakladni_cena", money(count * categories[categoryField.value].rate));
  data.set("preferovana_lokalita", locationField.value.trim());
  data.set("vcetne_pronajmu_kurtu", rentalField.checked ? "Ano" : "Ne");

  // Both forms use the same Formspree endpoint and its message field.
  data.set("zprava", data.get("zprava").trim() || "Bez poznámky");

  fields.forEach((field) => { field.disabled = true; });
  categoryPicker.disabled = true;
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
    categoryPicker.disabled = false;
    updateCustomCount();
    updateCategory();
    submit.disabled = false;
    form.removeAttribute("aria-busy");
    submitLabel.textContent = "Poptat dárkový poukaz";
  }
});
