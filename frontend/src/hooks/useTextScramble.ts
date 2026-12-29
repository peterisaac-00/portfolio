import { useEffect, useRef, type RefObject } from "react";

const GLYPHS = "01{}[]<>/\\|=+-*αβγδε∞∑∏⟨⟩λμΣ";

/* Text-scramble effect driven through a DOM ref instead of React state.
   It keeps the exact same timing/visuals as before, but no longer
   re-renders the Hero subtree on every 45ms tick. The element's initial
   children (the real text) provide the prerendered HTML/LCP content. */
export function useTextScramble(
  text: string,
  shouldStart: boolean,
  reduceMotion: boolean | null
): RefObject<HTMLSpanElement | null> {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    node.textContent = text;
    if (!shouldStart || reduceMotion) return;

    let iteration = 0;
    const id = window.setInterval(() => {
      iteration += 1;
      if (iteration >= text.length) {
        window.clearInterval(id);
        node.textContent = text;
        return;
      }

      let output = "";
      for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (char === " ") output += " ";
        else if (index < iteration) output += char;
        else output += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      node.textContent = output;
    }, 45);

    return () => {
      window.clearInterval(id);
      node.textContent = text;
    };
  }, [reduceMotion, shouldStart, text]);

  return ref;
}
