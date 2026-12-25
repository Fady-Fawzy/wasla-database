import assert from "node:assert/strict";
import test from "node:test";

let opened = 0;
/** The module as a freshly opened (or reloaded) tab gets it. */
const freshLoadPage = async () => (await import(`./loadPage.js?tab=${opened++}`)).loadPage;

function openTab({ onLine = true, storage = true } = {}) {
  const data = new Map();
  const tab = { reloads: 0, data };
  Object.defineProperty(globalThis, "navigator", { value: { onLine }, configurable: true });
  globalThis.sessionStorage = {
    getItem: (key) => { if (!storage) throw new Error("blocked"); return data.get(key) ?? null; },
    setItem: (key, value) => { if (!storage) throw new Error("blocked"); data.set(key, value); },
  };
  globalThis.window = { location: { reload: () => { tab.reloads += 1; } } };
  return tab;
}

const missing = () => Promise.reject(new Error("Unable to preload CSS"));
const settled = (promise) => Promise.race([promise.then(() => "loaded", () => "failed"), new Promise((done) => setTimeout(done, 5, "waiting"))]);

test("a page that loads is passed through without a reload", async () => {
  const loadPage = await freshLoadPage();
  const tab = openTab();
  assert.deepEqual(await loadPage(async () => ({ default: "Page" }))(), { default: "Page" });
  assert.equal(tab.reloads, 0);
});

test("a tab from before a release reloads once and keeps showing the loading state", async () => {
  const loadPage = await freshLoadPage();
  const tab = openTab();
  assert.equal(await settled(loadPage(missing)()), "waiting");
  assert.equal(tab.reloads, 1);
});

test("several files missing at once cause one reload and no error", async () => {
  const loadPage = await freshLoadPage();
  const tab = openTab();
  assert.deepEqual(await Promise.all([settled(loadPage(missing)()), settled(loadPage(missing)())]), ["waiting", "waiting"]);
  assert.equal(tab.reloads, 1);
});

test("a file still missing after the reload is reported instead of reloading again", async () => {
  let loadPage = await freshLoadPage();
  const tab = openTab();
  await settled(loadPage(missing)());
  loadPage = await freshLoadPage();
  assert.equal(await settled(loadPage(missing)()), "failed");
  assert.equal(tab.reloads, 1);
});

test("a later release reloads the same tab again", async () => {
  let loadPage = await freshLoadPage();
  const tab = openTab();
  await settled(loadPage(missing)());
  loadPage = await freshLoadPage();
  tab.data.set("wasla.reloadedAt", String(Date.now() - 61_000));
  assert.equal(await settled(loadPage(missing)()), "waiting");
  assert.equal(tab.reloads, 2);
});

test("no reload while offline or when the browser blocks storage", async () => {
  const loadPage = await freshLoadPage();
  for (const options of [{ onLine: false }, { storage: false }]) {
    const tab = openTab(options);
    assert.equal(await settled(loadPage(missing)()), "failed");
    assert.equal(tab.reloads, 0);
  }
});
