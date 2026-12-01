"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as api from "@/lib/store-client";
import type { Cart } from "@/lib/store-client";

const STORAGE_KEY = "poseidon-cart-id";

type CartState = {
  cart: Cart | null;
  /** false until the saved cart (if any) has been read back from the shop */
  ready: boolean;
  count: number;
  error: string | null;
  add: (variantId: string, quantity?: number) => Promise<boolean>;
  setQuantity: (lineId: string, quantity: number) => Promise<void>;
  remove: (lineId: string) => Promise<void>;
  /** replace the cart with a fresher copy (checkout steps update it directly) */
  put: (cart: Cart) => void;
  /** forget the cart after an order is placed */
  clear: () => void;
};

const Ctx = createContext<CartState | null>(null);

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart needs CartProvider");
  return v;
}

const saved = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};
const save = (id: string | null) => {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode: the cart lasts for this page only */
  }
};

/**
 * Only the cart's id is kept in the browser; its contents always come from Medusa. Changes run one
 * after another through a queue so two quick taps can't overwrite each other.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cartRef = useRef<Cart | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const put = useCallback((c: Cart | null) => {
    cartRef.current = c;
    setCart(c);
    save(c?.id ?? null);
  }, []);

  useEffect(() => {
    const id = saved();
    if (!id) {
      setReady(true);
      return;
    }
    let live = true;
    api
      .getCart(id)
      .then((c) => live && put(c.completed_at ? null : c))
      .catch(() => live && put(null))
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [put]);

  const run = useCallback(<T,>(job: () => Promise<T>): Promise<T | undefined> => {
    const next = queue.current.then(async () => {
      setError(null);
      try {
        return await job();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
        return undefined;
      }
    });
    queue.current = next;
    return next;
  }, []);

  const add = useCallback(
    async (variantId: string, quantity = 1) => {
      const done = await run(async () => {
        let c = cartRef.current;
        if (!c) {
          const region = await api.shopRegionId();
          if (!region) throw new Error("Online ordering isn't open yet.");
          c = await api.createCart(region);
        }
        put(await api.addLine(c.id, variantId, quantity));
        return true;
      });
      return done === true;
    },
    [run, put],
  );

  const setQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      await run(async () => {
        const c = cartRef.current;
        if (!c) return;
        put(quantity < 1 ? await api.removeLine(c.id, lineId) : await api.setLineQuantity(c.id, lineId, quantity));
      });
    },
    [run, put],
  );

  const remove = useCallback((lineId: string) => setQuantity(lineId, 0), [setQuantity]);
  const clear = useCallback(() => put(null), [put]);

  const value = useMemo<CartState>(
    () => ({
      cart,
      ready,
      error,
      count: cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0,
      add,
      setQuantity,
      remove,
      put,
      clear,
    }),
    [cart, ready, error, add, setQuantity, remove, put, clear],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
