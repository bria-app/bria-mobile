import assert from "node:assert/strict";
import { test } from "node:test";
import { described, fromTemplate, known, layoutOf, moved, optionsOf, planOf, same, toggled, usedIn } from "./layout";
import type { Category, KindField } from "../intake/types";

const field = (key: string, label: string, more: Partial<KindField> = {}): KindField => ({ key, label, type: "text", options: [], required: false, everywhere: false, ...more });
const size = field("talla", "Talla", { type: "select", options: ["S", "M"], required: true });
const season = field("temporada", "Temporada", { everywhere: true });
const kinds: Category[] = [{ id: "1", name: "Polo", fields: [season, size] }, { id: "2", name: "Jean", fields: [season, size, field("corte", "Corte")] }];

test("the fields of the shop, once, and who uses them", () => {
  assert.deepEqual(known(kinds, [season]).map((f) => f.key), ["temporada", "talla", "corte"]);
  assert.deepEqual(usedIn(kinds, "talla"), ["Polo", "Jean"]);
  assert.ok(same("Tipo de Cuéllo ", "tipo de cuello") && !same("Tela", "Talla"));
});

test("a suggested kind reuses what the shop has", () => {
  const plans = fromTemplate({ id: "blusa", name: "Blusa", fields: ["Talla", "Tela"] }, kinds, [season]);
  assert.deepEqual(plans.map((p) => [p.key, p.label, p.type, p.everywhere]), [["temporada", "Temporada", "text", true], ["talla", "Talla", "select", false], [null, "Tela", "text", false]]);
  assert.deepEqual(layoutOf(" Blusa ", plans.slice(1)), { name: "Blusa", layout: [
    { key: "talla", label: "Talla", type: "select", options: ["S", "M"], required: true },
    { key: null, label: "Tela", type: "text", options: [], required: false },
  ] });
});

test("moving, options and how a field reads", () => {
  assert.deepEqual([moved([1, 2, 3], 2, 0), moved([1, 2, 3], 0, 1), moved([1, 2], 0, -1), moved([1, 2], 1, 2)], [[3, 1, 2], [2, 1, 3], [1, 2], [1, 2]]);
  assert.deepEqual(optionsOf("S, M,, m ;L\nXL"), ["S", "M", "L", "XL"]);
  assert.equal(described(planOf(size)), "Lista para elegir: S, M · Obligatorio");
  assert.equal(described(planOf(season)), "Texto · En todas las prendas");
});

test("who saves also counts", () => {
  assert.deepEqual(toggled([], "save_stock").sort(), ["save_stock", "take_stock"]);
  assert.deepEqual(toggled(["take_stock", "save_stock", "see_costs"], "take_stock"), ["see_costs"]);
  assert.deepEqual(toggled(["take_stock", "save_stock"], "save_stock"), ["take_stock"]);
});
