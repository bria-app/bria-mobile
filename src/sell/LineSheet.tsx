import { useState } from "react";
import { Text, View } from "react-native";
import { color, font } from "../theme";
import { Button, Chip, Field, Sheet } from "../ui";
import { amount, cents, soles } from "./rules";
import type { Line } from "./types";

interface LineSheetProps {
  line: Line;
  onSave: (patch: Partial<Pick<Line, "quantity" | "price" | "discount">>) => void;
  onClose: () => void;
}

/** The bargain: another price for this sale, or so much off. The inventory keeps its own. */
export function LineSheet({ line, onSave, onClose }: LineSheetProps) {
  const [price, setPrice] = useState(amount(line.price));
  const [off, setOff] = useState(line.discount ? amount(line.discount) : "");
  const each = cents(price);
  const less = off.trim() ? cents(off) : 0;
  const gross = (each ?? 0) * line.quantity;
  const wrong = !each ? "Escribe el precio." : less === null ? "Revisa el descuento." : less >= gross ? "El descuento es más que el precio." : "";
  return (
    <Sheet
      title={line.product.name}
      onClose={onClose}
      footer={<>
        {wrong ? <Text accessibilityRole="alert" style={{ color: color.danger, fontFamily: font.strong, fontSize: 15 }}>{wrong}</Text> : null}
        <Button label={wrong ? "Listo" : `Listo: ${soles(gross - (less ?? 0))}`} disabled={Boolean(wrong)} onPress={() => onSave({ price: each ?? 0, discount: less ?? 0 })} />
        <Button kind="danger" label="Quitar de la venta" onPress={() => onSave({ quantity: 0 })} />
      </>}
    >
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Precio de cada una" value={price} onChangeText={setPrice} keyboardType="decimal-pad" selectTextOnFocus /></View>
        <View style={{ flex: 1 }}><Field label="Descuento en total" placeholder="0.00" value={off} onChangeText={setOff} keyboardType="decimal-pad" selectTextOnFocus /></View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[5, 10, 20].map((n) => <Chip key={n} label={`${n} % menos`} onPress={() => setOff(amount(Math.round((gross * n) / 100)))} />)}
      </View>
    </Sheet>
  );
}
