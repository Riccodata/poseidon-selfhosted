import type { Metadata } from "next";
import { ConfirmationView } from "./confirmation-view";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false, follow: false } };

export default function ConfirmationPage() {
  return (
    <div className="mx-auto max-w-[760px] px-4 pb-24 pt-24 md:px-8 md:pt-28">
      <ConfirmationView />
    </div>
  );
}
