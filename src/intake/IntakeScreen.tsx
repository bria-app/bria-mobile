import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ChevronRight, SlidersHorizontal } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, font } from "../theme";
import { Button, Field, Sheet } from "../ui";
import { EditSheet } from "./EditSheet";
import { ItemCard } from "./ItemCard";
import { KindSheet } from "./KindSheet";
import { ReviewSheet, Row } from "./ReviewSheet";
import { Scanner } from "./Scanner";
import { fieldsOf, garments } from "./rules";
import type { IntakeHook } from "./useIntake";

interface IntakeScreenProps {
  intake: IntakeHook;
  shown: boolean;
  tell: (text: string) => void;
  onKinds: () => void;
}

export function IntakeScreen({ intake, shown, tell, onKinds }: IntakeScreenProps) {
  const insets = useSafeAreaInsets();
  const { state, code } = intake;
  const [editing, setEditing] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [typing, setTyping] = useState<"code" | "garment" | null>(null);

  if (!state) {
    return (
      <View style={[styles.wait, { paddingTop: insets.top }]}>
        {intake.failed ? <><Text style={styles.soft}>No se pudo abrir tu lista.</Text><Button label="Reintentar" onPress={() => void intake.load()} /></> : <ActivityIndicator color={color.accentText} />}
      </View>
    );
  }

  const items = state.mine?.items ?? [];
  const everything = [...items, ...state.waiting.flatMap((w) => w.items)];
  const current = items.find((i) => i.id === intake.active) ?? null;
  const edited = everything.find((i) => i.id === editing);
  const reviewed = [state.mine, ...state.waiting].find((l) => l?.id === reviewing);
  const template = state.templates.find((t) => t.id === intake.newKind?.drafts.find((d) => d.template)?.template);
  const covered = Boolean(edited || reviewed || typing || template || intake.newField);
  const hits = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 18, paddingBottom: insets.bottom + 130, gap: 14 }}>
        <View style={styles.head}>
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[styles.title, items.length > 0 && state.can_manage && styles.tight]}>Inventariar</Text>
          {state.can_manage && (
            <Pressable accessibilityRole="button" accessibilityLabel="Tipos de prenda y sus datos" hitSlop={4} onPress={onKinds} style={({ pressed }) => [styles.kinds, pressed && { opacity: 0.6 }]}>
              <SlidersHorizontal color={color.text} size={20} />
            </Pressable>
          )}
          {items.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Revisar ${garments(hits)}`} onPress={() => setReviewing(state.mine?.id ?? null)} style={({ pressed }) => [styles.review, pressed && { opacity: 0.8 }]}>
              <Text style={styles.reviewText}>Revisar {hits}</Text>
              <ChevronRight color={color.ink} size={18} />
            </Pressable>
          )}
        </View>

        {state.waiting.map((w) => (
          <Pressable key={w.id} accessibilityRole="button" disabled={!state.can_save} onPress={() => setReviewing(w.id)} style={styles.waiting}>
            <Text style={styles.waitingText}>{state.can_save ? `${w.by} contó ${garments(w.units)}. Falta tu revisión.` : `Enviaste ${garments(w.units)}. Falta que las revisen.`}</Text>
            {state.can_save && <ChevronRight color={color.onInk} size={18} />}
          </Pressable>
        ))}

        <Scanner on={shown && !covered} hits={hits} onCode={intake.scan} onType={() => setTyping("code")} />

        {intake.thinking ? (
          <View style={styles.unknown}><ActivityIndicator color={color.accentText} /><Text style={styles.unknownTitle}>Entendiendo…</Text></View>
        ) : code ? (
          <View style={styles.unknown}>
            <Text style={styles.soft}>Código nuevo · {code}</Text>
            <Text style={styles.unknownTitle}>¿Qué prenda es?</Text>
            <Text style={styles.soft}>Mantén presionada a bria y dilo: «camisa verde Pionier talla M, a 60».</Text>
            <View style={styles.buttons}>
              <Button kind="quiet" label="Escribirlo" onPress={() => setTyping("garment")} />
              <Button kind="quiet" label="Saltar" onPress={() => intake.setCode(null)} />
            </View>
          </View>
        ) : current ? (
          <ItemCard
            item={current}
            fields={fieldsOf(state.categories, state.fields, current.category_id)}
            costs={state.can_see_costs}
            onEdit={() => setEditing(current.id)}
            onQuantity={(quantity) => void intake.change({ ...current, quantity })}
          />
        ) : (
          <View style={styles.unknown}>
            <Text style={styles.unknownTitle}>Pasa una etiqueta o háblame</Text>
            <Text style={styles.soft}>¿No tiene código? Mantén presionada a bria y dime qué es.</Text>
            <View style={styles.buttons}><Button kind="quiet" label="Escribirlo" onPress={() => setTyping("garment")} /></View>
          </View>
        )}

        {items.length > 1 && <View>{items.slice(0, 30).map((item) => item.id !== current?.id && <Row key={item.id} item={item} onPress={() => { intake.setCode(null); intake.setActive(item.id); }} />)}</View>}
      </ScrollView>

      {typing && (
        <TypeSheet
          what={typing}
          onClose={() => setTyping(null)}
          onDone={(text) => {
            setTyping(null);
            if (typing === "code") intake.scan(text, true);
            else void intake.say({ text });
          }}
        />
      )}
      {template && <KindSheet key={template.id} template={template} onClose={intake.dropKind} onSettle={(fields) => intake.settleKind(template.name, fields)} />}
      {intake.newField && (
        <Sheet
          title={`¿Agregar «${intake.newField.label}»?`}
          text={`Lo pediré en cada prenda de tipo ${intake.newField.category}.`}
          onClose={intake.dropField}
          footer={<><Button label="Agregar" onPress={() => intake.newField && void intake.addField(intake.newField.category_id, intake.newField.label)} /><Button kind="quiet" label="No" onPress={intake.dropField} /></>}
        >{null}</Sheet>
      )}
      {reviewed && !edited && (
        <ReviewSheet
          list={reviewed}
          state={state}
          onClose={() => setReviewing(null)}
          onEdit={(item) => setEditing(item.id)}
          onSupplier={(id) => void intake.setSupplier(reviewed.id, id)}
          onDiscard={() => intake.discard(reviewed.id)}
          onFinish={async (how) => {
            const units = await intake.finish(reviewed.id, how);
            if (units !== undefined) tell(how === "save" ? `Listo: ${garments(units)} en tu inventario.` : "Enviada. Te la revisarán pronto.");
            return units;
          }}
        />
      )}
      {edited && (
        <EditSheet key={edited.id} item={edited} state={state} onClose={() => setEditing(null)} onSave={intake.change} onRemove={() => void intake.remove(edited.id)} onAddField={intake.addField} />
      )}
    </>
  );
}

function TypeSheet({ what, onDone, onClose }: { what: "code" | "garment"; onDone: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const code = what === "code";
  const done = () => text.trim() && onDone(text.trim());
  return (
    <Sheet title={code ? "Escribe el código" : "¿Qué prenda es?"} text={code ? "Son los números debajo de las barras." : "Escríbelo como lo dirías."} onClose={onClose} footer={<Button label="Listo" disabled={!text.trim()} onPress={done} />}>
      <Field autoFocus label={code ? "Código" : "Prenda"} placeholder={code ? "" : "Camisa verde Pionier talla M, a 60"} value={text} onChangeText={setText} keyboardType={code ? "number-pad" : "default"} maxLength={code ? 64 : 500} onSubmitEditing={done} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wait: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  head: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 },
  kinds: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  tight: { fontSize: 27, letterSpacing: -0.8 },
  title: { flex: 1, minWidth: 0, color: color.text, fontFamily: font.display, fontSize: 34, letterSpacing: -1.1 },
  review: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 2, borderRadius: 23, backgroundColor: color.amber, paddingLeft: 18, paddingRight: 11 },
  reviewText: { color: color.ink, fontFamily: font.strong, fontSize: 16 },
  waiting: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 18, backgroundColor: color.ink, paddingHorizontal: 16, paddingVertical: 12 },
  waitingText: { flex: 1, color: color.onInk, fontFamily: font.strong, fontSize: 15, lineHeight: 20 },
  unknown: { borderRadius: 28, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, padding: 18, gap: 8, alignItems: "flex-start" },
  unknownTitle: { color: color.text, fontFamily: font.display, fontSize: 23, letterSpacing: -0.5 },
  buttons: { flexDirection: "row", gap: 8, marginTop: 6 },
  soft: { color: color.soft, fontFamily: font.text, fontSize: 16, lineHeight: 22 },
});
