const preferenceKey = "tenisburian.cookie-choice.v1";
const preferenceLifetime = 180 * 24 * 60 * 60 * 1000;
const pageKey = document.body.dataset.analyticsPage;
const privacyUrl = new URL("../soukromi/", import.meta.url).href;
const framesrc = new URL("frame.html?v=2", import.meta.url);
const inquiryEvents = new Set(["training_inquiry", "voucher_inquiry"]);
const ctaEvents = new Set(["training_cta_click", "voucher_cta_click"]);

const banner = document.createElement("aside");
banner.className = "cookie-banner";
banner.hidden = true;
banner.setAttribute("aria-label", "Volba analytických cookies");
banner.innerHTML = `
  <div>
    <p class="cookie-heading">Analytické cookies</p>
    <p>S vaším souhlasem měřím návštěvnost a používání webu pomocí Google Analytics.
      <a href="${privacyUrl}">Soukromí a cookies</a></p>
  </div>
  <div class="cookie-actions">
    <button class="button" type="button" data-choice="denied">Odmítnout vše</button>
    <button class="button" type="button" data-choice="granted">Přijmout vše</button>
    <button class="cookie-settings-link" type="button" data-cookie-settings>Nastavení cookies</button>
  </div>`;

const preferences = document.createElement("dialog");
preferences.className = "cookie-preferences";
preferences.setAttribute("aria-labelledby", "cookie-preferences-title");
preferences.innerHTML = `
  <h2 id="cookie-preferences-title">Nastavení cookies</h2>
  <p>Nezbytné úložiště si pamatuje vaši volbu. Analytické cookies jsou volitelné.</p>
  <div class="cookie-analytics-setting">
    <label for="allow-cookie-analytics">Povolit analytické cookies</label>
    <input id="allow-cookie-analytics" type="checkbox" aria-describedby="cookie-analytics-purpose">
  </div>
  <p id="cookie-analytics-purpose">Google Analytics měří zobrazení stránek, kliknutí na kontakty a úspěšné odeslání poptávky. Reklamní cookies web nepoužívá.</p>
  <div class="cookie-actions">
    <button class="button" type="button" data-cookie-close>Zavřít</button>
    <button class="button" type="button" data-cookie-save>Uložit nastavení</button>
  </div>`;
document.body.append(banner, preferences);
const analyticsCheckbox = preferences.querySelector("input");
document.querySelectorAll(".footer-cookie-settings").forEach((button) => { button.hidden = false; });

let frame;
let ready = false;
let pageViewSent = false;
let storedInMemory = false;
let preference = readPreference();
let pendingEvents = [];

function readPreference() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey));
    if (saved && ["granted", "denied"].includes(saved.choice) && Number.isFinite(saved.expires)) return saved;
  } catch {
    // When storage is unavailable, an explicit choice lasts for the current page.
  }
  return null;
}

function allowed() {
  return preference?.choice === "granted" && preference.expires > Date.now();
}

function clearAnalyticsCookies() {
  for (const name of ["_ga", "_ga_JJF0F4W7H2"]) {
    const expired = `${name}=; Max-Age=0; Path=/; SameSite=Lax; Secure`;
    document.cookie = expired;
    if (location.hostname === "tenisburian.cz" || location.hostname === "www.tenisburian.cz") {
      document.cookie = `${expired}; Domain=tenisburian.cz`;
    }
  }
}

function stopAnalytics(clearCookies = false) {
  if (frame) {
    frame.contentWindow?.stopAnalytics?.();
    frame.remove();
    frame = null;
    clearCookies = true;
  }
  if (clearCookies) clearAnalyticsCookies();
  ready = false;
  pendingEvents = [];
}

function startAnalytics() {
  if (frame) return;
  const entry = document.createElement("iframe");
  entry.className = "analytics-frame";
  entry.setAttribute("aria-hidden", "true");
  entry.tabIndex = -1;
  entry.title = "Měření návštěvnosti";
  entry.referrerPolicy = "no-referrer";
  entry.src = framesrc.href;
  entry.addEventListener("load", () => {
    if (frame !== entry || !allowed() || !entry.contentWindow.startAnalytics?.(pageKey)) return;

    ready = true;
    if (!pageViewSent) {
      entry.contentWindow.measureAnalyticsEvent("page_view");
      pageViewSent = true;
    }
    pendingEvents.forEach((event) => entry.contentWindow.measureAnalyticsEvent(event));
    pendingEvents = [];
  }, { once: true });
  frame = entry;
  document.body.append(entry);
}

function sync() {
  if (preference && preference.expires <= Date.now()) {
    if (preference.choice === "granted") {
      stopAnalytics(true);
    }
    preference = null;
  }
  banner.hidden = !!preference || preferences.open;
  if (allowed()) startAnalytics();
  else stopAnalytics();
}

function saveChoice(choice) {
  preference = { choice, expires: Date.now() + preferenceLifetime };
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(preference));
    storedInMemory = false;
  } catch {
    storedInMemory = true;
  }
  if (choice === "denied") {
    stopAnalytics(true);
  }
  preferences.close();
  sync();
}

function track(event) {
  if (!allowed()) return;
  if (ready) frame.contentWindow.measureAnalyticsEvent(event);
  else pendingEvents.push(event);
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button?.hasAttribute("data-cookie-settings")) {
    analyticsCheckbox.checked = allowed();
    preferences.showModal();
    banner.hidden = true;
    return;
  }
  if (button?.hasAttribute("data-choice")) saveChoice(button.dataset.choice);
  if (button?.hasAttribute("data-cookie-save")) saveChoice(analyticsCheckbox.checked ? "granted" : "denied");
  if (button?.hasAttribute("data-cookie-close")) preferences.close();

  const link = event.target.closest("a[href]");
  if (!link) return;
  const clickEvent = link.dataset.analyticsClick;
  if (ctaEvents.has(clickEvent)) track(clickEvent);
  else if (link.protocol === "tel:") track("phone_click");
  else if (link.protocol === "mailto:") track("email_click");
});

document.addEventListener("inquiry:success", (event) => {
  if (!(event.target instanceof HTMLFormElement)) return;
  const inquiry = event.target.dataset.analyticsInquiry;
  if (inquiryEvents.has(inquiry)) track(inquiry);
});

preferences.addEventListener("close", sync);
window.addEventListener("storage", (event) => {
  if (event.key !== preferenceKey && event.key !== null) return;
  const hadConsent = allowed();
  preference = readPreference();
  storedInMemory = false;
  if (hadConsent && !allowed()) {
    stopAnalytics(true);
  }
  if (preferences.open) analyticsCheckbox.checked = allowed();
  sync();
});
window.addEventListener("pageshow", () => {
  if (!storedInMemory) preference = readPreference();
  sync();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync();
});

sync();
