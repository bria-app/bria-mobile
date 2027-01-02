import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ChevronRight, Minus, Plus, Search } from "lucide-react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Scanner } from "../intake/Scanner";
import { api } from "../lib/api";
import { color, font } from "../theme";
import { Button, Field, Sheet } from "../ui";
import { ChargeSheet } from "./ChargeSheet";
import { DoneSheet } from "./DoneSheet";
import { LineSheet } from "./LineSheet";
import { cents, lineTotal, soles, unitsOf } from "./rules";
import type { Product } from "./types";
import type { Sale } from "./useSale";

interface SellScreenProps {
  sale: Sale;
  shown: boolean;
  tell: (text: string) => void;
}

/** Scan, search or say it; then charge. */
export function SellScreen({ sale, shown, tell }: SellScreenProps) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<"search" | "code" | "charge" | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const { lines, total } = sale;
  const edited = lines.find((l) => l.product.id === editing);
  const units = unitsOf(lines);

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 18, paddingBottom: insets.bottom + 130, gap: 14 }}>
        <View style={styles.head}>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>Vender</Text>
          {lines.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Cobrar ${soles(total)}`} onPress={() => { if (!sale.setup) void sale.prepare(); setOpen("charge"); }} style={({ pressed }) => [styles.charge, pressed && { opacity: 0.8 }]}>
              <Text style={styles.chargeText}>Cobrar {soles(total)}</Text>
              <ChevronRight color={color.ink} size={18} />
            </Pressable>
          )}
        </View>

        <Scanner on={shown && !open && !edited && !sale.done} hits={units} onCode={sale.scan} onType={() => setOpen("code")} />
        <Pressable accessibilityRole="button" onPress={() => setOpen("search")} style={({ pressed }) => [styles.search, pressed && { opacity: 0.7 }]}>
          <Search color={color.soft} size={20} />
          <Text style={styles.searchText}>Buscar una prenda</Text>
        </Pressable>

        {sale.thinking && <View style={styles.hint}><ActivityIndicator color={color.accentText} /><Text style={styles.hintTitle}>Entendiendo…</Text></View>}
        {!lines.length && !sale.thinking && (
          <View style={styles.hint}>
            <Text style={styles.hintTitle}>Pasa la etiqueta o dímelo</Text>
            <Text style={styles.soft}>Mantén presionada a bria: «un jean azul talla 30 y dos polos, con Yape».</Text>
          </View>
        )}

        {lines.map((l) => (
          <Animated.View key={l.product.id} entering={FadeInDown.duration(200)} layout={LinearTransition.duration(180)} style={styles.line}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar ${l.product.name}`} onPress={() => setEditing(l.product.id)} style={({ pressed }) => [{ flex: 1, gap: 2 }, pressed && { opacity: 0.6 }]}>
              <Text numberOfLines={2} style={styles.name}>{l.product.name}</Text>
              <Text style={styles.price}>{soles(lineTotal(l))}{l.discount > 0 ? ` · con ${soles(l.discount)} menos` : ""}</Text>
            </Pressable>
            <View style={styles.count}>
              <Step label={`Quitar una de ${l.product.name}`} onPress={() => sale.change(l.product.id, { quantity: l.quantity - 1 })}><Minus color={color.ink} size={19} /></Step>
              <Text accessibilityLabel={`Cantidad: ${l.quantity}`} adjustsFontSizeToFit numberOfLines={1} style={styles.number}>{l.quantity}</Text>
              <Step label={`Agregar otra de ${l.product.name}`} onPress={() => sale.change(l.product.id, { quantity: l.quantity + 1 })}><Plus color={color.ink} size={19} /></Step>
            </View>
          </Animated.View>
        ))}
        {lines.length > 1 && <Button kind="quiet" label="Vaciar la venta" onPress={sale.clear} />}
      </ScrollView>

      {open === "code" && <CodeSheet onClose={() => setOpen(null)} onDone={(code) => { setOpen(null); sale.scan(code, true); }} />}
      {open === "search" && <SearchSheet onClose={() => setOpen(null)} onPick={(p) => { if (sale.add(p)) setOpen(null); }} />}
      {edited && <LineSheet key={edited.product.id} line={edited} onClose={() => setEditing(null)} onSave={(patch) => { sale.change(edited.product.id, patch); setEditing(null); }} />}
      {open === "charge" && lines.length > 0 && <ChargeSheet sale={sale} onClose={() => setOpen(null)} onCharged={() => setOpen(null)} />}
      {sale.done && <DoneSheet order={sale.done} tell={tell} onClose={sale.closeDone} />}
    </>
  );
}

function Step({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.step, pressed && { opacity: 0.4 }]}>{children}</Pressable>;
}

function CodeSheet({ onDone, onClose }: { onDone: (code: string) => void; onClose: () => void }) {
  const [code, setCode] = useState("");
  const done = () => code.trim() && onDone(code.trim());
  return (
    <Sheet title="Escribe el código" text="Los números debajo de las barras, o el código de bria." onClose={onClose} footer={<Button label="Agregar" disabled={!code.trim()} onPress={done} />}>
      <Field autoFocus label="Código" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={64} onSubmitEditing={done} />
    </Sheet>
  );
}

function SearchSheet({ onPick, onClose }: { onPick: (p: Product) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      api.get<Product[]>(`/sales-orders/catalog?limit=40&q=${encodeURIComponent(text.trim())}`).then(
        (all) => { if (current) { setFound(all); setFailed(""); } },
        (e: Error) => { if (current) setFailed(e.message); },
      );
    }, text ? 250 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [text]);
  return (
    <Sheet title="Buscar una prenda" onClose={onClose}>
      <Field autoFocus label="Nombre, marca o código" placeholder="Jean azul" value={text} onChangeText={setText} maxLength={80} />
      {failed ? <Text style={styles.soft}>{failed}</Text> : !found ? <ActivityIndicator color={color.accentText} /> : !found.length ? <Text style={styles.soft}>No hay nada con ese nombre en tu inventario.</Text> : (
        <View>
          {found.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" aria-disabled={p.stock_on_hand < 1} onPress={() => onPick(p)} style={({ pressed }) => [styles.result, (pressed || p.stock_on_hand < 1) && { opacity: 0.5 }]}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={styles.name}>{p.name}</Text>
                <Text style={styles.soft}>{p.stock_on_hand < 1 ? "Agotado" : p.stock_on_hand === 1 ? "Queda 1" : `Quedan ${p.stock_on_hand}`}</Text>
              </View>
              <Text style={styles.name}>{soles(cents(p.unit_price) ?? 0)}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 },
  title: { flex: 1, minWidth: 0, color: color.text, fontFamily: font.display, fontSize: 34, letterSpacing: -1.1 },
  charge: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 2, borderRadius: 24, backgroundColor: color.amber, paddingLeft: 18, paddingRight: 11 },
  chargeText: { color: color.ink, fontFamily: font.strong, fontSize: 17 },
  search: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, paddingHorizontal: 16 },
  searchText: { color: color.soft, fontFamily: font.text, fontSize: 17 },
  hint: { borderRadius: 28, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, padding: 18, gap: 8, alignItems: "flex-start" },
  hintTitle: { color: color.text, fontFamily: font.display, fontSize: 23, letterSpacing: -0.5 },
  soft: { color: color.soft, fontFamily: font.text, fontSize: 16, lineHeight: 22 },
  line: { minHeight: 78, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, paddingLeft: 18, paddingRight: 10, paddingVertical: 12 },
  name: { color: color.text, fontFamily: font.strong, fontSize: 17, lineHeight: 22 },
  price: { color: color.soft, fontFamily: font.text, fontSize: 15 },
  count: { flexDirection: "row", alignItems: "center", borderRadius: 24, backgroundColor: color.paper, padding: 3 },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  number: { minWidth: 34, maxWidth: 52, textAlign: "center", color: color.text, fontFamily: font.display, fontSize: 21 },
  result: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderColor: color.line, paddingVertical: 9 },
});
