import assert from "node:assert/strict";
import test from "node:test";
import { getTheme, initTheme, resetTheme, setTheme, subscribeTheme } from "./theme.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function openTab({ local = memoryStorage(), session = memoryStorage() } = {}) {
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  // The device asks for dark: the site must not follow it.
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  globalThis.document = { documentElement: { dataset: {}, style: {}, classList: { add() {}, remove() {} } }, querySelector: () => null, visibilityState: "visible" };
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
