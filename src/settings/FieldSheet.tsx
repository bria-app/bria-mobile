import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { color, font } from "../theme";
import { Button, Chip, Field, Sheet, Toggle } from "../ui";
import type { KindField } from "../intake/types";
import { optionsOf, planOf, same, TYPES, type Plan } from "./layout";

interface FieldSheetProps {
  /** Null: a new one. */
  plan: Plan | null;
  /** The labels already in this kind of garment, without this one. */
  taken: string[];
  /** What the other kinds ask for and this one does not. */
  others: KindField[];
  /** The other kinds that share it. */
  shared: string[];
  onDone: (plan: Plan) => void;
  onRemove: () => void;
  onClose: () => void;
}

export function FieldSheet({ plan, taken, others, shared, onDone, onRemove, onClose }: FieldSheetProps) {
  const [label, setLabel] = useState(plan?.label ?? "");
  const [type, setType] = useState(plan?.type ?? "text");
  const [options, setOptions] = useState(plan?.options.join(", ") ?? "");
  const [required, setRequired] = useState(plan?.required ?? false);
  const list = optionsOf(options);
  // What is already written fits a text or a list; the other kinds of field stay as they were born.
  const fits = !plan?.key ? TYPES : TYPES.filter((t) => t.id === "text" || t.id === "select");
  const types = fits.some((t) => t.id === (plan?.type ?? "text")) ? fits : [];
  const twin = plan ? undefined : others.find((f) => same(f.label, label));
  const wrong = !label.trim() ? "" : taken.some((t) => same(t, label)) ? "Esta prenda ya tiene ese dato." : "";
  const ready = Boolean(label.trim()) && !wrong && (type !== "select" || list.length > 0);

  function done() {
    if (twin) return onDone({ ...planOf(twin), everywhere: false });
    onDone({
      id: plan?.id ?? `new-${Date.now()}`, key: plan?.key ?? null, label: label.trim(), type,
      options: type === "select" ? list : [], required, everywhere: plan?.everywhere ?? false,
    });
  }

  return (
    <Sheet
      title={plan ? plan.label : "Nuevo dato"}
      text={shared.length ? `También está en ${shared.join(", ")}. Lo que cambies aquí cambia ahí.` : undefined}
      onClose={onClose}
      footer={<>
        {wrong ? <Text accessibilityRole="alert" style={styles.wrong}>{wrong}</Text> : null}
        <Button label={plan ? "Listo" : "Agregar"} disabled={!ready} onPress={done} />
        {plan && !plan.everywhere && <Button kind="danger" label="Quitar de este tipo" onPress={onRemove} />}
      </>}
    >
      {!plan && others.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Ya lo usas en otras prendas</Text>
          <View style={styles.chips}>{others.slice(0, 24).map((f) => <Chip key={f.key} label={f.label} onPress={() => onDone({ ...planOf(f), everywhere: false })} />)}</View>
        </View>
      )}
      <Field label={plan ? "Nombre" : "O escribe uno nuevo"} placeholder="Por ejemplo: tipo de cuello" value={label} onChangeText={setLabel} maxLength={60} returnKeyType="done" />
      {twin ? <Text style={styles.soft}>Ya tienes «{twin.label}» en otras prendas. Usaré el mismo.</Text> : <>
        {types.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={styles.label}>¿Cómo se llena?</Text>
            <View style={styles.chips}>{types.map((t) => <Chip key={t.id} label={t.name} on={t.id === type} onPress={() => setType(t.id)} />)}</View>
          </View>
        )}
        {type === "select" && <Field label="Opciones, separadas por comas" placeholder="S, M, L, XL" value={options} onChangeText={setOptions} multiline style={{ paddingTop: 14, paddingBottom: 14 }} />}
        {type === "select" && shared.length > 0 && <Text style={styles.soft}>Incluye también las de {shared.join(", ")}: la lista es la misma para todos.</Text>}
        <Toggle label="Obligatorio" text="No se guarda la prenda sin este dato." on={required} onChange={setRequired} />
      </>}
      {plan?.everywhere && <Text style={styles.soft}>Se pide en todas tus prendas. Para quitarlo, hazlo desde la web, en las columnas de Productos.</Text>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { color: color.soft, fontFamily: font.strong, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  soft: { color: color.soft, fontFamily: font.text, fontSize: 15, lineHeight: 21 },
  wrong: { color: color.danger, fontFamily: font.strong, fontSize: 15 },
});
