export const META_PIXEL_ID = "1160211983285499";
const PENDING_LEAD_KEY = "easy-hotel-meta-pending-lead";

// Runs before hydration on every document. The guard also protects against
// duplicate execution, while Meta's queue accepts events before its SDK loads.
export const META_PIXEL_BASE_CODE = `
  if (!window.__easyHotelMetaPixelInitialized) {
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window,document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    window.__easyHotelMetaPixelInitialized = true;
    fbq('init', '${META_PIXEL_ID}');
    fbq('trackSingle', '${META_PIXEL_ID}', 'PageView');
  }
`;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    __easyHotelMetaPixelInitialized?: boolean;
    __easyHotelMetaLeadTracked?: boolean;
  }
}

// No form values or other personal data are sent to Meta.
function trackConsultationLead() {
  if (typeof window === "undefined" || !window.fbq || window.__easyHotelMetaLeadTracked) return;
  window.__easyHotelMetaLeadTracked = true;
  try {
    window.fbq("trackSingle", META_PIXEL_ID, "Lead");
  } catch {
    // Analytics must never interrupt Flodesk's successful signup or redirect.
  }
}

// Carry confirmation across the existing full-page redirect, so a slow Meta
// SDK does not lose the queued Lead when the form document is unloaded.
export function recordConsultationSuccess() {
  try {
    sessionStorage.setItem(PENDING_LEAD_KEY, String(Date.now()));
  } catch {
    // Keep tracking at the confirmed-success point if storage is unavailable.
    trackConsultationLead();
  }
}

export function trackPendingConsultationLead() {
  try {
    const timestamp = Number(sessionStorage.getItem(PENDING_LEAD_KEY));
    const age = Date.now() - timestamp;
    if (!(timestamp > 0 && age >= 0 && age < 15 * 60 * 1000)) {
      sessionStorage.removeItem(PENDING_LEAD_KEY);
      return;
    }
    if (!window.fbq) return;
    // Consume before tracking: Strict Mode, remounts and refreshes cannot replay.
    sessionStorage.removeItem(PENDING_LEAD_KEY);
    trackConsultationLead();
  } catch {
    // Analytics and optional storage must never affect the confirmation page.
  }
}
