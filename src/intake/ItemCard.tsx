import { Pressable, StyleSheet, Text, View } from "react-native";
import { Minus, Plus } from "lucide-react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { color, font } from "../theme";
import { Chip } from "../ui";
import { shown, soles } from "./rules";
import type { Item, KindField } from "./types";

interface ItemCardProps {
  item: Item;
  fields: KindField[];
  costs: boolean;
  onQuantity: (quantity: number) => void;
  onEdit: () => void;
}

/** The garment in hand, big: what was understood, and what is still to be said. */
export function ItemCard({ item, fields, costs, onQuantity, onEdit }: ItemCardProps) {
  const isNew = !item.product_id;
  return (
    <Animated.View key={item.id} entering={FadeInDown.springify().damping(18)} layout={LinearTransition} style={styles.card}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${item.name}`} disabled={!isNew} onPress={onEdit} style={{ flex: 1, gap: 2 }}>
          <Text style={styles.state}>{isNew ? "Nueva" : "Ya la tienes"}</Text>
          <Text style={styles.name}>{item.name || "Sin nombre"}</Text>
        </Pressable>
        <View style={styles.count}>
          <Step label="Una menos" disabled={item.quantity <= 1} onPress={() => onQuantity(item.quantity - 1)}><Minus color={color.ink} size={20} /></Step>
          <Text accessibilityLabel={`Cantidad: ${item.quantity}`} adjustsFontSizeToFit numberOfLines={1} style={styles.number}>{item.quantity}</Text>
          <Step label="Una más" onPress={() => onQuantity(item.quantity + 1)}><Plus color={color.ink} size={20} /></Step>
        </View>
      </View>
      <View style={styles.chips}>
        {fields.map((f) => {
          const value = shown(f, item.attributes[f.key]);
          if (!value && !isNew) return null;
          return <Chip key={f.key} label={value || `${f.label}${f.required ? " *" : ""}`} empty={!value} onPress={isNew ? onEdit : undefined} />;
        })}
        {isNew && <Chip label={item.unit_price ? `Venta ${soles(item.unit_price)}` : "Precio de venta"} empty={!item.unit_price} onPress={onEdit} />}
        {costs && <Chip label={item.unit_cost ? `Costo ${soles(item.unit_cost)}` : "Costo"} empty={!item.unit_cost} onPress={onEdit} />}
      </View>
    </Animated.View>
  );
}

function Step({ label, disabled = false, onPress, children }: { label: string; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.step, (pressed || disabled) && { opacity: 0.4 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, padding: 18, gap: 14 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  state: { color: color.accentText, fontFamily: font.strong, fontSize: 13 },
  name: { color: color.text, fontFamily: font.display, fontSize: 25, lineHeight: 29, letterSpacing: -0.6 },
  count: { flexDirection: "row", alignItems: "center", borderRadius: 26, backgroundColor: color.paper, padding: 4 },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  number: { minWidth: 40, maxWidth: 62, textAlign: "center", color: color.text, fontFamily: font.display, fontSize: 25 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
