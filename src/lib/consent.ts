/**
 * Cookie consent: what the visitor chose, and how Google Tag Manager hears about it.
 *
 * Tracking runs through GTM (GA4, Google Ads, the Facebook pixel, Microsoft Clarity).
 * We use Google Consent Mode v2: a tiny script in <head>, before the GTM snippet, sets
 * the default state, and the cookie pop-up sends an update when the visitor chooses.
 *
 * Google tags (GA4, Ads, conversion linker) obey Consent Mode by themselves. Tags that
 * are not Google's (the Facebook pixel Custom HTML tags, the Clarity template) only obey
 * it once GTM is told to: in each tag, Advanced settings > Consent settings > "Require
 * additional consent" (ad_storage for Facebook, analytics_storage for Clarity), or a
 * trigger on the `arc_consent_update` event with `arc_consent_marketing` equals true.
 */

/** "opt-in": nothing optional runs until the visitor accepts. "opt-out": runs until they decline. */
export type ConsentMode = "opt-in" | "opt-out";
export const CONSENT_MODE = "opt-in" as ConsentMode;

/** Bump the version to ask every visitor again (e.g. after the privacy policy changes). */
export const CONSENT_STORAGE_KEY = "arc-consent-v1";
const CONSENT_VERSION = 1;

/** Fired on `window` to open the preferences from anywhere (the footer link). */
export const OPEN_COOKIE_SETTINGS_EVENT = "arc:open-cookie-settings";

/** DOM id of the head script, so the GoDaddy build can put GTM right after it. */
export const CONSENT_DEFAULT_SCRIPT_ID = "arc-consent-default";

export type ConsentChoice = { analytics: boolean; marketing: boolean };

type StoredConsent = ConsentChoice & { v: number; at: string };

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

/** Consent Mode fields for a choice. Essential storage is always allowed. */
function consentModeState({ analytics, marketing }: ConsentChoice) {
  const ads = marketing ? "granted" : "denied";
  return {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
  };
}

/**
 * Runs in <head> before GTM, on every page. One line, no comments: the GoDaddy build
 * copies the HTML as is, and stray text nodes in <head> break React hydration.
 * A returning visitor's saved choice becomes the default, so their tags are not held back.
 * In opt-out mode, a browser's Global Privacy Control signal still turns marketing off.
 */
export const CONSENT_DEFAULT_SCRIPT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}(function(){var o=${
  CONSENT_MODE === "opt-out" ? "true" : "false"
},a=o,m=o;try{var c=JSON.parse(localStorage.getItem("${CONSENT_STORAGE_KEY}")||"null");if(c&&c.v===${CONSENT_VERSION}){a=c.analytics===true;m=c.marketing===true;}else if(o&&navigator.globalPrivacyControl===true){m=false;}}catch(e){}var A=a?"granted":"denied",M=m?"granted":"denied";gtag("consent","default",{analytics_storage:A,ad_storage:M,ad_user_data:M,ad_personalization:M,functionality_storage:"granted",security_storage:"granted"});gtag("set","ads_data_redaction",true);dataLayer.push({arc_consent_analytics:a,arc_consent_marketing:m});})();`;

/** The visitor's saved choice, or null if they have not chosen yet (or chose under an older version). */
export function readConsent(): ConsentChoice | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredConsent> | null;
    if (!parsed || parsed.v !== CONSENT_VERSION) return null;
    return { analytics: parsed.analytics === true, marketing: parsed.marketing === true };
  } catch {
    return null;
  }
}

/** What the switches show before the visitor has chosen. */
export function defaultConsent(): ConsentChoice {
  if (CONSENT_MODE === "opt-in") return { analytics: false, marketing: false };
  const gpc =
    typeof navigator !== "undefined" &&
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  return { analytics: true, marketing: !gpc };
}

/** Save the choice and tell GTM. Saving can fail (private mode); GTM still hears about it. */
export function saveConsent(choice: ConsentChoice) {
  const stored: StoredConsent = { ...choice, v: CONSENT_VERSION, at: new Date().toISOString() };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    /* storage blocked: the choice lasts for this page view only */
  }

  window.dataLayer = window.dataLayer || [];
  const gtag: GtagFn =
    window.gtag ??
    function gtagShim() {
      // Consent Mode reads the `arguments` object, not an array.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  gtag("consent", "update", consentModeState(choice));
  window.dataLayer.push({
    event: "arc_consent_update",
    arc_consent_analytics: choice.analytics,
    arc_consent_marketing: choice.marketing,
  });
}

/** Open the cookie preferences (used by the footer link). */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}
