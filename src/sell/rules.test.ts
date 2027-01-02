import assert from "node:assert/strict";
import { test } from "node:test";
import { added, bills, cents, chatUrl, isRuc, problemOf, soles, split, totalOf } from "./rules";
import type { Client, Paying, Product } from "./types";

const jean: Product = { id: "1", name: "Jean", sku: "J", barcode: null, unit_price: "90.00", stock_on_hand: 3, is_active: true };
const polo: Product = { ...jean, id: "2", name: "Polo", unit_price: "25.00" };
const nobody: Client = { number: "", name: "", address: "" };
const cash: Paying = { method: "efectivo", second: null, received: "" };

test("money never loses a céntimo", () => {
  assert.deepEqual([cents("60"), cents("S/ 60,5"), cents("0.10"), cents(""), cents("-3"), cents("1.234")], [6000, 6050, 10, null, null, null]);
  assert.equal(soles(123456789), "S/ 1,234,567.89");
});

test("adding stops at what there is", () => {
  const two = added(added([], jean) ?? [], jean) ?? [];
  assert.equal(two[0]?.quantity, 2);
  assert.equal(added(two, jean, 2), null);
  assert.equal(totalOf(added(two, polo, 1, 2000) ?? []), 20000);
});

test("two ways of paying and the bills", () => {
  const both: Paying = { method: "efectivo", second: { method: "yape", amount: "65" }, received: "100" };
  assert.deepEqual(split(11500, both), { parts: [{ method: "efectivo", amount: 5000 }, { method: "yape", amount: 6500 }], cash: 5000 });
  assert.equal(split(11500, { ...both, method: "yape", second: { method: "efectivo", amount: "15" } }).cash, 1500);
  assert.deepEqual([bills(11500), bills(5000), bills(0)], [[12000, 15000, 20000], [6000, 10000, 20000], []]);
});

test("what stops a sale", () => {
  const lines = added([], jean) ?? [];
  assert.equal(problemOf(lines, "boleta", nobody, cash), null);
  assert.match(problemOf([], "boleta", nobody, cash) ?? "", /prenda/);
  assert.match(problemOf(lines, "factura", nobody, cash) ?? "", /RUC/);
  assert.equal(problemOf(lines, "factura", { ...nobody, number: "20123456786", name: "SAC" }, cash), null);
  assert.match(problemOf(lines, "boleta", { ...nobody, number: "20123456786" }, cash) ?? "", /factura/);
  assert.match(problemOf([{ ...lines[0]!, quantity: 8 }], "boleta", nobody, cash) ?? "", /700/);
  assert.match(problemOf(lines, "boleta", nobody, { ...cash, received: "50" }) ?? "", /40\.00/);
  assert.match(problemOf(lines, "boleta", nobody, { ...cash, second: { method: "yape", amount: "90" } }) ?? "", /otra forma/);
  assert.match(problemOf([{ ...lines[0]!, discount: 9000 }], "boleta", nobody, cash) ?? "", /cero/);
  assert.ok(isRuc("20123456786") && !isRuc("20123456780"));
  assert.equal(chatUrl("987654321", "a b"), "https://wa.me/51987654321?text=a%20b");
});
