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

// The fonts a viewer may draw a font stack's text in, and each printable
// ASCII character's advance and ink, for the stacks Mermaid's themes name.
// Every value is in thousandths of an em, rounded outward from the font files:
// a face's ascent and descent, then for each character from space to tilde
// its advance, the left and right of its ink from the pen, and the bottom and
// top of its ink above the baseline. Arial's face also bounds Liberation Sans,
// the metric-compatible clone a Linux viewer draws Arial in.
export interface Face {
  ascent: number;
  descent: number;
  glyphs: number[];
}

const face = (ascent: number, descent: number, glyphs: number[]): Face => ({ ascent, descent, glyphs });

const FACES: Record<string, Face> = {
  arial: face(
    906,
    212,
    [
      278, 0, 0, 0, 0, 278, 85, 195, 0, 716, 355, 42, 313, 462, 716, 557, 4, 552, -13, 728, 557, 10, 540, -103, 782,
      890, 35, 854, -27, 728, 667, 35, 652, -17, 728, 191, 43, 144, 462, 716, 333, 60, 328, -211, 728, 333, 5, 297,
      -211, 728, 390, 16, 374, 336, 728, 584, 48, 535, 87, 589, 278, 83, 189, -142, 107, 333, 31, 302, 214, 305, 278,
      90, 191, 0, 107, 278, 0, 278, -13, 728, 557, 39, 518, -13, 719, 557, 76, 508, 0, 719, 557, 30, 506, 0, 719, 557,
      38, 513, -13, 719, 557, 12, 527, 0, 716, 557, 40, 517, -13, 707, 557, 37, 513, -13, 719, 557, 47, 511, 0, 707,
      557, 40, 513, -13, 719, 557, 41, 513, -13, 719, 278, 90, 191, 0, 529, 278, 83, 189, -142, 529, 584, 49, 536, 75,
      596, 584, 48, 535, 168, 503, 584, 49, 536, 75, 596, 557, 41, 519, 0, 728, 1016, 54, 979, -211, 729, 667, -2, 669,
      0, 716, 667, 73, 615, 0, 716, 723, 49, 685, -13, 728, 723, 77, 675, 0, 716, 667, 79, 624, 0, 716, 611, 82, 571, 0,
      716, 778, 50, 716, -13, 728, 723, 80, 642, 0, 716, 278, 92, 188, 0, 716, 500, 15, 426, -13, 716, 667, 73, 665, 0,
      716, 557, 73, 523, 0, 716, 833, 74, 758, 0, 716, 723, 76, 641, 0, 716, 778, 47, 733, -13, 729, 667, 77, 624, 0,
      716, 778, 43, 742, -189, 729, 723, 78, 710, 0, 716, 667, 44, 622, -13, 728, 611, 22, 591, 0, 716, 723, 77, 645,
      -13, 716, 667, 4, 663, 0, 716, 944, 4, 941, 0, 716, 667, 4, 661, 0, 716, 667, 2, 660, 0, 716, 611, 20, 586, 0,
      716, 278, 67, 270, -208, 725, 278, 0, 278, -13, 728, 278, 7, 213, -208, 725, 470, 4, 465, 328, 728, 557, -16, 568,
      -199, -135, 333, 43, 259, 583, 737, 557, 36, 557, -12, 539, 557, 64, 516, -12, 725, 500, 39, 491, -12, 539, 557,
      34, 492, -12, 725, 557, 36, 515, -12, 539, 278, 9, 313, 0, 728, 557, 32, 492, -211, 537, 557, 65, 492, 0, 725,
      223, 66, 155, 0, 725, 223, -46, 155, -211, 725, 500, 66, 502, 0, 725, 223, 64, 156, 0, 725, 833, 65, 769, 0, 539,
      557, 65, 492, 0, 539, 557, 33, 519, -12, 539, 557, 64, 517, -208, 538, 557, 35, 493, -208, 539, 333, 64, 347, 0,
      539, 500, 27, 464, -12, 537, 278, 15, 271, -8, 700, 557, 64, 490, -12, 529, 500, 3, 497, 0, 529, 723, -2, 725, 0,
      529, 500, 7, 493, 0, 529, 500, 2, 498, -211, 529, 500, 19, 479, 0, 529, 334, 16, 317, -211, 728, 260, 89, 171,
      -212, 728, 334, 16, 316, -211, 728, 584, 42, 542, 270, 433,
    ],
  ),
  "trebuchet ms": face(
    939,
    223,
    [
      302, 0, 0, 0, 0, 368, 114, 261, -10, 728, 325, 35, 287, 530, 717, 525, 18, 531, -10, 727, 525, 66, 470, -121, 802,
      601, 29, 566, -10, 728, 707, 69, 659, -10, 728, 160, 35, 125, 530, 717, 368, 94, 302, -209, 721, 368, 94, 302,
      -209, 721, 368, 23, 334, 416, 718, 525, 59, 469, 107, 513, 368, 84, 252, -178, 136, 368, 77, 287, 247, 333, 368,
      99, 247, -10, 138, 525, 92, 430, 0, 719, 525, 31, 495, -10, 728, 525, 97, 341, 0, 719, 525, 28, 474, 0, 728, 525,
      53, 460, -10, 728, 525, 12, 503, 0, 719, 525, 63, 470, -10, 719, 525, 41, 483, -13, 728, 525, 41, 505, 0, 719,
      525, 43, 484, -10, 728, 525, 36, 478, -13, 728, 368, 99, 247, -10, 533, 368, 84, 252, -178, 533, 525, 73, 435,
      106, 515, 525, 59, 469, 192, 428, 525, 73, 435, 106, 515, 368, 19, 337, -10, 728, 771, 48, 722, -66, 647, 590, 2,
      588, 0, 726, 566, 73, 527, 0, 722, 599, 39, 560, -13, 728, 614, 73, 575, 0, 721, 536, 73, 501, 0, 716, 525, 73,
      516, 0, 716, 677, 39, 603, -13, 728, 655, 73, 582, 0, 716, 279, 90, 188, 0, 716, 477, 23, 404, -10, 716, 576, 73,
      576, 0, 716, 507, 73, 495, 0, 716, 710, 9, 705, -10, 716, 639, 73, 565, -10, 716, 674, 39, 635, -13, 728, 558, 73,
      519, 0, 721, 676, 39, 743, -148, 728, 582, 78, 582, 0, 723, 481, 39, 442, -13, 728, 581, 8, 572, 0, 716, 649, 73,
      576, -13, 716, 588, 6, 582, -10, 716, 853, 6, 846, -10, 716, 557, 6, 551, 0, 716, 571, 6, 564, 0, 716, 551, 48,
      502, 0, 716, 368, 98, 325, -206, 738, 356, -2, 320, 0, 719, 368, 42, 269, -206, 738, 525, 72, 435, 440, 719, 525,
      -4, 526, -124, -61, 525, 162, 342, 627, 790, 526, 39, 487, -10, 533, 558, 65, 521, -10, 738, 496, 31, 464, -10,
      533, 558, 36, 491, -10, 738, 546, 31, 514, -10, 533, 370, 31, 375, 0, 738, 502, 39, 473, -206, 557, 547, 65, 481,
      0, 738, 286, 39, 220, 0, 721, 367, 8, 269, -206, 721, 505, 65, 505, 0, 738, 295, 73, 254, -10, 738, 831, 65, 765,
      0, 533, 547, 65, 481, 0, 533, 537, 31, 505, -10, 533, 558, 65, 522, -206, 533, 558, 36, 494, -206, 533, 389, 73,
      389, 0, 533, 405, 31, 373, -10, 533, 397, 38, 373, -10, 668, 547, 61, 486, -10, 523, 490, 5, 484, -10, 525, 745,
      7, 737, -10, 525, 501, 5, 496, 0, 523, 494, 5, 488, -206, 523, 475, 19, 456, 0, 523, 368, 18, 346, -206, 734, 525,
      225, 297, -135, 686, 368, 18, 346, -206, 734, 525, 77, 442, 248, 350,
    ],
  ),
  verdana: face(
    1006,
    210,
    [
      352, 0, 0, 0, 0, 394, 142, 252, 0, 728, 459, 82, 377, 477, 760, 819, 95, 724, 0, 728, 636, 75, 567, -177, 770,
      1077, 72, 1004, -15, 741, 727, 56, 760, -16, 743, 269, 80, 189, 477, 760, 455, 88, 383, -202, 760, 455, 71, 366,
      -202, 760, 636, 81, 556, 307, 760, 819, 102, 716, 13, 624, 364, 71, 281, -181, 140, 455, 74, 380, 273, 363, 364,
      123, 241, 0, 140, 455, -15, 420, -149, 760, 636, 66, 570, -16, 742, 636, 135, 530, 0, 730, 636, 78, 571, 0, 743,
      636, 81, 561, -16, 743, 636, 37, 588, 0, 728, 636, 91, 565, -16, 728, 636, 66, 582, -16, 741, 636, 75, 573, 0,
      728, 636, 59, 577, -17, 744, 636, 55, 570, -15, 742, 455, 168, 286, 0, 546, 455, 112, 322, -181, 546, 819, 124,
      688, 37, 600, 819, 119, 699, 176, 460, 819, 130, 695, 37, 600, 546, 78, 491, 0, 742, 1000, 85, 914, -111, 742,
      684, 12, 671, 0, 728, 686, 97, 646, 0, 728, 699, 56, 660, -14, 741, 771, 97, 712, 0, 728, 633, 97, 577, 0, 728,
      575, 97, 562, 0, 728, 776, 56, 705, -15, 741, 752, 97, 654, 0, 728, 421, 66, 354, 0, 728, 455, 21, 365, -11, 728,
      693, 100, 683, 0, 728, 557, 97, 558, 0, 728, 843, 97, 746, 0, 728, 748, 97, 653, 0, 728, 788, 56, 732, -16, 743,
      603, 97, 574, 0, 728, 788, 56, 747, -192, 743, 696, 97, 700, 0, 728, 684, 65, 626, -14, 741, 617, 0, 617, 0, 728,
      732, 86, 645, -16, 728, 684, 12, 671, 0, 728, 989, 44, 944, 0, 728, 686, 33, 653, 0, 728, 616, 2, 613, 0, 728,
      686, 61, 629, 0, 728, 455, 116, 371, -192, 760, 455, 34, 469, -149, 760, 455, 83, 338, -192, 760, 819, 90, 728,
      333, 728, 636, -2, 638, -147, -87, 636, 166, 373, 635, 819, 601, 50, 515, -16, 559, 623, 90, 571, -16, 760, 521,
      51, 494, -13, 559, 623, 52, 533, -16, 760, 596, 51, 547, -13, 561, 352, 33, 384, 0, 765, 623, 52, 533, -207, 561,
      633, 90, 547, 0, 760, 275, 85, 189, 0, 732, 345, -31, 261, -207, 732, 592, 94, 586, 0, 760, 275, 91, 184, 0, 760,
      973, 90, 887, 0, 561, 633, 90, 547, 0, 561, 607, 51, 556, -16, 561, 623, 90, 571, -202, 561, 623, 52, 533, -202,
      561, 427, 90, 431, 0, 546, 521, 53, 480, -14, 559, 394, 30, 374, -11, 703, 633, 86, 543, -16, 546, 592, 29, 562,
      0, 546, 819, 42, 777, 0, 546, 592, 29, 563, 0, 546, 592, 29, 562, -202, 546, 526, 45, 486, 0, 546, 635, 84, 544,
      -192, 760, 455, 184, 270, -192, 760, 635, 91, 551, -192, 760, 819, 91, 728, 192, 453,
    ],
  ),
};

// A web font that neither viewer loads: Mermaid's redux themes name it first,
// by the family name of its web font package, so a viewer passes over it.
const UNLOADED = new Set(["recursive variable"]);

// Every viewer has Arial, or its metric-compatible clone, so a stack goes no
// further.
const PRESENT = "arial";

// The faces a font stack may draw in: each font it names up to Arial, but a
// web font no viewer loads. A stack naming a font with no face, or reaching a
// generic family first, may draw in any font, so it has none.
export function facesOf(stack: string): Face[] | undefined {
  const faces: Face[] = [];

  for (const entry of stack.split(",")) {
    const name = entry
      .trim()
      .replace(/^["']|["']$/g, "")
      .toLowerCase();

    if (UNLOADED.has(name)) {
      continue;
    }

    const known = FACES[name];

    if (!known) {
      return;
    }

    faces.push(known);

    if (name === PRESENT) {
      return faces;
    }
  }
}

// Where a character's ink lies, about the start of its line's baseline, y
// down: from left to right and from top to bottom.
export interface Ink {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// How far one line of text advances in a face, and each character's ink, or
// undefined when a character has no advance in the face. A space inks nothing.
export function inkOf(text: string, size: number, of: Face): { advance: number; ink: Ink[] } | undefined {
  const ink: Ink[] = [];
  let pen = 0;

  for (const character of text) {
    const at = ((character.codePointAt(0) ?? 0) - 32) * 5;
    const [advance, left, right, bottom, top] = of.glyphs.slice(at, at + 5);

    if (at < 0 || advance === undefined || left === undefined || right === undefined) {
      return;
    }

    if (right > left) {
      ink.push({
        left: pen + (left / EM) * size,
        right: pen + (right / EM) * size,
        top: (-(top ?? 0) / EM) * size,
        bottom: (-(bottom ?? 0) / EM) * size,
      });
    }

    pen += (advance / EM) * size;
  }

  return { advance: pen, ink };
}
