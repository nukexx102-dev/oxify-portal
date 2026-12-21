// Google Analytics 4 events (browser only). Every function does nothing
// when GA isn't loaded — local dev, or a visitor's ad blocker — and never
// throws. No names, emails or order numbers are ever sent: only the event
// name, a generic `label` (e.g. "user_manual", "call") and, for documents,
// the chamber model. In GA, `label` and `chamber_model` are registered as
// event-scoped custom dimensions so reports can break events down by them.

type Gtag = (...args: unknown[]) => void;
type Params = Record<string, string>;

function gtagFn(): Gtag | null {
  if (typeof window === "undefined") return null;
  const g = (window as unknown as { gtag?: Gtag }).gtag;
  return typeof g === "function" ? g : null;
}

export function track(event: string, params: Params = {}): void {
  try {
    gtagFn()?.("event", event, params);
  } catch {
    // analytics must never break the portal
  }
}

/**
 * "order_opened": a customer got into their order dashboard. GA's user_id
 * is a SHA-256 of the order's ClickUp task ID, so the same customer counts
 * once across phone and laptop. The ID is random and is not derived from
 * the order number, so no order number, name or email is sent to Google.
 */
export async function trackOrderOpened(taskId: string, method: "login" | "remembered"): Promise<void> {
  const gtag = gtagFn();
  if (!gtag || !taskId) return;
  try {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`oxify-portal:${taskId}`));
    const userId = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
    gtag("set", { user_id: userId });
    gtag("event", "order_opened", { label: method });
  } catch {
    // analytics must never break the portal
  }
}

/**
 * Click tracking by markup: any element with data-track="event_name" sends
 * that event when clicked, with its data-track-* attributes as params
 * (data-track-label="call" → { label: "call" }). On a toggle button
 * (aria-expanded), only opening counts — the attribute still holds the
 * pre-click state when this runs. Returns the cleanup function.
 */
export function installClickTracking(): () => void {
  function onClick(e: MouseEvent) {
    const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
    if (!el) return;
    if (el.getAttribute("aria-expanded") === "true") return;
    const params: Params = {};
    for (const [key, value] of Object.entries(el.dataset)) {
      if (key.startsWith("track") && key !== "track" && value) {
        // trackChamberModel → chamber_model
        const name = key.slice(5).replace(/^./, (c) => c.toLowerCase()).replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
        params[name] = value;
      }
    }
    track(el.dataset.track!, params);
  }
  document.addEventListener("click", onClick, { capture: true });
  return () => document.removeEventListener("click", onClick, { capture: true });
}
