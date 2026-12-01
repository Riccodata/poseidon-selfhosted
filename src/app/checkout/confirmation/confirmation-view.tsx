"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PlacedOrder } from "@/lib/store-client";
import { money } from "@/lib/shop";
import { SITE } from "@/lib/site";

const LAST_ORDER_KEY = "poseidon-last-order";

/**
 * Shows the order that was just placed, from what checkout left in this tab. The order is not looked
 * up again from the shop: that lookup would hand a delivery address to anyone holding an order id.
 */
export function ConfirmationView() {
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [read, setRead] = useState(false);
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(LAST_ORDER_KEY);
      if (raw) setOrder(JSON.parse(raw) as PlacedOrder);
    } catch {
      /* fall through to the plain message */
    }
    setRead(true);
  }, []);

  if (!read) return null;
  return (
    <div className="rounded-[10px] bg-paper-2 px-6 py-10 md:px-10">
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{order ? "Thank you, your order is in." : "Thank you."}</h1>
      {order ? (
        <>
          <p className="mt-4 text-ink-2">
            Order <span className="font-semibold text-ink">#{order.display_id}</span> for{" "}
            <span className="font-semibold text-ink">{money(order.total, order.currency_code)}</span>.
            {order.email && <> A confirmation is on its way to {order.email}.</>}
          </p>
          <p className="mt-2 text-ink-2">We&rsquo;ll email you again when it ships.</p>
        </>
      ) : (
        <p className="mt-4 text-ink-2">If you just placed an order, your confirmation email has the details.</p>
      )}
      <p className="mt-6 text-sm text-ink-3">
        Questions? <a href={`mailto:${SITE.email}`} className="underline decoration-coral underline-offset-4 hover:text-ink">{SITE.email}</a>
      </p>
      <Link href="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-7 text-[15px] font-semibold text-white hover:bg-deep-3">
        Keep shopping
      </Link>
    </div>
  );
}
