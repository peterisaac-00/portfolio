import { useEffect, useState, type RefObject } from "react";

type InViewOptions = {
  /** Stop observing after the element has entered the viewport once. */
  once?: boolean;
  /** IntersectionObserver rootMargin, e.g. "-80px". */
  margin?: string;
  /** Visibility threshold (0-1), matching Framer's `amount`. */
  amount?: number;
};

/* Lightweight replacement for Framer's `useInView`: one
   IntersectionObserver per observed element, SSR-safe (starts false so the
   prerendered markup and first client render match), and disconnected as
   soon as the element has been seen when `once` is set. */
export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  { once = false, margin = "0px", amount = 0.2 }: InViewOptions = {}
): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setInView(true), 0);
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { rootMargin: margin, threshold: amount }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, once, margin, amount]);

  return inView;
}
