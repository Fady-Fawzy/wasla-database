import assert from "node:assert/strict";
import test from "node:test";
import { PHONE_QUERY } from "./phone.js";
import { getTheme, initTheme, resetTheme, setTheme, subscribeTheme } from "./theme.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function openTab({ local = memoryStorage(), session = memoryStorage(), phone = false } = {}) {
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  // The device asks for dark: the site must not follow it.
  const matches = (query) => query === "(prefers-color-scheme: dark)" || (phone && query === PHONE_QUERY);
  globalThis.window = { matchMedia: (query) => ({ matches: matches(query), addEventListener() {}, removeEventListener() {} }) };
  globalThis.document = { documentElement: { dataset: {}, style: {} }, querySelector: () => null, visibilityState: "visible" };
  return { local, session };
}

test("a visit starts light, even on a dark device or with a dark choice saved by an earlier version", () => {
  const { local } = openTab({ local: memoryStorage({ "wasla.theme": "dark" }) });
  assert.equal(initTheme(), "light");
  assert.equal(getTheme(), "light");
  assert.equal(document.documentElement.style.colorScheme, "only light");
  assert.equal(local.getItem("wasla.theme"), null);
});

test("dark comes from the control, survives a reload in the same tab, and not a new visit", () => {
  const { local, session } = openTab();
  initTheme();
  setTheme("dark");
  assert.equal(getTheme(), "dark");
  openTab({ local, session });
  assert.equal(initTheme(), "dark");
  openTab({ local });
  assert.equal(initTheme(), "light");
});

test("a phone is always light, whatever was chosen or saved", () => {
  const { session } = openTab({ session: memoryStorage({ "wasla.theme": "dark" }), phone: true });
  assert.equal(initTheme(), "light");
  assert.equal(setTheme("dark"), "light");
  assert.equal(getTheme(), "light");
  // The choice belongs to the wide window, which gets it back.
  assert.equal(session.getItem("wasla.theme"), "dark");
});

test("signing out returns to light for the next account", () => {
  const { local, session } = openTab();
  initTheme();
  setTheme("dark");
  let notified = 0;
  const stop = subscribeTheme(() => { notified += 1; });
  resetTheme();
  stop();
  assert.equal(getTheme(), "light");
  assert.equal(notified, 1);
  openTab({ local, session });
  assert.equal(initTheme(), "light");
});
