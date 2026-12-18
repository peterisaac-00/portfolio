import { useEffect, useState } from "react";

export function useTextScramble(
  text: string,
  shouldStart: boolean,
  reduceMotion: boolean | null
): string {
  const [output, setOutput] = useState(text);
  const glyphs = "01{}[]<>/\\|=+-*αβγδε∞∑∏⟨⟩λμΣ";

  useEffect(() => {
    if (!shouldStart || reduceMotion) return;

    let iteration = 0;
    const id = setInterval(() => {
      iteration += 1;
      setOutput(
        text
          .split("")
          .map((char, index) => {
            if (char === " ") return " ";
            if (index < iteration) return text[index];
            return glyphs[Math.floor(Math.random() * glyphs.length)];
          })
          .join("")
      );
      if (iteration >= text.length) clearInterval(id);
    }, 45);

    return () => clearInterval(id);
  }, [reduceMotion, shouldStart, text]);

  return reduceMotion ? text : output;
}
