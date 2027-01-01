import assert from "node:assert/strict";
import { test } from "node:test";
import { money, seen } from "./rules";

test("a code held in front of the camera is one garment, and after leaving it is another", () => {
  let last = null as Parameters<typeof seen>[0];
  let count = 0;
  for (const at of [0, 50, 400, 1500, 2600, 3700, 6000]) {
    const now = seen(last, "775", at);
    count += Number(now.counts);
    last = now.next;
  }
  assert.equal(count, 2);
  assert.equal(seen(last, "776", 6010).counts, true);
});

test("a price is read as it is typed, never guessed", () => {
  assert.equal(money("60"), "60.00");
  assert.equal(money("S/ 60,5"), "60.50");
  assert.equal(money(""), null);
  for (const bad of ["60.555", "-3", "1.2.3", "abc", "99999999"]) assert.equal(money(bad), undefined);
});
