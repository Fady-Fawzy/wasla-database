import test from "node:test";
import assert from "node:assert/strict";
import { matchesSearch } from "./textSearch.js";

test("finds every word in any order, ignoring capitals", () => {
  assert.equal(matchesSearch("PP-110 · uPVC drain pipe 110 mm", "PIPE 110 upvc"), true);
  assert.equal(matchesSearch("PP-110 · uPVC drain pipe 110 mm", "pipe 160"), false);
});

test("× and ² can be typed as x and 2", () => {
  assert.equal(matchesSearch("Porcelain floor tile 60×60 cm", "60x60"), true);
  assert.equal(matchesSearch("Copper building wire 2.5 mm²", "2.5 mm2"), true);
});

test("an empty search matches everything", () => {
  assert.equal(matchesSearch("Washed sand", "  "), true);
});
