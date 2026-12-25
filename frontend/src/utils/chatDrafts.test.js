import assert from "node:assert/strict";
import test from "node:test";
import { claimDrafts, clearChatDrafts, readChatDraft, readFormDraft, writeChatDraft, writeFormDraft } from "./chatDrafts.js";

function openTab() {
  // Object.keys lists the stored entries, as it does on a real Storage; its methods are not listed.
  globalThis.sessionStorage = Object.create({
    getItem(key) { return this[key] ?? null; },
    setItem(key, value) { this[key] = String(value); },
    removeItem(key) { delete this[key]; },
  });
}

test("a form interrupted by an ended session comes back once the same person signs in", () => {
  openTab();
  claimDrafts(5);
  writeFormDraft("requestForm", { title: "Garden wall" });
  writeChatDraft("THREAD-1", "Hello");
  claimDrafts(5);
  assert.deepEqual(readFormDraft("requestForm"), { title: "Garden wall" });
  assert.equal(readChatDraft("THREAD-1"), "Hello");
  assert.equal(readFormDraft("complaintForm"), null);
});

test("another account signing in on the same tab, or signing out, never sees them", () => {
  openTab();
  claimDrafts(5);
  writeFormDraft("requestForm", { title: "Garden wall" });
  writeChatDraft("THREAD-1", "Hello");
  claimDrafts(6);
  assert.equal(readFormDraft("requestForm"), null);
  assert.equal(readChatDraft("THREAD-1"), "");
  writeFormDraft("requestForm", { title: "Annex" });
  clearChatDrafts();
  assert.equal(readFormDraft("requestForm"), null);
});
