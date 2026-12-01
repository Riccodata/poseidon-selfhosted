import type { Metadata } from "next";
import { CheckoutFlow } from "./checkout-flow";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-24 md:px-8 md:pt-28">
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Checkout</h1>
      <CheckoutFlow />
    </div>
  );
}
