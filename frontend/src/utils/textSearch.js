/** Makes text easy to type: "60×60" becomes "60x60", "mm²" becomes "mm2", and capitals don't matter. */
const simple = (text) => String(text ?? "").normalize("NFKD").replaceAll("×", "x").toLowerCase();

/** True when the text contains every word typed, in any order ("pipe 110" finds "uPVC drain pipe 110 mm"). */
export function matchesSearch(text, search) {
  const haystack = simple(text);
  return simple(search).split(/\s+/).every((word) => haystack.includes(word));
}
