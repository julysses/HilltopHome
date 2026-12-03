type MetaCommand = (...args: unknown[]) => void;
type MetaQueue = MetaCommand & {
  callMethod?: MetaCommand;
  queue: unknown[][];
  push: MetaCommand;
  loaded: boolean;
  version: string;
};

export function isPaidMetaOffer(source?: string, medium?: string) {
  return source === "meta" && medium === "paid_social";
}

// Called on the confirmed screen only. The Pixel never runs next to seller inputs.
export async function trackLeadEvent(pixelId: string, receipt: string) {
  const browser = window as Window & { fbq?: MetaQueue; _fbq?: MetaQueue };
  const privacy = browser.navigator as Navigator & { globalPrivacyControl?: boolean };
  if (!/^\d{10,25}$/.test(pixelId) || privacy.globalPrivacyControl || browser.fbq) return;

  const location = new URL(browser.location.href);
  const clickId = location.searchParams.get("fbclid");
  if (location.pathname.replace(/\/$/, "") !== "/get-an-offer" || !clickId || !/^[A-Za-z0-9_-]{12,500}$/.test(clickId)) return;

  const digest = await browser.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`hilltop-offer-lead:${receipt}`));
  const eventId = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const sentKey = `hilltop:meta-offer:${eventId}`;
  if (browser.sessionStorage.getItem(sentKey) || browser.fbq) return;

  // Keep Meta's click identifier for matching. Exclude other URL parameters and form data.
  location.search = "";
  location.hash = "";
  location.searchParams.set("fbclid", clickId);
  browser.history.replaceState(browser.history.state, "", location);
  browser.sessionStorage.setItem(sentKey, "1");

  const fbq = ((...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  }) as MetaQueue;
  Object.assign(fbq, { queue: [], push: fbq, loaded: true, version: "2.0" });
  browser.fbq = browser._fbq = fbq;
  fbq("set", "autoConfig", false, pixelId);
  fbq("init", pixelId);
  fbq("trackSingle", pixelId, "Lead", {}, { eventID: eventId });

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  script.referrerPolicy = "no-referrer";
  document.head.appendChild(script);
}
