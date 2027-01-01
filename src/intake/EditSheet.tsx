import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { color, font } from "../theme";
import { Button, Chip, Field, Sheet } from "../ui";
import { fieldsOf, money } from "./rules";
import type { IntakeState, Item, KindField, Value } from "./types";

interface EditSheetProps {
  item: Item;
  state: IntakeState;
  onSave: (item: Item) => Promise<unknown>;
  onRemove: () => void;
  onAddField: (categoryId: string, label: string) => Promise<unknown>;
  onClose: () => void;
}

export function EditSheet({ item, state, onSave, onRemove, onAddField, onClose }: EditSheetProps) {
  const [name, setName] = useState(item.name);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [price, setPrice] = useState(item.unit_price ?? "");
  const [cost, setCost] = useState(item.unit_cost ?? "");
  const [code, setCode] = useState(item.barcode ?? "");
  const [category, setCategory] = useState(item.category_id);
  const [values, setValues] = useState<Record<string, Value>>(item.attributes);
  const [extra, setExtra] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fields = fieldsOf(state.categories, state.fields, category);
  const isNew = !item.product_id;

  const units = /^\d{1,5}$/.test(quantity.trim()) ? Number(quantity) : 0;
  const [sells, costs] = [money(price), money(cost)];
  const wrong = units < 1 ? "Escribe cuántas son." : sells === undefined || costs === undefined ? "Revisa los montos: por ejemplo, 60 o 60.50." : isNew && !name.trim() ? "Escribe qué prenda es." : "";

  async function save() {
    setBusy(true);
    const done = await onSave({ ...item, name: name.trim(), quantity: units, unit_price: sells ?? null, unit_cost: costs ?? null, barcode: code.trim() || null, category_id: category, attributes: values });
    setBusy(false);
    if (done) onClose();
  }
  async function add() {
    if (!category || !extra?.trim()) return;
    if (await onAddField(category, extra.trim())) setExtra(null);
  }

  return (
    <Sheet
      title={isNew ? "Editar prenda" : item.name}
      onClose={onClose}
      footer={<>
        {wrong ? <Text accessibilityRole="alert" style={styles.wrong}>{wrong}</Text> : null}
        <Button label="Listo" busy={busy} disabled={Boolean(wrong)} onPress={() => void save()} />
        <Button kind="danger" label="Quitar de la lista" onPress={() => { onRemove(); onClose(); }} />
      </>}
    >
      {isNew && <Field label="Prenda" value={name} onChangeText={setName} maxLength={200} />}
      <View style={styles.row}>
        <View style={styles.cell}><Field label="Cantidad" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" selectTextOnFocus /></View>
        {isNew && <View style={styles.cell}><Field label="Venta S/" value={price} onChangeText={setPrice} keyboardType="decimal-pad" selectTextOnFocus /></View>}
        {state.can_see_costs && <View style={styles.cell}><Field label="Costo S/" value={cost} onChangeText={setCost} keyboardType="decimal-pad" selectTextOnFocus /></View>}
      </View>
      {isNew && state.categories.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Tipo de prenda</Text>
          <View style={styles.chips}>
            {state.categories.map((c) => <Chip key={c.id} label={c.name} on={c.id === category} onPress={() => setCategory(c.id === category ? null : c.id)} />)}
          </View>
        </View>
      )}
      {isNew && fields.map((f) => <FieldInput key={f.key} field={f} value={values[f.key]} onChange={(v) => setValues({ ...values, [f.key]: v })} />)}
      {isNew && state.can_manage && category && (extra === null
        ? <View style={styles.chips}><Chip empty label="+ Agregar un dato" onPress={() => setExtra("")} /></View>
        : <View style={{ gap: 8 }}>
            <Field autoFocus label="Nuevo dato para este tipo de prenda" placeholder="Por ejemplo: tipo de cuello" value={extra} onChangeText={setExtra} maxLength={60} onSubmitEditing={() => void add()} />
            <Button kind="quiet" label="Agregar" disabled={!extra.trim()} onPress={() => void add()} />
          </View>)}
      {isNew && <Field label="Código de barras (opcional)" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={64} />}
    </Sheet>
  );
}

function FieldInput({ field, value, onChange }: { field: KindField; value: Value | undefined; onChange: (v: Value) => void }) {
  const label = field.required ? `${field.label} *` : field.label;
  const choices: [string, Value][] = field.type === "boolean" ? [["Sí", true], ["No", false]] : field.options.map((o) => [o, o]);
  if (choices.length) {
    return (
      <View style={{ gap: 8 }}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.chips}>
          {choices.map(([text, v]) => <Chip key={text} label={text} on={value === v} onPress={() => onChange(value === v ? null : v)} />)}
        </View>
      </View>
    );
  }
  const numeric = field.type === "number" || field.type === "currency";
  return <Field label={label} value={value == null ? "" : String(value)} onChangeText={onChange} keyboardType={numeric ? "decimal-pad" : "default"} placeholder={field.type === "date" ? "31/12/2027" : undefined} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10 },
  cell: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: { color: color.soft, fontFamily: font.strong, fontSize: 14 },
  wrong: { color: color.danger, fontFamily: font.strong, fontSize: 15 },
});
