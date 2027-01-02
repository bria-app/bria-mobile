import assert from "node:assert/strict";
import { test } from "node:test";
import { gaze, isEmail, weak } from "./rules";

test("who she is and a good password", () => {
  assert.ok(isEmail(" rosa@tienda.pe ") && !isEmail("rosa") && !isEmail("rosa@tienda"));
  assert.match(weak("abc1") ?? "", /8/);
  assert.match(weak("solamente") ?? "", /números/);
  assert.equal(weak("polo1234"), null);
  assert.deepEqual([gaze(0), gaze(11), gaze(200)], [-1, 0, 1]);
});
