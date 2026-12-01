"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Pause, Play } from "@phosphor-icons/react";
import { SplitHeading } from "./text-reveal";

export type MerchItem = { handle: string; title: string; image: string };

/**
 * The homepage's print-on-demand band: Poseidon's Eden merch (the Merch shelf under Accessories,
 * printed to order through Printify) on a strip that scrolls on its own, as on the other stores.
 *
 * The strip is the list twice over, moved left by exactly one list (`merch-marquee` in globals.css),
 * so it loops without a seam; the second copy is hidden from screen readers and the tab order.
 * A short list is repeated first so one copy is always wider than the screen.
 *
 * Moving for more than five seconds needs a way to stop it (WCAG 2.2.2): a Pause button, and the
 * strip also holds still while a pointer or keyboard focus is on it. With reduced motion asked for,
 * it never moves and becomes an ordinary swipeable row instead.
 */
export function MerchBand({ items }: { items: MerchItem[] }) {
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  if (!items.length) return null;

  const set: MerchItem[] = [];
  while (set.length < 10) set.push(...items);
  const seconds = set.length * 4;

  return (
    <section aria-labelledby="merch-title" data-tone="dark" className="overflow-hidden bg-deep py-20 text-foam md:py-28">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-6 px-4 md:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-[0.14em] text-foam-2">Poseidon&rsquo;s Eden merch</p>
          <SplitHeading id="merch-title" text="Wear the reef." className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight text-white md:text-6xl" />
          <p className="mt-5 max-w-xl text-lg text-foam-2">
            Tees, sweatshirts and caps with our coral and wordmark designs, printed to order.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            className="merch-toggle flex h-11 items-center gap-2 rounded-full border border-deep-3 px-4 text-[15px] font-medium hover:border-foam-2"
          >
            {paused ? <Play size={16} weight="fill" /> : <Pause size={16} weight="fill" />}
            {paused ? "Play" : "Pause"}
          </button>
          <Link
            href="/category/merch"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-coral px-6 text-[15px] font-semibold text-white transition hover:bg-coral-hover"
          >
            Shop merch <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      <div
        className="merch-marquee no-scrollbar mt-12"
        data-paused={paused || held ? "" : undefined}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
        }}
      >
        <ul className="merch-track flex w-max" style={{ animationDuration: `${seconds}s` }}>
          {[0, 1].map((copy) =>
            set.map((p, i) => (
              <li key={`${copy}-${i}`} aria-hidden={copy === 1 || i >= items.length ? true : undefined} className="merch-item pr-4 md:pr-5">
                <Link
                  href={`/products/${p.handle}`}
                  tabIndex={copy === 1 || i >= items.length ? -1 : undefined}
                  className="group block w-52 md:w-64"
                >
                  <div className="relative aspect-square overflow-hidden rounded-[10px] bg-white">
                    <Image src={p.image} alt="" fill sizes="256px" className="object-contain p-3 transition duration-500 ease-[var(--ease-tide)] group-hover:scale-[1.06]" />
                  </div>
                  <p className="mt-3 line-clamp-1 text-[15px] font-medium text-foam group-hover:text-white">{p.title}</p>
                </Link>
              </li>
            )),
          )}
        </ul>
      </div>
    </section>
  );
}
