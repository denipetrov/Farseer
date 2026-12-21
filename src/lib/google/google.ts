/**
 * Google Analytics 4 and AdSense, loaded once at start-up from runtime config
 * (`gaMeasurementId`, `adsenseClientId`). Locally both are empty, so nothing loads.
 *
 * Consent (Google Consent Mode v2): before any Google script runs, storage defaults to
 * denied in the EEA, the UK and Switzerland, and to granted elsewhere. The AdSense script
 * brings Google's own consent banner (AdSense → Privacy & messaging), which updates those
 * signals when the visitor chooses. Until then GA4 sends only cookieless pings and AdSense
 * serves non-personalised ads.
 *
 * Page views: GA4's enhanced measurement counts the router's history changes itself
 * ("page changes based on browser history events" in the web stream), so nothing here
 * sends `page_view`.
 */
import { config } from '@/config';

type Gtag = (...args: unknown[]) => void;

/** Google's consent banner API (Funding Choices), present once the AdSense script ran */
interface GoogleFc {
  callbackQueue: Array<(() => void) | Record<string, () => void>>;
  showRevocationMessage?: () => void;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    adsbygoogle?: unknown[];
    googlefc?: GoogleFc;
  }
}

/** Where consent is asked before storage: the EEA (EU + Iceland, Liechtenstein, Norway), UK, Switzerland */
const CONSENT_REGIONS = [
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'IS',
  'LI',
  'NO',
  'GB',
  'CH',
];

let started = false;

function loadScript(src: string, crossOrigin?: boolean): void {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  if (crossOrigin) script.crossOrigin = 'anonymous';
  document.head.appendChild(script);
}

/** The standard gtag stub: queues calls in `dataLayer` until gtag.js arrives. */
function installGtag(): Gtag {
  window.dataLayer = window.dataLayer ?? [];
  if (!window.gtag) {
    // gtag.js reads the `arguments` object itself, not an array: keep it as Google ships it
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
  return window.gtag;
}

/** Load GA4 and AdSense (each only if configured). Call once, before the first render. */
export function startGoogle(): void {
  if (started || typeof window === 'undefined') return;
  const { gaMeasurementId, adsenseClientId } = config;
  if (!gaMeasurementId && !adsenseClientId) return;
  started = true;

  const gtag = installGtag();
  // Elsewhere granted; in the consent regions denied until the banner answers
  gtag('consent', 'default', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'granted',
  });
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    region: CONSENT_REGIONS,
    wait_for_update: 500,
  });
  // No ad click ids in cookies while ad storage is denied
  gtag('set', 'ads_data_redaction', true);

  if (gaMeasurementId) {
    gtag('js', new Date());
    gtag('config', gaMeasurementId);
    loadScript(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`,
    );
  }

  if (adsenseClientId) {
    window.adsbygoogle = window.adsbygoogle ?? [];
    loadScript(
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClientId)}`,
      true,
    );
  }
}

/** Whether the consent banner can be reopened (AdSense is configured). */
export const consentSettingsAvailable = (): boolean => Boolean(config.adsenseClientId);

/** Reopen Google's consent banner, so a visitor can change or withdraw their choice. */
export function openConsentSettings(): void {
  window.googlefc = window.googlefc ?? { callbackQueue: [] };
  window.googlefc.callbackQueue.push(() => window.googlefc?.showRevocationMessage?.());
}

/** Ask AdSense to fill one `<ins class="adsbygoogle">` (the last one not yet filled). */
export function requestAd(): void {
  (window.adsbygoogle = window.adsbygoogle ?? []).push({});
}
