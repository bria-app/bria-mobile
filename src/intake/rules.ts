import type { Category, Item, KindField, Value } from "./types";

/** Held still in front of a code, the camera reads it many times a second: that is one garment. */
export const SEEN_MS = 1200;

export interface Seen {
  code: string;
  at: number;
}

/** Whether it counts, and what to remember. It counts again only after leaving the camera. */
export function seen(last: Seen | null, code: string, now: number): { counts: boolean; next: Seen } {
  return { counts: !last || last.code !== code || now - last.at > SEEN_MS, next: { code, at: now } };
}

/** «60», «60.5» or «60,50» → «60.50»; empty is nothing, and `undefined` is not a price. */
export function money(text: string): string | null | undefined {
  const clean = text.replace(/s\/\.?/i, "").trim().replace(",", ".");
  if (!clean) return null;
  return /^\d{1,7}(\.\d{1,2})?$/.test(clean) ? Number(clean).toFixed(2) : undefined;
}

export const soles = (amount: string) => `S/ ${amount}`;

export function shown(field: KindField, value: Value | undefined): string {
  if (value === undefined || value === null || value === "") return "";
  return typeof value === "boolean" ? (value ? `${field.label}: sí` : `${field.label}: no`) : String(value);
}

export const fieldsOf = (categories: Category[], common: KindField[], id: string | null) => categories.find((c) => c.id === id)?.fields ?? common;

export const unitsOf = (items: Item[]) => items.reduce((sum, i) => sum + i.quantity, 0);
export const garments = (n: number) => (n === 1 ? "1 prenda" : `${n} prendas`);
