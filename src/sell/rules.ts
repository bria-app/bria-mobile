import type { Client, Doc, Line, Method, Paying, Product } from "./types";

/** «60», «60.5», «S/ 60,50» → céntimos; empty or not an amount → null. */
export function cents(text: string): number | null {
  const clean = text.replace(/s\/\.?/i, "").trim().replace(",", ".");
  return /^\d{1,7}(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null;
}
export const amount = (c: number) => (c / 100).toFixed(2);
export const soles = (c: number) => `S/ ${amount(c).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

export const lineTotal = (l: Line) => l.quantity * l.price - l.discount;
export const totalOf = (lines: Line[]) => lines.reduce((sum, l) => sum + lineTotal(l), 0);
export const unitsOf = (lines: Line[]) => lines.reduce((sum, l) => sum + l.quantity, 0);

/** One more of it, or as many as said. Null when there are not enough. */
export function added(lines: Line[], product: Product, quantity = 1, price?: number): Line[] | null {
  const has = lines.find((l) => l.product.id === product.id);
  const next = (has?.quantity ?? 0) + quantity;
  if (next > product.stock_on_hand) return null;
  if (has) return lines.map((l) => (l === has ? { ...l, product, quantity: next, price: price ?? l.price } : l));
  return [...lines, { product, quantity, price: price ?? cents(product.unit_price) ?? 0, discount: 0 }];
}

/** The parts of the payment, and what of it is cash. */
export function split(total: number, p: Paying): { parts: { method: Method; amount: number }[]; cash: number } {
  const other = p.second ? (cents(p.second.amount) ?? 0) : 0;
  const parts = [{ method: p.method, amount: total - other }, ...(p.second ? [{ method: p.second.method, amount: other }] : [])];
  return { parts, cash: parts.find((x) => x.method === "efectivo")?.amount ?? 0 };
}

/** The bills that make sense for that amount: S/ 115 → 120, 150, 200. */
export const bills = (cash: number): number[] =>
  cash > 0 ? [...new Set([1000, 2000, 5000, 10000, 20000].map((b) => Math.ceil(cash / b) * b))].filter((b) => b > cash).sort((a, b) => a - b).slice(0, 3) : [];

const WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
export function isRuc(n: string): boolean {
  if (!/^(10|15|17|20)\d{9}$/.test(n)) return false;
  const check = 11 - (WEIGHTS.reduce((sum, w, i) => sum + w * Number(n[i]), 0) % 11);
  return (check === 10 ? 0 : check === 11 ? 1 : check) === Number(n[10]);
}
export const isDni = (n: string) => /^\d{8}$/.test(n);

/** From here a boleta names the customer. */
const NAMED = 70000;

/** What stops charging, in her words, or null. */
export function problemOf(lines: Line[], doc: Doc, client: Client, paying: Paying): string | null {
  const total = totalOf(lines);
  if (!lines.length) return "Agrega al menos una prenda.";
  if (lines.some((l) => lineTotal(l) <= 0)) return "Revisa los precios y descuentos: hay una prenda en cero.";
  const { number, name } = client;
  if (doc === "factura") {
    if (!isRuc(number)) return number ? "Ese RUC no es válido. Revisa los dígitos." : "La factura lleva el RUC del cliente.";
    if (!name.trim()) return "Escribe la razón social del cliente.";
  } else if (number.length === 11 && doc === "boleta") return "Con RUC se hace factura. Cambia el comprobante.";
  else if (number && !isDni(number) && !isRuc(number)) return "El DNI tiene 8 dígitos.";
  else if (doc === "boleta" && total >= NAMED && !(number && name.trim())) return "Desde S/ 700, la boleta lleva el DNI y el nombre del cliente.";
  const { parts, cash } = split(total, paying);
  if (paying.second && (cents(paying.second.amount) === null || parts.some((p) => p.amount <= 0))) return "Escribe cuánto pagó de la otra forma: más de cero y menos que el total.";
  if (cash > 0 && paying.received.trim()) {
    const given = cents(paying.received);
    if (given === null) return "Revisa con cuánto te pagó.";
    if (given < cash) return `Faltan ${soles(cash - given)}.`;
  }
  return null;
}

/** To WhatsApp, with the number when there is one. */
export function chatUrl(phone: string, text: string): string {
  return `https://wa.me/${phone ? `51${phone}` : ""}?text=${encodeURIComponent(text)}`;
}
export const isMobile = (phone: string) => /^9\d{8}$/.test(phone);
