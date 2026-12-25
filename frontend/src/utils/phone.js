// Phones and tablets, where continuous or full-page animation costs too much. Width counts as well as
// touch, because some Android browsers don't report a touch screen as a coarse pointer.
export const PHONE_QUERY = "(pointer: coarse), (max-width: 820px)";

export function isPhone() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(PHONE_QUERY)?.matches);
}
