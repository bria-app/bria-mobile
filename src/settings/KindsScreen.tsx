import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { api } from "../lib/api";
import { color, font } from "../theme";
import { Button, Chip, Field, Sheet } from "../ui";
import type { Category, IntakeState, Template } from "../intake/types";
import { FieldSheet } from "./FieldSheet";
import { described, fromTemplate, known, layoutOf, moved, planOf, same, usedIn, type Plan } from "./layout";
import { Line, Screen } from "./Screen";

interface KindsScreenProps {
  state: IntakeState;
  /** Brings again what the server has. */
  reload: () => Promise<unknown>;
  tell: (text: string) => void;
  onBack: () => void;
}

/** What is being edited: one she has, or a new one with what it starts with. */
type Open = { category: Category | null; name: string; plans: Plan[] };

export function KindsScreen({ state, reload, tell, onBack }: KindsScreenProps) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const start = (t: Template) => setOpen({ category: null, name: t.name, plans: fromTemplate(t, state.categories, state.fields) });
  if (open) return <KindEditor key={open.category?.id ?? "new"} open={open} state={state} reload={reload} tell={tell} onBack={close} />;
  return (
    <Screen
      title="Tipos de prenda"
      text="Cada tipo pide sus propios datos: una blusa puede pedir más que un polo."
      onBack={onBack}
      footer={<Button label="Crear un tipo" onPress={() => setOpen({ category: null, name: "", plans: state.fields.map(planOf) })} />}
    >
      {state.categories.length > 0 && (
        <View style={{ gap: 10 }}>
          {state.categories.map((c) => (
            <Line key={c.id} title={c.name} detail={c.fields.map((f) => f.label).join(", ") || "Todavía no pide ningún dato"} onPress={() => setOpen({ category: c, name: c.name, plans: c.fields.map(planOf) })} />
          ))}
        </View>
      )}
      {state.templates.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>Listos para usar. Toca uno y déjalo a tu gusto</Text>
          <View style={styles.chips}>{state.templates.map((t) => <Chip key={t.id} empty label={`+ ${t.name}`} onPress={() => start(t)} />)}</View>
        </View>
      )}
    </Screen>
  );
}

function KindEditor({ open, state, reload, tell, onBack }: Omit<KindsScreenProps, "onBack"> & { open: Open; onBack: () => void }) {
  const { category } = open;
  const [name, setName] = useState(open.name);
  const [plans, setPlans] = useState(open.plans);
  const [field, setField] = useState<Plan | "new" | null>(null);
  const [asking, setAsking] = useState<"leave" | "remove" | null>(null);
  const [busy, setBusy] = useState(false);

  const changed = !category ? plans !== open.plans || name !== open.name : JSON.stringify(layoutOf(name, plans)) !== JSON.stringify(layoutOf(open.name, open.plans));
  const twin = state.categories.some((c) => c.id !== category?.id && same(c.name, name));
  const back = useCallback(() => (changed ? setAsking("leave") : onBack()), [changed, onBack]);
  const edited = field === "new" ? null : field;
  const others = known(state.categories, state.fields).filter((f) => !plans.some((p) => p.key === f.key));

  async function work(what: () => Promise<unknown>, said: string) {
    setBusy(true);
    try {
      await what();
      await reload();
      tell(said);
      onBack();
    } catch (e) {
      tell((e as Error).message);
      setBusy(false);
      setAsking(null);
    }
  }
  const save = () => work(
    () => (category ? api.put(`/intake/categories/${category.id}`, layoutOf(name, plans)) : api.post("/intake/categories", layoutOf(name, plans))),
    `Listo: ${name.trim()} quedó como lo dejaste.`,
  );

  return (
    <>
      <Screen
        title={category ? category.name : "Nuevo tipo"}
        onBack={back}
        footer={<>
          {twin ? <Text accessibilityRole="alert" style={styles.wrong}>Ya tienes un tipo con ese nombre.</Text> : null}
          <Button label="Guardar" busy={busy} disabled={!name.trim() || twin || (Boolean(category) && !changed)} onPress={() => void save()} />
        </>}
      >
        <Field label="Nombre" placeholder="Por ejemplo: blusa" value={name} onChangeText={setName} maxLength={60} returnKeyType="done" />
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>Qué anotas de cada una, en este orden</Text>
          {plans.map((p, i) => (
            <Animated.View key={p.id} layout={LinearTransition.duration(180)} style={styles.field}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar ${p.label}. ${described(p)}`} onPress={() => setField(p)} style={({ pressed }) => [styles.what, pressed && { opacity: 0.6 }]}>
                <Text style={styles.name}>{p.label}</Text>
                <Text numberOfLines={2} style={styles.detail}>{described(p)}</Text>
              </Pressable>
              <Move label={`Subir ${p.label}`} icon={ArrowUp} off={i === 0} onPress={() => setPlans(moved(plans, i, i - 1))} />
              <Move label={`Bajar ${p.label}`} icon={ArrowDown} off={i === plans.length - 1} onPress={() => setPlans(moved(plans, i, i + 1))} />
            </Animated.View>
          ))}
          {plans.length < 30 && <View style={styles.chips}><Chip empty label="+ Agregar un dato" onPress={() => setField("new")} /></View>}
        </View>
        {category && <Button kind="danger" label="Eliminar este tipo" disabled={busy} onPress={() => setAsking("remove")} />}
      </Screen>
      {field && (
        <FieldSheet
          plan={edited}
          taken={plans.filter((p) => p !== edited).map((p) => p.label)}
          others={others}
          shared={edited?.key ? usedIn(state.categories, edited.key).filter((n) => n !== category?.name) : []}
          onClose={() => setField(null)}
          onDone={(p) => { setPlans(edited ? plans.map((x) => (x === edited ? p : x)) : [...plans, p]); setField(null); }}
          onRemove={() => { setPlans(plans.filter((x) => x !== edited)); setField(null); }}
        />
      )}
      {asking === "leave" && (
        <Sheet title="¿Salir sin guardar?" text="Se perderá lo que cambiaste en este tipo." onClose={() => setAsking(null)} footer={<><Button label="Seguir aquí" onPress={() => setAsking(null)} /><Button kind="danger" label="Salir sin guardar" onPress={onBack} /></>}>{null}</Sheet>
      )}
      {asking === "remove" && category && (
        <Sheet
          title={`¿Eliminar «${category.name}»?`}
          text="Solo se puede si no tienes prendas de este tipo en tu inventario."
          onClose={() => setAsking(null)}
          footer={<><Button kind="danger" label="Sí, eliminar" busy={busy} onPress={() => void work(() => api.remove(`/intake/categories/${category.id}`), `Eliminé ${category.name}.`)} /><Button kind="quiet" label="No" disabled={busy} onPress={() => setAsking(null)} /></>}
        >{null}</Sheet>
      )}
    </>
  );
}

function Move({ label, icon: Icon, off, onPress }: { label: string; icon: typeof ArrowUp; off: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={off} disabled={off} onPress={onPress} style={({ pressed }) => [styles.move, pressed && { backgroundColor: color.line }, off && { opacity: 0.25 }]}>
      <Icon color={color.text} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { color: color.soft, fontFamily: font.strong, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  field: { minHeight: 66, flexDirection: "row", alignItems: "center", borderRadius: 20, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, paddingRight: 6 },
  what: { flex: 1, gap: 1, paddingLeft: 18, paddingVertical: 12 },
  name: { color: color.text, fontFamily: font.strong, fontSize: 17 },
  detail: { color: color.soft, fontFamily: font.text, fontSize: 14, lineHeight: 19 },
  move: { width: 44, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  wrong: { color: color.danger, fontFamily: font.strong, fontSize: 15 },
});
