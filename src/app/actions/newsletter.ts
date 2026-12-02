"use server";

/**
 * Newsletter and "Notify me" sign-ups, saved to HQ's storefront_subscribers list through its
 * subscribe_email function (the same list Malinki falls back to). A "Notify me" sign-up records the
 * product page it came from in page_path, so the team can see which product the person wants.
 *
 * Only "ok" when HQ said so; anything else is reported as not saved. Runs on the server so it
 * cannot be scripted from the page's console with a different brand.
 */

export type SignupSource = "footer" | "notify-me";
export type SignupResult = { ok: true } | { ok: false; error: string };

/* HQ's public (publishable) browser key: subscribe_email can add to the list and never read it back. */
const HQ_URL = process.env.NEXT_PUBLIC_HQ_SUPABASE_URL || "https://kvflomitiawocnifqfsm.supabase.co";
const HQ_KEY = process.env.NEXT_PUBLIC_HQ_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_5EcDXBWgFbEjn0RVicxr5w_8BdcmFKV";
const BRAND = "poseidon";

const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

export async function subscribeAction(
  rawEmail: string,
  rawSource: string,
  consentText: string,
  productHandle?: string | null,
): Promise<SignupResult> {
  const email = String(rawEmail || "").trim();
  const source: SignupSource = rawSource === "notify-me" ? "notify-me" : "footer";
  if (!looksLikeEmail(email) || email.length > 200) {
    return { ok: false, error: "That email doesn't look right — mind checking it?" };
  }
  const handle = productHandle && /^[a-z0-9-]{1,200}$/.test(productHandle) ? productHandle : null;

  try {
    const res = await fetch(`${HQ_URL}/rest/v1/rpc/subscribe_email`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: HQ_KEY, authorization: `Bearer ${HQ_KEY}` },
      body: JSON.stringify({
        p_brand: BRAND,
        p_email: email,
        p_source: source,
        p_page: handle ? `/products/${handle}` : null,
        p_consent: consentText.slice(0, 400),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok && (await res.json().catch(() => null)) === true) return { ok: true };
    console.warn(`[newsletter] subscribe_email answered ${res.status}`);
  } catch {
    /* falls through */
  }
  return { ok: false, error: "We couldn't save that just now. Please try again in a moment." };
}
