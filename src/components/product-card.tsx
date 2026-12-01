import Image from "next/image";
import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import type { ProductSummary } from "@/lib/medusa";
import { shownBrand } from "@/lib/site";

/**
 * One product in a grid or rail. Photos sit on a near-white tile so the many cut-outs on white blend in;
 * the second photo fades in on hover where there is one. No price: the range is shown before pricing.
 */
export function ProductCard({ product, sizes = "(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw", priority = false }: {
  product: ProductSummary;
  sizes?: string;
  priority?: boolean;
}) {
  const first = product.thumbnail ?? product.images[0]?.url ?? null;
  const second = product.images.find((i) => i.url !== first)?.url ?? null;
  return (
    <Link href={`/products/${product.handle}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-[10px] bg-tile">
        {first ? (
          <>
            <Image
              src={first}
              alt=""
              fill
              sizes={sizes}
              priority={priority}
              className={`object-contain p-[3%] transition duration-500 ease-[var(--ease-tide)] group-hover:scale-[1.04] ${second ? "group-hover:opacity-0" : ""}`}
            />
            {second && (
              <Image src={second} alt="" fill sizes={sizes} className="object-contain p-[3%] opacity-0 transition duration-500 group-hover:opacity-100" />
            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-ink-3">Photo coming soon</div>
        )}
        {/* the "+" that says "open me"; it opens out to name what's inside on hover. The whole card is
            the link, so this is a picture of a button, not a second one. */}
        <span
          aria-hidden="true"
          className="absolute bottom-2.5 right-2.5 flex h-9 min-w-9 items-center justify-center rounded-full bg-white px-2.5 text-ink shadow-[0_2px_8px_rgba(14,29,34,0.18)] ring-1 ring-line transition-colors duration-300 group-hover:bg-coral group-hover:text-white group-hover:ring-coral"
        >
          <Plus size={16} weight="bold" />
          <span className="max-w-0 overflow-hidden whitespace-nowrap text-[13px] font-semibold transition-[max-width,margin] duration-300 ease-[var(--ease-tide)] group-hover:ml-1 group-hover:max-w-[8rem]">
            {product.optionSummary ? "Choose options" : "View"}
          </span>
        </span>
      </div>
      <div className="mt-3 space-y-1 pr-2">
        {shownBrand(product.brand) && <p className="text-[13px] text-ink-3">{shownBrand(product.brand)}</p>}
        <h3 className="line-clamp-2 text-[15px] font-medium leading-snug text-ink group-hover:text-coral">{product.title}</h3>
        {product.optionSummary && <p className="text-[13px] text-ink-3">{product.optionSummary}</p>}
      </div>
    </Link>
  );
}
