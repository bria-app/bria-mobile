import assert from "node:assert/strict";
import { test } from "node:test";
import { COUNT, DROP, ORB, dropAt, dropUnder, pageAfter, reachFor } from "./geometry";

const SCREENS = [320, 360, 393, 430, 800];

test("no drop touches the edge of the screen, another drop or the dot", () => {
  for (const width of SCREENS) {
    const reach = reachFor(width);
    const at = Array.from({ length: COUNT }, (_, i) => dropAt(i, 1, reach));
    at.forEach((a, i) => {
      assert.ok(Math.abs(a.x) + DROP <= width / 2, `edge ${width}`);
      assert.ok(Math.hypot(a.x, a.y) > ORB + DROP, `dot ${width}`);
      at.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > DROP * 2, `drops ${width}`));
    });
  }
});

test("the finger on a drop picks that drop, and on the dot none", () => {
  for (const width of SCREENS) {
    const reach = reachFor(width);
    for (let i = 0; i < COUNT; i++) assert.equal(dropUnder(dropAt(i, 1, reach).x, dropAt(i, 1, reach).y, reach), i);
    assert.equal(dropUnder(0, 0, reach), -1);
  }
});

test("a sideways drag moves one page at most and stops at the ends", () => {
  assert.equal(pageAfter(2, -120, 0, 390), 3);
  assert.equal(pageAfter(2, 120, 0, 390), 1);
  assert.equal(pageAfter(2, -30, 0, 390), 2);
  assert.equal(pageAfter(2, -30, -900, 390), 3);
  assert.equal(pageAfter(4, -300, -2000, 390), 4);
  assert.equal(pageAfter(0, 300, 2000, 390), 0);
});
