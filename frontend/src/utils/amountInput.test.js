import assert from "node:assert/strict";
import test from "node:test";
import { AMOUNT_PATTERN, plainAmount, westernDigits } from "./amountInput.js";

test("amounts typed with Arabic digits or grouped thousands become plain numbers", () => {
  assert.equal(westernDigits("١٥٠٠٠٫٥"), "15000.5");
  assert.equal(westernDigits("۱۲۳"), "123");
  assert.equal(plainAmount(" 1,250,000.50 "), "1250000.50");
  assert.equal(plainAmount("١٥٬٠٠٠"), "15000");
  assert.equal(plainAmount("15000"), "15000");
});

test("an unclear comma is refused, not guessed", () => {
  const accepts = (text) => new RegExp(`^(?:${AMOUNT_PATTERN})$`, "v").test(text);
  assert.equal(plainAmount("12,5"), "12,5");
  for (const good of ["15000", "15,000", "0.5", "1,250,000.50"]) assert.equal(accepts(good), true, good);
  for (const bad of ["12,5", "1.234", "-5", "abc", "1e5", ""]) assert.equal(accepts(bad), false, bad);
});
