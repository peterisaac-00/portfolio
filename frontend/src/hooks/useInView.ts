import { useEffect, useRef, useState, type RefObject } from "react";

type InViewOptions = {
  /** Stop observing after the element has entered the viewport once. */
  once?: boolean;
  /** IntersectionObserver rootMargin, e.g. "-80px". */
  margin?: string;
  /** Visibility threshold (0-1), matching Framer's `amount`. */
  amount?: number;
};

/* Lightweight replacement for Framer's `useInView`: one
   IntersectionObserver per observed element, SSR-safe.

   It starts `true` so prerendered markup is visible before hydration and the
   page never depends on JS to show its content. Once mounted, elements that
   are still off-screen are hidden and animate in when scrolled into view;
   elements already on screen stay visible without a flash. */
export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  { once = false, margin = "0px", amount = 0.2 }: InViewOptions = {}
): boolean {
  const [inView, setInView] = useState(true);
  const enteredRef = useRef(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          enteredRef.current = true;
          setInView(true);
          if (once) observer.disconnect();
          return;
        }
        if (once) {
          if (enteredRef.current) return;
          // With a negative rootMargin an element can be slightly on-screen
          // while not yet "intersecting"; never hide something the visitor
          // can already see.
          const rect = entry.boundingClientRect;
          const viewportHeight =
            window.innerHeight || document.documentElement.clientHeight;
          const viewportWidth =
            window.innerWidth || document.documentElement.clientWidth;
          const onScreen =
            rect.bottom > 0 &&
            rect.top < viewportHeight &&
            rect.right > 0 &&
            rect.left < viewportWidth;
          if (!onScreen) setInView(false);
          return;
        }
        setInView(false);
      },
      { rootMargin: margin, threshold: amount }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, once, margin, amount]);

  return inView;
}
