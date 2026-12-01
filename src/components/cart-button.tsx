"use client";

import Link from "next/link";
import { ShoppingBagOpen } from "@phosphor-icons/react";
import { useCart } from "@/components/cart-provider";

/** The bag in the header. It only appears once something is in the cart, so an unpriced shop shows no empty bag. */
export function CartButton() {
  const { count } = useCart();
  if (!count) return null;
  return (
    <Link href="/cart" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`} className="relative flex h-10 w-10 items-center justify-center rounded-full">
      <ShoppingBagOpen size={22} />
      <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-coral px-1 text-[11px] font-semibold leading-none text-white">
        {count}
      </span>
    </Link>
  );
}
