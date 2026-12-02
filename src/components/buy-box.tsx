"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { BellSimple, Check, EnvelopeSimple, ShoppingBagOpen } from "@phosphor-icons/react";
import { OptionPicker } from "@/components/option-picker";
import { NewsletterForm } from "@/components/newsletter-form";
import { useCart } from "@/components/cart-provider";
import { money } from "@/lib/shop";

type Opt = { title: string; values: string[] };
type Variant = { id: string; title: string; options: Record<string, string>; price: number | null };

/**
 * Price, options and the one main button. A priced variant can go in the cart; a variant with no
 * price (or 0) offers "Notify me", which opens an email to the shop, so nothing is promised that the
 * site can't do.
 */
export function BuyBox({ options, variants, currency, productHandle, productTitle, askHref }: {
  options: Opt[];
  variants: Variant[];
  currency: string;
  productHandle: string;
  productTitle: string;
  askHref: string;
}) {
  const [notifyOpen, setNotifyOpen] = useState(false);
  const { add, error } = useCart();
  const [chosen, setChosen] = useState<Record<string, string>>(() => variants[0]?.options ?? {});
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const onChange = useCallback((c: Record<string, string>) => {
    setChosen(c);
    setAdded(false);
  }, []);

  const variant = useMemo(
    () => (options.length ? variants.find((v) => options.every((o) => v.options[o.title] === chosen[o.title])) : variants[0]) ?? null,
    [options, variants, chosen],
  );
  const price = variant?.price ?? null;
  const anyPriced = variants.some((v) => v.price);

  const onAdd = async () => {
    if (!variant || busy) return;
    setBusy(true);
    setAdded(await add(variant.id, 1));
    setBusy(false);
  };

  return (
    <>
      <div className="mt-6 rounded-[10px] bg-paper-2 px-5 py-4" aria-live="polite">
        {price ? (
          <p className="text-2xl font-semibold tracking-tight">{money(price, currency)}</p>
        ) : (
          <>
            <p className="font-medium">Not priced yet</p>
            <p className="mt-1 text-sm text-ink-2">
              {anyPriced
                ? "This option doesn't have a price yet. Pick another, or tap Notify me and we'll email you when it does."
                : "Tap Notify me and we'll email you as soon as the price is set and it can be ordered."}
            </p>
          </>
        )}
      </div>

      {options.length > 0 && (
        <div className="mt-8">
          <OptionPicker options={options} variants={variants} onChange={onChange} />
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {price ? (
          <button
            type="button"
            onClick={onAdd}
            disabled={busy}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-coral px-8 text-[15px] font-semibold text-white transition hover:bg-coral-hover active:scale-[0.98] disabled:opacity-70 sm:w-auto sm:min-w-64"
          >
            {added ? <Check size={18} weight="bold" /> : <ShoppingBagOpen size={18} weight="fill" />}
            {busy ? "Adding…" : added ? "Added to cart" : "Add to cart"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setNotifyOpen((o) => !o)}
            aria-expanded={notifyOpen}
            aria-controls="notify-box"
            className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-coral px-8 text-[15px] font-semibold text-white transition hover:bg-coral-hover active:scale-[0.98] sm:w-auto sm:min-w-64"
          >
            <BellSimple size={18} weight="fill" /> Notify me
          </button>
        )}
        {added ? (
          <Link
            href="/cart"
            className="flex h-13 w-full items-center justify-center gap-2 rounded-full border border-ink/25 px-8 text-[15px] font-semibold text-ink transition hover:border-ink active:scale-[0.98] sm:w-auto"
          >
            View cart
          </Link>
        ) : (
          <a
            href={askHref}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-full border border-ink/25 px-8 text-[15px] font-semibold text-ink transition hover:border-ink active:scale-[0.98] sm:w-auto"
          >
            <EnvelopeSimple size={18} /> Ask a question
          </a>
        )}
      </div>
      {!price && notifyOpen ? (
        /* Pressing Notify me opens the newsletter form here, tied to this product. */
        <div id="notify-box" className="mt-4 rounded-[10px] border border-line bg-tile px-5 py-4">
          <p className="font-medium">Get an email when it&rsquo;s ready</p>
          <NewsletterForm id="notify" source="notify-me" tone="light" productHandle={productHandle} productTitle={productTitle} autoFocus />
        </div>
      ) : (
        <p className="mt-3 text-sm text-ink-3" role="status">
          {error && price ? error : price ? "Delivery is worked out at checkout." : "No price yet: tap Notify me and we'll email you when it can be ordered."}
        </p>
      )}
    </>
  );
}
