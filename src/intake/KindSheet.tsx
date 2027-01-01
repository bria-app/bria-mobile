import { useState } from "react";
import { View } from "react-native";
import { Button, Chip, Field, Sheet } from "../ui";
import type { Template } from "./types";

interface KindSheetProps {
  template: Template;
  onSettle: (fields: string[] | null) => Promise<unknown>;
  onClose: () => void;
}

/** The first blouse of the shop: what does she want to write down of every blouse? */
export function KindSheet({ template, onSettle, onClose }: KindSheetProps) {
  const [all, setAll] = useState(template.fields);
  const [on, setOn] = useState(() => new Set(template.fields));
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);

  function toggle(label: string) {
    const next = new Set(on);
    if (!next.delete(label)) next.add(label);
    setOn(next);
  }
  function add() {
    const label = extra.trim();
    if (!label) return;
    if (!all.some((l) => l.toLowerCase() === label.toLowerCase())) setAll([...all, label]);
    setOn(new Set(on).add(all.find((l) => l.toLowerCase() === label.toLowerCase()) ?? label));
    setExtra("");
  }
  async function settle(fields: string[] | null) {
    setBusy(true);
    await onSettle(fields);
    setBusy(false);
  }
  const fields = all.filter((l) => on.has(l));
  return (
    <Sheet
      title={`Tu primer tipo: ${template.name}`}
      text="¿Qué quieres anotar de cada una? Toca para quitar o poner. Después puedes cambiarlo."
      onClose={onClose}
      footer={<>
        <Button label={fields.length === 1 ? "Usar este dato" : `Usar estos ${fields.length} datos`} busy={busy} disabled={!fields.length} onPress={() => void settle(fields)} />
        <Button kind="quiet" label="Ahora no" disabled={busy} onPress={() => void settle(null)} />
      </>}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
        {all.map((label) => <Chip key={label} label={label} on={on.has(label)} onPress={() => toggle(label)} />)}
      </View>
      <Field label="Otro dato" placeholder="Por ejemplo: tipo de cuello" value={extra} onChangeText={setExtra} onSubmitEditing={add} onBlur={add} maxLength={60} returnKeyType="done" />
    </Sheet>
  );
}
