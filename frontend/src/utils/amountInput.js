// Money typed by hand: an Arabic keyboard gives ١٢٣ and ٫, and people group thousands with commas.
const ZEROS = [0x660, 0x6f0]; // Arabic and Persian digits

/** What was typed, with Western digits and a decimal point: "١٥٠٠٠٫٥" → "15000.5". */
export function westernDigits(text) {
  return String(text ?? "").replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code - ZEROS.findLast((zero) => code >= zero));
  }).replace(/\u066b/g, ".").replace(/\u066c/g, ",");
}

/** The plain number a form sends: "15,000.50" → "15000.50". Anything that isn't an amount is left for the check to refuse. */
export function plainAmount(text) {
  const typed = westernDigits(text).trim();
  return /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(typed) ? typed.replaceAll(",", "") : typed;
}

/** For an <input pattern>: digits, or thousands grouped with commas, and up to two decimals. */
export const AMOUNT_PATTERN = String.raw`\s*(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?\s*`;
