import { Calculator, House, PackagePlus, ReceiptText, ScanBarcode, type LucideIcon } from "lucide-react-native";

export interface Section {
  id: "vender" | "emitir" | "hoy" | "llego" | "cierre";
  /** Under its drop: one or two short words. */
  label: string;
  title: string;
  text: string;
  icon: LucideIcon;
}

/** In the order of the arc and of the swipe: what she does most sits next to «Hoy», in the middle. */
export const SECTIONS: Section[] = [
  { id: "vender", label: "Vender", title: "Vender", text: "Escanea o busca, y cobra.", icon: ScanBarcode },
  { id: "emitir", label: "Emitir", title: "Emitir", text: "Dicta la venta y sale la boleta o factura.", icon: ReceiptText },
  { id: "hoy", label: "Hoy", title: "Hoy", text: "Cómo va tu día y qué falta hacer.", icon: House },
  { id: "llego", label: "Mercadería", title: "Llegó mercadería", text: "Di qué llegó y cuánto te costó.", icon: PackagePlus },
  { id: "cierre", label: "Cierre", title: "Cierre del día", text: "Cuenta el efectivo y mira si cuadra.", icon: Calculator },
];

export const HOME = SECTIONS.findIndex((s) => s.id === "hoy");
