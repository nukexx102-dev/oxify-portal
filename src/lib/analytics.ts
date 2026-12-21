// Google Analytics 4 events (browser only). Does nothing when GA isn't
// loaded — local dev, or a visitor's ad blocker.

type Gtag = (...args: unknown[]) => void;

/**
 * "order_opened": a customer got into their order dashboard. GA's user_id
 * is a SHA-256 of the order's ClickUp task ID, so the same customer counts
 * once across phone and laptop. The ID is random and is not derived from
 * the order number, so no order number, name or email is sent to Google.
 */
export async function trackOrderOpened(taskId: string, method: "login" | "remembered"): Promise<void> {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag !== "function" || !taskId) return;
  try {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`oxify-portal:${taskId}`));
    const userId = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
    gtag("set", { user_id: userId });
    gtag("event", "order_opened", { method });
  } catch {
    // analytics must never break the portal
  }
}
