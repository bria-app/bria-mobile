import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { api } from "../lib/api";
import { color, font } from "../theme";
import { Button, Toggle } from "../ui";
import { toggled, type Permission } from "./layout";
import { Screen } from "./Screen";

interface Seller {
  id: string;
  full_name: string;
  username: string | null;
  role: string;
  status: string;
  permissions: Permission[];
}

const POWERS: { id: Permission; label: string; text: string }[] = [
  { id: "issue_documents", label: "Emitir boletas y facturas", text: "Al cobrar. Las reales piden además tu clave de emisión." },
  { id: "take_stock", label: "Contar prendas", text: "Escanea y arma la lista. Alguien la revisa antes de guardar." },
  { id: "save_stock", label: "Guardar en el inventario", text: "Guarda sin que nadie revise." },
  { id: "see_costs", label: "Ver los costos", text: "Cuánto te costó cada prenda." },
  { id: "see_suppliers", label: "Ver los proveedores", text: "A quién le compras." },
];

interface SellersScreenProps {
  tell: (text: string) => void;
  onBack: () => void;
}

/** What each seller may do besides selling. Each switch is saved at once. */
export function SellersScreen({ tell, onBack }: SellersScreenProps) {
  const [sellers, setSellers] = useState<Seller[] | null>(null);
  const [failed, setFailed] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const users = await api.get<Seller[]>("/users?size=100");
      setSellers(users.filter((u) => u.role === "seller" && u.status !== "disabled"));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  function change(seller: Seller, which: Permission) {
    const permissions = toggled(seller.permissions, which);
    setSellers((all) => all?.map((s) => (s.id === seller.id ? { ...s, permissions } : s)) ?? null);
    // In order, so that the last touch is the one that stays. If one fails, what the server has is shown.
    queue.current = queue.current.then(() => api.patch(`/users/${seller.id}`, { permissions })).catch((e: unknown) => {
      tell((e as Error).message);
      return load();
    });
  }

  return (
    <Screen title="Permisos" text="Todos tus vendedores pueden vender. Aquí eliges qué más puede hacer cada uno." onBack={onBack}>
      {failed ? <View style={{ gap: 14 }}><Text style={styles.soft}>No se pudieron abrir los permisos.</Text><Button label="Reintentar" onPress={() => void load()} /></View>
        : !sellers ? <ActivityIndicator color={color.accentText} />
        : !sellers.length ? <View style={styles.card}><Text style={styles.name}>Aún no tienes vendedores</Text><Text style={styles.soft}>Créalos en la web, en Ajustes, y aquí eliges qué puede hacer cada uno.</Text></View>
        : sellers.map((s) => (
          <View key={s.id} style={styles.card}>
            <View>
              <Text accessibilityRole="header" style={styles.name}>{s.full_name}</Text>
              {s.username ? <Text style={styles.soft}>Entra como {s.username}</Text> : null}
            </View>
            {POWERS.map((p) => <Toggle key={p.id} label={p.label} text={p.text} on={s.permissions.includes(p.id)} onChange={() => change(s, p.id)} />)}
          </View>
        ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, borderRadius: 24, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, padding: 18 },
  name: { color: color.text, fontFamily: font.display, fontSize: 23, letterSpacing: -0.5 },
  soft: { color: color.soft, fontFamily: font.text, fontSize: 16, lineHeight: 22 },
});
