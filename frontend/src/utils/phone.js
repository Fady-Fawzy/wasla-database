// Phones and tablets get the light theme only and no animation, so pages open and respond at once. Width
// counts as well as touch, because some Android browsers don't report a touch screen as a coarse pointer.
// The same condition is written out in styles/motion.css.
export const PHONE_QUERY = "(pointer: coarse), (max-width: 820px)";

export function isPhone() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(PHONE_QUERY)?.matches);
}

export function subscribePhone(listener) {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** No movement: the device asks for less motion, or it is a phone. */
export function prefersStill() {
  return isPhone() ||
    (typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches));
}
