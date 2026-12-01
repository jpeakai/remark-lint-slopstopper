// An upper bound on how wide a viewer draws text, without a browser. Each
// printable ASCII character is as wide as its widest advance in Verdana,
// Trebuchet MS, Arial, Helvetica and Tahoma, which cover the sans-serif stacks
// Mermaid's themes name and the fonts a viewer falls back to, plus a margin
// for DejaVu Sans and other wide fallbacks. Any other character is one em.

// Advances of the characters from space to tilde, in thousandths of an em.
const ADVANCES = [
  352, 394, 459, 818, 636, 1076, 727, 269, 454, 454, 636, 818, 367, 454, 367, 524, 636, 636, 636, 636, 636, 636, 636,
  636, 636, 636, 454, 454, 818, 818, 818, 556, 1015, 684, 686, 722, 771, 667, 611, 778, 751, 421, 500, 693, 557, 843,
  748, 787, 667, 787, 722, 684, 616, 732, 684, 989, 685, 667, 685, 454, 454, 454, 818, 636, 636, 601, 623, 521, 623,
  596, 370, 623, 633, 285, 367, 592, 295, 973, 633, 607, 623, 623, 427, 521, 396, 633, 592, 818, 592, 592, 525, 635,
  524, 635, 818,
];

const MARGIN = 1.1;
const EM = 1000;

const advance = (character: string): number => {
  const code = character.codePointAt(0) ?? 0;

  return ADVANCES[code - 32] ?? EM;
};

// The widest the text can be drawn at this font size, on one line.
export const textWidth = (text: string, size: number): number =>
  ([...text].reduce((sum, character) => sum + advance(character), 0) / EM) * MARGIN * size;

// The most lines text can take when it wraps at its spaces within a width:
// widths that are never smaller than the drawn ones break no later.
export function wrappedLines(text: string, size: number, width: number): number {
  let lines = 1;
  let line = "";

  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;

    if (line && textWidth(joined, size) > width) {
      lines++;
      line = word;
    } else {
      line = joined;
    }
  }

  return lines;
}
