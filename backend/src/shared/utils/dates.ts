/** WASLA works on Cairo time. The hosted server's own clock is UTC, where the day changes 2 or 3 hours later. */
const CAIRO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });

/** Today (or `now`) in Cairo as a YYYY-MM-DD calendar day, for DATE columns. */
export function localIsoDate(now: Date = new Date()): string {
  const parts = Object.fromEntries(CAIRO_DAY.formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
