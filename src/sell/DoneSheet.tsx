import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { sharedPdf } from "../lib/api";
import { color, font } from "../theme";
import { Button, Chip, Field, Sheet } from "../ui";
import { printComprobante, savedPaper, savePaper, type Paper } from "./paper";
import { cents, chatUrl, isMobile, soles } from "./rules";
import type { Order } from "./types";

interface DoneSheetProps {
  order: Order;
  tell: (text: string) => void;
  onClose: () => void;
}

const STATE = {
  aceptado: "Aceptada por SUNAT",
  pendiente: "SUNAT todavía no responde. bria la enviará sola.",
  rechazado: "SUNAT la rechazó. La venta quedó hecha: hazle otra boleta en la web, en Ventas.",
};

/** What is left: the change, and the boleta by WhatsApp or on paper. */
export function DoneSheet({ order, tell, onClose }: DoneSheetProps) {
  const [phone, setPhone] = useState("");
  const [paper, setPaper] = useState<Paper>(80);
  const [printing, setPrinting] = useState(false);
  useEffect(() => void savedPaper().then(setPaper), []);
  const c = order.comprobante;
  const change = cents(order.change ?? "") ?? 0;
  const total = soles(cents(order.total) ?? 0);
  const link = c ? sharedPdf(c.share_token) : null;
  const name = order.document_type === "factura" ? "factura" : "boleta";

  async function print() {
    if (!c) return;
    setPrinting(true);
    try {
      await printComprobante(c.id, paper);
    } catch (e) {
      tell((e as Error).message);
    }
    setPrinting(false);
  }

  return (
    <Sheet
      title={change > 0 ? `Vuelto ${soles(change)}` : "Cobrado"}
      text={change > 0 ? `De ${soles(cents(order.amount_received ?? "") ?? 0)}. La venta fue de ${total}.` : total}
      onClose={onClose}
      footer={<Button label="Nueva venta" onPress={onClose} />}
    >
      <View style={styles.box}>
        <Text style={styles.number}>{c ? `${name === "factura" ? "Factura" : "Boleta"} ${c.number}` : `Nota de venta ${order.document_number}`}</Text>
        <Text style={[styles.soft, c?.status === "rechazado" && { color: color.danger }]}>{c ? STATE[c.status] : "Para tu control: no es comprobante de pago."}</Text>
        {c?.environment === "beta" && <Text style={styles.soft}>Es una prueba: no tiene valor.</Text>}
      </View>
      {c && c.status !== "rechazado" && (
        <>
          {link && (
            <View style={{ gap: 10 }}>
              <Field label="Celular del cliente (opcional)" value={phone} onChangeText={(t) => setPhone(t.replace(/\D/g, "").slice(0, 9))} keyboardType="phone-pad" />
              <Button
                kind="quiet"
                label="Enviar por WhatsApp"
                disabled={Boolean(phone) && !isMobile(phone)}
                onPress={() => void Linking.openURL(chatUrl(phone, `Hola, ¡gracias por tu compra! Te enviamos tu comprobante electrónico: ${name} ${c.number} por ${total}.\n${link}`)).catch(() => tell("No se pudo abrir WhatsApp."))}
              />
            </View>
          )}
          <View style={{ gap: 10 }}>
            <Button kind="quiet" label="Imprimir" busy={printing} onPress={() => void print()} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={styles.soft}>Papel de</Text>
              {([80, 58] as const).map((w) => <Chip key={w} label={`${w} mm`} on={paper === w} onPress={() => { setPaper(w); void savePaper(w); }} />)}
            </View>
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  box: { gap: 4, borderRadius: 20, backgroundColor: color.paper, padding: 16 },
  number: { color: color.text, fontFamily: font.strong, fontSize: 18 },
  soft: { color: color.soft, fontFamily: font.text, fontSize: 15, lineHeight: 21 },
});
