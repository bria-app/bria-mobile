import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../lib/api";
import { color, font } from "../theme";
import { Button, Chip, Sheet } from "../ui";
import { garments, soles } from "./rules";
import type { IntakeState, Item, List, Supplier } from "./types";

interface ReviewSheetProps {
  list: List;
  state: IntakeState;
  onEdit: (item: Item) => void;
  onSupplier: (id: string | null) => void;
  onFinish: (how: "save" | "send") => Promise<number | undefined>;
  onDiscard: () => Promise<unknown>;
  onClose: () => void;
}

/** Everything that is about to enter the inventory, before it does. */
export function ReviewSheet({ list, state, onEdit, onSupplier, onFinish, onDiscard, onClose }: ReviewSheetProps) {
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  useEffect(() => {
    if (state.can_see_suppliers) api.get<Supplier[]>("/suppliers").then(setSuppliers, () => {});
  }, [state.can_see_suppliers]);

  const unfinished = list.items.filter((i) => i.missing.length || !(i.name || i.product_id)).length;
  const noPrice = list.items.filter((i) => !i.product_id && !i.unit_price).length;
  async function finish() {
    setBusy(true);
    const done = await onFinish(state.can_save ? "save" : "send");
    setBusy(false);
    if (done !== undefined) onClose();
  }

  return (
    <Sheet
      title={garments(list.units)}
      text={list.status === "waiting" ? `Las contó ${list.by}. Se suman a lo que ya tienes.` : "Se suman a lo que ya tienes en tu inventario."}
      onClose={onClose}
      footer={<>
        {unfinished > 0 && <Text style={styles.warn}>{unfinished === 1 ? "A una prenda le faltan datos." : `A ${unfinished} prendas les faltan datos.`}</Text>}
        {unfinished === 0 && noPrice > 0 && <Text style={styles.warn}>{noPrice === 1 ? "Una prenda no tiene precio de venta." : `${noPrice} prendas no tienen precio de venta.`}</Text>}
        <Button label={state.can_save ? "Guardar en el inventario" : "Enviar a revisar"} busy={busy} disabled={!list.items.length || unfinished > 0} onPress={() => void finish()} />
        <Button kind="danger" label={sure ? "Sí, borrar toda la lista" : "Borrar la lista"} disabled={busy} onPress={() => (sure ? void onDiscard().then((ok) => ok && onClose()) : setSure(true))} />
      </>}
    >
      {suppliers.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>¿De qué proveedor?</Text>
          <View style={styles.chips}>
            {suppliers.slice(0, 20).map((s) => <Chip key={s.id} label={s.business_name} on={s.id === list.supplier_id} onPress={() => onSupplier(s.id === list.supplier_id ? null : s.id)} />)}
          </View>
        </View>
      )}
      <View>{list.items.map((item) => <Row key={item.id} item={item} onPress={() => onEdit(item)} />)}</View>
    </Sheet>
  );
}

export function Row({ item, on = false, onPress }: { item: Item; on?: boolean; onPress: () => void }) {
  const detail = item.missing.length ? `Falta: ${item.missing.join(", ")}` : item.product_id ? "Se suma a la que ya tienes" : item.unit_price ? `Venta ${soles(item.unit_price)}` : "Sin precio de venta";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${item.quantity} ${item.full_name || "sin nombre"}. ${detail}`} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={[styles.units, on && { backgroundColor: color.amber }]}><Text adjustsFontSizeToFit numberOfLines={1} style={styles.unitsText}>{item.quantity}</Text></View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={styles.name}>{item.full_name || "Sin nombre"}</Text>
        <Text style={[styles.detail, item.missing.length > 0 && { color: color.danger }]}>{detail}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { color: color.soft, fontFamily: font.strong, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  warn: { color: color.accentText, fontFamily: font.strong, fontSize: 15, textAlign: "center" },
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 9 },
  units: { width: 46, height: 46, borderRadius: 16, backgroundColor: color.line, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  unitsText: { color: color.ink, fontFamily: font.display, fontSize: 18 },
  name: { color: color.text, fontFamily: font.strong, fontSize: 16, lineHeight: 21 },
  detail: { color: color.soft, fontFamily: font.text, fontSize: 14, marginTop: 1 },
});
