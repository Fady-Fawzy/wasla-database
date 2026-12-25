// React versions of the phone checks in utils/phone.js.
import { useSyncExternalStore } from "react";
import { useReducedMotion } from "motion/react";
import { isPhone, subscribePhone } from "../utils/phone";

export function useIsPhone() {
  return useSyncExternalStore(subscribePhone, isPhone, () => false);
}

/** True when nothing should move: on phones, and wherever the user asked for reduced motion. */
export function useStill() {
  const reduced = useReducedMotion();
  return useIsPhone() || Boolean(reduced);
}
