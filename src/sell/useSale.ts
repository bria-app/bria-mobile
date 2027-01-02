import { useCallback, useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { randomUUID } from "expo-crypto";
import { seen, type Seen } from "../intake/rules";
import { api, ApiError } from "../lib/api";
import { added, amount, cents, problemOf, split, totalOf } from "./rules";
import type { Client, Doc, Line, Order, Paying, Product, Setup } from "./types";

const buzz = (kind: Haptics.NotificationFeedbackType) => void Haptics.notificationAsync(kind).catch(() => {});
const NOBODY: Client = { number: "", name: "", address: "" };
const CASH: Paying = { method: "efectivo", second: null, received: "" };

interface Dictation {
  transcript: string;
  document_type: "boleta" | "factura";
  client_doc_number: string;
  client_name: string;
  client_address: string;
  lines: { description: string; quantity: string; unit_price: string; product: { id: string } | null }[];
  payment?: string;
  doubts: string[];
}

/** The sale being made. Nothing leaves the phone until she charges. */
export function useSale(tell: (text: string) => void) {
  const [lines, setLines] = useState<Line[]>([]);
  const [doc, setDoc] = useState<Doc>("boleta");
  const [client, setClient] = useState<Client>(NOBODY);
  const [paying, setPaying] = useState<Paying>(CASH);
  const [setup, setSetup] = useState<Setup | null>(null);
  /** Why there are no boletas here: a seller without the permission, or the shop cannot issue. */
  const [noIssue, setNoIssue] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [done, setDone] = useState<Order | null>(null);
  const last = useRef<Seen | null>(null);
  const attempt = useRef({ body: "", id: "" });
  const now = useRef(lines);
  useEffect(() => {
    now.current = lines;
  }, [lines]);

  const prepare = useCallback(async () => {
    try {
      const got = await api.get<Setup>("/electronic-documents/setup");
      setSetup(got);
      setNoIssue(got.problem);
      if (got.problem) setDoc("nota_venta");
    } catch (e) {
      // Without internet it is asked again when she opens the payment.
      if (e instanceof ApiError && e.status === 403) {
        setNoIssue("Tu usuario no puede emitir boletas ni facturas. Pídele permiso al administrador.");
        setDoc("nota_venta");
      }
    }
  }, []);
  useEffect(() => void prepare(), [prepare]);

  const add = useCallback((product: Product, quantity = 1, price?: number): boolean => {
    const next = added(now.current, product, quantity, price);
    if (!next) {
      buzz(Haptics.NotificationFeedbackType.Warning);
      tell(product.stock_on_hand > 0 ? `Solo hay ${product.stock_on_hand} de «${product.name}».` : `«${product.name}» está agotado.`);
      return false;
    }
    now.current = next; // scanning fast: the next code must see this one
    setLines(next);
    buzz(Haptics.NotificationFeedbackType.Success);
    return true;
  }, [tell]);

  const find = useCallback(async (code: string) => {
    try {
      const product = await api.get<Product>(`/sales-orders/lookup?code=${encodeURIComponent(code)}`);
      if (product.is_active) add(product);
      else tell(`«${product.name}» está desactivado en tu inventario.`);
    } catch (e) {
      buzz(Haptics.NotificationFeedbackType.Error);
      tell((e as Error).message);
    }
  }, [add, tell]);

  const scan = useCallback((raw: string, typed = false) => {
    const read = seen(last.current, raw, Date.now());
    last.current = read.next;
    if (read.counts || typed) void find(raw);
  }, [find]);

  const change = useCallback((id: string, patch: Partial<Pick<Line, "quantity" | "price" | "discount">>) => {
    const line = now.current.find((l) => l.product.id === id);
    if (!line) return;
    const next = { ...line, ...patch };
    if (next.quantity > line.product.stock_on_hand) return tell(`Solo hay ${line.product.stock_on_hand} de «${line.product.name}».`);
    now.current = now.current.flatMap((l) => (l !== line ? [l] : next.quantity > 0 ? [next] : []));
    setLines(now.current);
  }, [tell]);

  /** «Un jean azul talla 30 y dos polos, con Yape». Only what is in the inventory gets in. */
  const say = useCallback(async (said: { uri?: string; text?: string }) => {
    setThinking(true);
    try {
      const heard = await api.say<Dictation>("/electronic-documents/dictation", said);
      const known = heard.lines.filter((l) => l.product);
      if (known.length) {
        const stock = new Map((await api.get<Product[]>("/sales-orders/catalog?limit=200")).map((p) => [p.id, p]));
        for (const l of known) {
          const product = stock.get(l.product!.id);
          const quantity = Number(l.quantity);
          if (product && Number.isInteger(quantity) && quantity > 0) add(product, quantity, cents(l.unit_price) ?? undefined);
        }
      }
      if (heard.client_doc_number || heard.client_name) {
        setClient({ number: heard.client_doc_number, name: heard.client_name, address: heard.client_address });
        if (heard.document_type === "factura") setDoc((d) => (d === "nota_venta" ? d : "factura"));
      }
      const method = heard.payment;
      if (method === "efectivo" || method === "yape" || method === "plin" || method === "tarjeta" || method === "transferencia") setPaying({ ...CASH, method });
      const lost = heard.lines.find((l) => !l.product);
      if (lost) tell(`No encontré «${lost.description}» en tu inventario. Búscala o escanéala.`);
      else if (!known.length) tell(heard.transcript ? "Dime qué prenda vendes. Por ejemplo: «un jean azul talla 30»." : "No te escuché bien. Inténtalo otra vez.");
    } catch (e) {
      tell((e as Error).message);
    } finally {
      setThinking(false);
    }
  }, [add, tell]);

  const clear = useCallback(() => {
    now.current = [];
    setLines([]);
    setClient(NOBODY);
    setPaying(CASH);
    setDoc(noIssue ? "nota_venta" : "boleta");
  }, [noIssue]);

  const total = totalOf(lines);
  const problem = problemOf(lines, doc, client, paying) ?? (doc !== "nota_venta" && !setup ? "Sin conexión con SUNAT por ahora. Revisa tu internet." : null);

  /** True when it was charged. */
  const charge = useCallback(async (pin: string): Promise<boolean> => {
    if (busy || problem) return false;
    const { parts, cash } = split(total, paying);
    const given = cash > 0 ? cents(paying.received) : null;
    const body = {
      items: lines.map((l) => ({ product_id: l.product.id, quantity: l.quantity, unit_price: amount(l.price), discount: amount(l.discount) })),
      document_type: doc,
      client_doc_type: !client.number ? "none" : client.number.length === 11 ? "ruc" : "dni",
      client_doc_number: client.number, client_name: client.name.trim(), client_address: doc === "factura" ? client.address.trim() : "",
      payment_method: paying.method, payments: parts.length > 1 ? parts.map((p) => ({ method: p.method, amount: amount(p.amount) })) : [],
      amount_received: given === null ? null : amount(given),
    };
    // The same sale again, after losing the signal, is never charged nor issued twice.
    const same = JSON.stringify(body);
    if (attempt.current.body !== same) attempt.current = { body: same, id: randomUUID() };
    setBusy(true);
    try {
      const order = await api.post<Order>("/sales-orders", {
        ...body, request_id: attempt.current.id, ...(doc !== "nota_venta" && setup ? { emit: { environment: setup.environment, pin } } : {}),
      });
      attempt.current = { body: "", id: "" };
      buzz(Haptics.NotificationFeedbackType.Success);
      setDone(order);
      clear();
      return true;
    } catch (e) {
      buzz(Haptics.NotificationFeedbackType.Error);
      tell((e as Error).message);
      if (e instanceof ApiError && e.status === 409) void prepare(); // the shop may have changed between test and real
      return false;
    } finally {
      setBusy(false);
    }
  }, [busy, clear, client, doc, lines, paying, prepare, problem, setup, tell, total]);

  return {
    lines, total, doc, setDoc, client, setClient, paying, setPaying, setup, noIssue, prepare, problem, busy, thinking, done,
    real: setup?.environment === "produccion" && doc !== "nota_venta", closeDone: () => setDone(null), add, scan, change, say, clear, charge,
  };
}

export type Sale = ReturnType<typeof useSale>;
