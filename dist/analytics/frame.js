const measurementId = "G-JJF0F4W7H2";
const disableKey = `ga-disable-${measurementId}`;
const consentDefaults = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied"
};
const pages = {
  home: ["/", "Tenisové tréninky s Vojtou Burianem"],
  vouchers: ["/darkove-poukazy/", "Dárkové poukazy na tenisové tréninky"],
  privacy: ["/soukromi/", "Soukromí a cookies"]
};
const events = new Set([
  "page_view", "training_inquiry", "voucher_inquiry", "phone_click", "email_click",
  "training_cta_click", "voucher_cta_click"
]);
let configuration;
let tag;

window.dataLayer = [];
window[disableKey] = true;
function gtag() {
  window.dataLayer.push(arguments);
}
window.gtag = gtag;

window.startAnalytics = (pageKey) => {
  if (tag || window === window.parent || !Object.hasOwn(pages, pageKey)) return false;

  const [path, title] = pages[pageKey];
  configuration = { page_location: new URL(path, "https://tenisburian.cz").href, page_title: title, page_referrer: "" };

  window[disableKey] = false;
  gtag("consent", "default", consentDefaults);
  gtag("consent", "update", { ...consentDefaults, analytics_storage: "granted" });
  gtag("set", { ...configuration, send_page_view: false });
  gtag("js", new Date());
  gtag("config", measurementId, {
    ...configuration,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: "none",
    cookie_expires: 180 * 24 * 60 * 60,
    cookie_update: false,
    cookie_flags: "SameSite=Lax;Secure"
  });

  // This document contains no links, forms, or visitor-supplied URLs.
  tag = document.createElement("script");
  tag.async = true;
  tag.referrerPolicy = "no-referrer";
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(tag);
  return true;
};

window.measureAnalyticsEvent = (name) => {
  if (!configuration || window[disableKey] || !events.has(name)) return;
  gtag("event", name, { ...configuration, send_to: measurementId });
};

window.stopAnalytics = () => {
  // Stop collection before discarding the frame, including on consent withdrawal.
  window[disableKey] = true;
  tag?.remove();
};
