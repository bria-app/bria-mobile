export type Method = "efectivo" | "yape" | "plin" | "tarjeta" | "transferencia";
export type Doc = "boleta" | "factura" | "nota_venta";

export const METHODS: { id: Method; name: string; said: string }[] = [
  { id: "efectivo", name: "Efectivo", said: "efectivo" },
  { id: "yape", name: "Yape", said: "Yape" },
  { id: "plin", name: "Plin", said: "Plin" },
  { id: "tarjeta", name: "Tarjeta", said: "tarjeta" },
  { id: "transferencia", name: "Transferencia", said: "transferencia" },
];

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  unit_price: string;
  stock_on_hand: number;
  is_active: boolean;
}

/** Money is kept in céntimos: adding S/ 0.10 three times is exactly S/ 0.30. */
export interface Line {
  product: Product;
  quantity: number;
  price: number;
  discount: number;
}

export interface Client {
  number: string;
  name: string;
  address: string;
}

export interface Setup {
  environment: "beta" | "produccion";
  problem: string | null;
  dictation: boolean;
  client_lookup: boolean;
}

export interface Order {
  id: string;
  document_type: Doc;
  document_number: string;
  client_name: string;
  total: string;
  amount_received: string | null;
  change: string | null;
  comprobante: { id: string; number: string; environment: Setup["environment"]; status: "pendiente" | "aceptado" | "rechazado"; message: string; share_token: string } | null;
}

/** How she pays: the second way takes its part and the first one the rest. */
export interface Paying {
  method: Method;
  second: { method: Method; amount: string } | null;
  /** The bill she hands over, as typed. */
  received: string;
}
