"use client";

import { useState } from "react";
import { subscribeAction, type SignupSource } from "@/app/actions/newsletter";

/**
 * Poseidon's copy of Malinki's newsletter form: one email box, one button, "You're on the list" only
 * when the save worked. Used in the footer and, with source "notify-me" and a product, under the
 * Notify me button on an unpriced product.
 */
const CONSENT = "Occasional emails from Poseidon's Eden about new arrivals. Unsubscribe any time.";

type Status = "idle" | "sending" | "done" | "error";

export function NewsletterForm({
  id = "nl",
  source = "footer",
  productHandle = null,
  productTitle = null,
  tone = "dark",
  autoFocus = false,
}: {
  id?: string;
  source?: SignupSource;
  productHandle?: string | null;
  productTitle?: string | null;
  tone?: "dark" | "light";
  autoFocus?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const consent = productTitle
    ? `We'll email you when ${productTitle} has a price, plus occasional news from Poseidon's Eden. Unsubscribe any time.`
    : CONSENT;
  const dark = tone === "dark";

  if (status === "done") {
    return (
      <p className={`mt-4 text-[15px] ${dark ? "text-foam" : "text-ink"}`} role="status">
        <b>You&rsquo;re on the list.</b>{" "}
        {productTitle ? <>We&rsquo;ll email you as soon as {productTitle} can be ordered.</> : <>We&rsquo;ll write when something new lands.</>}
      </p>
    );
  }

  return (
    <form
      className="mt-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const value = email.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
          setError("That email doesn't look right — mind checking it?");
          setStatus("error");
          return;
        }
        setStatus("sending");
        setError("");
        try {
          const res = await subscribeAction(value, source, consent, productHandle);
          if (res.ok) setStatus("done");
          else {
            setError(res.error);
            setStatus("error");
          }
        } catch {
          setError("We couldn't save that just now. Please try again in a moment.");
          setStatus("error");
        }
      }}
    >
      <label htmlFor={`${id}-email`} className="sr-only">
        Email address
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          autoFocus={autoFocus}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === "error") setStatus("idle");
          }}
          aria-invalid={status === "error"}
          aria-describedby={`${id}-msg`}
          className={`h-12 min-w-[200px] flex-1 rounded-full border px-5 text-[15px] outline-none transition ${
            dark ? "border-deep-3 bg-deep-2 text-white placeholder:text-foam-2 focus:border-foam" : "border-line bg-tile text-ink focus:border-ink"
          }`}
        />
        <button
          type="submit"
          disabled={status === "sending"}
          aria-busy={status === "sending"}
          className="h-12 rounded-full bg-coral px-7 text-[15px] font-semibold text-white transition hover:bg-coral-hover active:scale-[0.98] disabled:opacity-70"
        >
          {status === "sending" ? "Saving…" : productTitle ? "Enter" : "Join the list"}
        </button>
      </div>
      <p id={`${id}-msg`} role="status" className={`mt-2 text-[13px] ${status === "error" ? "text-coral" : dark ? "text-foam-2" : "text-ink-3"}`}>
        {status === "error" ? error : consent}
      </p>
    </form>
  );
}
