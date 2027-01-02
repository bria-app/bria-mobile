import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { api } from "../lib/api";
import { color, font } from "../theme";
import { Button, Chip, Field, Sheet } from "../ui";
import { amount, bills, cents, isDni, isRuc, soles, split } from "./rules";
import { METHODS, type Doc } from "./types";
import type { Sale } from "./useSale";

const DOCS: { id: Doc; name: string }[] = [{ id: "boleta", name: "Boleta" }, { id: "factura", name: "Factura" }, { id: "nota_venta", name: "Nota de venta" }];

interface ChargeSheetProps {
  sale: Sale;
  onClose: () => void;
  onCharged: () => void;
}

/** How she pays and what she takes: one button does both. */
export function ChargeSheet({ sale, onClose, onCharged }: ChargeSheetProps) {
  const { total, doc, client, paying, setPaying, real, problem } = sale;
  const [pin, setPin] = useState("");
  const [tried, setTried] = useState(false);
  const [who, setWho] = useState(Boolean(client.number || client.name));
  const factura = doc === "factura";
  const found = useClientName(sale);
  const { parts, cash } = split(total, paying);
  const given = cents(paying.received);
  const missing = problem ?? (real && pin.length < 4 ? "Escribe tu clave de emisión." : null);

  async function charge() {
    setTried(true);
    if (missing) return;
    const done = await sale.charge(pin);
    setPin("");
    if (done) onCharged();
  }

  return (
    <Sheet
      title={soles(total)}
      onClose={onClose}
      footer={<>
        {tried && missing ? <Text accessibilityRole="alert" style={styles.wrong}>{missing}</Text> : null}
        <Button label={doc === "nota_venta" ? "Cobrar" : `Cobrar y hacer la ${doc}`} busy={sale.busy} onPress={() => void charge()} />
      </>}
    >
      <Group label="¿Cómo paga?">
        {METHODS.map((m) => <Chip key={m.id} label={m.name} on={paying.method === m.id} onPress={() => setPaying({ ...paying, method: m.id, second: paying.second?.method === m.id ? null : paying.second })} />)}
        {!paying.second && <Chip empty label="+ De dos formas" onPress={() => setPaying({ ...paying, second: { method: paying.method === "efectivo" ? "yape" : "efectivo", amount: "" } })} />}
      </Group>
      {paying.second && (
        <View style={styles.box}>
          <Text style={styles.soft}>{soles(Math.max(0, parts[0]!.amount))} con {METHODS.find((m) => m.id === paying.method)!.said} y el resto con:</Text>
          <View style={styles.chips}>
            {METHODS.filter((m) => m.id !== paying.method).map((m) => <Chip key={m.id} label={m.name} on={paying.second?.method === m.id} onPress={() => setPaying({ ...paying, second: { ...paying.second!, method: m.id } })} />)}
          </View>
          <Field label={`Cuánto con ${METHODS.find((m) => m.id === paying.second?.method)!.said}`} placeholder="0.00" value={paying.second.amount} onChangeText={(t) => setPaying({ ...paying, second: { ...paying.second!, amount: t } })} keyboardType="decimal-pad" />
          <Chip label="Pagó de una sola forma" onPress={() => setPaying({ ...paying, second: null })} />
        </View>
      )}
      {cash > 0 && (
        <View style={{ gap: 8 }}>
          <Field label="¿Con cuánto te pagó? (opcional)" placeholder={`Exacto: ${amount(cash)}`} value={paying.received} onChangeText={(received) => setPaying({ ...paying, received })} keyboardType="decimal-pad" selectTextOnFocus />
          <View style={styles.chips}>{bills(cash).map((b) => <Chip key={b} label={soles(b)} on={given === b} onPress={() => setPaying({ ...paying, received: given === b ? "" : amount(b) })} />)}</View>
          {given !== null && given >= cash && <Text style={styles.change}>Vuelto {soles(given - cash)}</Text>}
        </View>
      )}

      <Group label="¿Qué le das?">
        {DOCS.map((d) => <Chip key={d.id} label={d.name} on={doc === d.id} onPress={sale.noIssue && d.id !== "nota_venta" ? undefined : () => { sale.setDoc(d.id); if (d.id === "factura") setWho(true); }} />)}
      </Group>
      <Text style={[styles.soft, real && { color: color.text, fontFamily: font.strong }]}>
        {sale.noIssue ?? (doc === "nota_venta" ? "Es para tu control: no es comprobante de pago." : real ? `Es real: la ${doc} se registra en SUNAT.` : sale.setup ? `Modo prueba: la ${doc} no tiene valor. La venta sí cuenta.` : "Conectando con SUNAT…")}
      </Text>

      {who || factura ? (
        <View style={{ gap: 12 }}>
          <Field label={factura ? "RUC" : "DNI"} value={client.number} onChangeText={(t) => sale.setClient({ ...client, number: t.replace(/\D/g, "").slice(0, factura ? 11 : 8) })} keyboardType="number-pad" />
          <Field label={factura ? "Razón social" : "Nombre y apellidos"} value={client.name} onChangeText={(name) => sale.setClient({ ...client, name })} maxLength={250} />
          {found ? <Text style={styles.soft}>{found}</Text> : null}
          {factura && <Field label="Dirección (opcional)" value={client.address} onChangeText={(address) => sale.setClient({ ...client, address })} maxLength={250} />}
        </View>
      ) : <View style={styles.chips}><Chip empty label="+ Poner DNI y nombre" onPress={() => setWho(true)} /></View>}

      {real && <Field label="Tu clave de emisión" value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" secureTextEntry autoComplete="off" />}
    </Sheet>
  );
}

/** With the whole DNI or RUC, the name comes by itself. */
function useClientName(sale: Sale): string {
  const [message, setMessage] = useState<{ of: string; text: string } | null>(null);
  const { client, setClient, setup, noIssue } = sale;
  const latest = useRef({ client, setClient });
  useEffect(() => {
    latest.current = { client, setClient };
  });
  const number = client.number;
  const ready = Boolean(setup?.client_lookup) && !noIssue && (isDni(number) || isRuc(number));
  useEffect(() => {
    if (!ready || latest.current.client.name.trim()) return;
    let current = true;
    setMessage({ of: number, text: "Buscando el nombre…" });
    api.get<{ name: string; address: string; warning: string }>(`/electronic-documents/clients/${number}`).then(
      (found) => {
        if (!current) return;
        const { client: now, setClient: set } = latest.current;
        if (!now.name.trim()) set({ ...now, name: found.name, address: found.address || now.address });
        setMessage({ of: number, text: found.warning });
      },
      () => current && setMessage({ of: number, text: "No encontré el nombre. Escríbelo tú." }),
    );
    return () => {
      current = false;
    };
  }, [ready, number]);
  return message?.of === number ? message.text : "";
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={{ gap: 8 }}><Text style={styles.label}>{label}</Text><View style={styles.chips}>{children}</View></View>;
}

const styles = StyleSheet.create({
  label: { color: color.soft, fontFamily: font.strong, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  box: { gap: 10, borderRadius: 20, backgroundColor: color.paper, padding: 14, alignItems: "stretch" },
  soft: { color: color.soft, fontFamily: font.text, fontSize: 15, lineHeight: 21 },
  change: { color: color.text, fontFamily: font.display, fontSize: 25, letterSpacing: -0.5 },
  wrong: { color: color.danger, fontFamily: font.strong, fontSize: 15 },
});
