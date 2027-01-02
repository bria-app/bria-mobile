import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useFonts } from "expo-font";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Dock } from "./src/dock/Dock";
import type { Heard } from "./src/dock/useVoice";
import { IntakeScreen } from "./src/intake/IntakeScreen";
import { useIntake } from "./src/intake/useIntake";
import { ApiError, me, signOut, whenSignedOut } from "./src/lib/api";
import { loadSession } from "./src/lib/session";
import { Entry } from "./src/entry/Entry";
import { SellScreen } from "./src/sell/SellScreen";
import { useSale } from "./src/sell/useSale";
import { KindsScreen } from "./src/settings/KindsScreen";
import { Line } from "./src/settings/Screen";
import { SellersScreen } from "./src/settings/SellersScreen";
import { HOME, SECTIONS, type Section } from "./src/sections";
import { color, font } from "./src/theme";
import { Button } from "./src/ui";

const TOLD: Record<Extract<Heard, string>, string> = {
  denied: "Para hablar con bria, permite el micrófono en los ajustes del celular.",
  short: "Mantén presionado mientras hablas.",
  failed: "No pude escucharte. Inténtalo otra vez.",
};

export default function App() {
  const [ready] = useFonts({ BricolageGrotesque_700Bold, Geist_400Regular, Geist_600SemiBold });
  const [who, setWho] = useState<"checking" | "out" | "in" | "offline">("checking");
  /** The entry stays over the shop until bria gets to her place. */
  const [arriving, setArriving] = useState(false);
  const check = useCallback(async () => {
    setWho("checking");
    if (!(await loadSession())) return setWho("out");
    try {
      await me();
      setWho("in");
    } catch (e) {
      setWho(e instanceof ApiError && e.status === 401 ? "out" : "offline");
    }
  }, []);
  useEffect(() => {
    whenSignedOut(() => setWho("out"));
    void check();
  }, [check]);
  if (!ready || who === "checking") return <View style={{ flex: 1, backgroundColor: color.ink }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={who === "out" ? "light" : "dark"} />
        {who === "in" ? <Shop /> : who === "offline" && (
          <View style={styles.offline}>
            <Text style={styles.text}>No pude conectarme. Revisa tu internet.</Text>
            <Button label="Reintentar" onPress={() => void check()} />
          </View>
        )}
        {(who === "out" || arriving) && (
          <Entry key="entry" leaving={arriving} onIn={() => { setArriving(true); setWho("in"); }} onGone={() => setArriving(false)} />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Five pages side by side and bria over them. */
function Shop() {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(HOME);
  const at = useSharedValue(HOME);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = useCallback(
    (next: number) => {
      setPage(next);
      at.set(withSpring(next, { damping: 22, stiffness: 190 }));
    },
    [at],
  );
  const tell = useCallback((text: string) => {
    setNote(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 4200);
  }, []);
  const intake = useIntake(tell);
  const { say } = intake;
  const sale = useSale(tell);
  const { say: sellSaid } = sale;
  const [setting, setSetting] = useState<"kinds" | "sellers" | null>(null);
  const leave = useCallback(() => setSetting(null), []);
  const where = SECTIONS[page]?.id;
  const heard = useCallback((what: Heard) => {
    if (typeof what === "string") tell(TOLD[what]);
    else if (where === "llego") void say({ uri: what.uri });
    else if (where === "vender") void sellSaid({ uri: what.uri });
    else tell("Por ahora te entiendo en Vender y en Mercadería. Lo demás viene pronto.");
  }, [where, say, sellSaid, tell]);

  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -at.get() * width }] }));
  return (
    <View style={styles.app}>
      <Animated.View style={[styles.strip, { width: width * SECTIONS.length }, strip]}>
        {SECTIONS.map((section, i) => (
          section.id === "vender" ? (
            <View key={section.id} aria-hidden={i !== page} style={{ width }}>
              <SellScreen sale={sale} shown={i === page && !setting} tell={tell} />
            </View>
          ) : section.id === "llego" ? (
            <View key={section.id} aria-hidden={i !== page} style={{ width }}>
              <IntakeScreen intake={intake} shown={i === page && !setting} tell={tell} onKinds={() => setSetting("kinds")} />
            </View>
          ) : (
            <Page key={section.id} section={section} width={width} shown={i === page}>
              {section.id === "hoy" && (
                <View style={{ gap: 10, marginTop: 14 }}>
                  {intake.state?.can_manage && <>
                    <Line title="Tipos de prenda" detail="Qué anotas de cada una" onPress={() => setSetting("kinds")} />
                    <Line title="Permisos" detail="Qué puede hacer cada vendedor" onPress={() => setSetting("sellers")} />
                  </>}
                  <Button kind="quiet" label="Cerrar sesión" onPress={() => void signOut()} />
                </View>
              )}
            </Page>
          )
        ))}
      </Animated.View>
      <Dock busy={intake.thinking || sale.thinking} page={page} onPage={go} at={at} onHeard={heard} />
      {setting === "kinds" && intake.state && <KindsScreen state={intake.state} reload={intake.load} tell={tell} onBack={leave} />}
      {setting === "sellers" && <SellersScreen tell={tell} onBack={leave} />}
      {note && <Note text={note} />}
    </View>
  );
}

function Page({ section, width, shown, children }: { section: Section; width: number; shown: boolean; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const Icon = section.icon;
  return (
    <View
      aria-hidden={!shown}
      style={{ width, paddingTop: insets.top + 28, paddingHorizontal: 24 }}
    >
      <Text accessibilityRole="header" style={styles.title}>
        {section.title}
      </Text>
      <Text style={styles.text}>{section.text}</Text>
      <View style={styles.empty}>
        <Icon color={color.accentText} size={34} strokeWidth={1.8} />
        <Text style={styles.emptyText}>Esta pantalla todavía está en construcción.</Text>
      </View>
      {children}
    </View>
  );
}

function Note({ text }: { text: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.note, { top: insets.top + 14 }]}>
      <Text style={styles.noteText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, overflow: "hidden", backgroundColor: color.paper },
  offline: { flex: 1, justifyContent: "center", gap: 16, padding: 24, backgroundColor: color.paper },
  strip: { flex: 1, flexDirection: "row" },
  title: { color: color.text, fontFamily: font.display, fontSize: 38, letterSpacing: -1.2 },
  text: { marginTop: 6, color: color.soft, fontFamily: font.text, fontSize: 17, lineHeight: 25 },
  empty: { marginTop: 28, gap: 12, alignItems: "flex-start", borderRadius: 24, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, padding: 22 },
  emptyText: { color: color.soft, fontFamily: font.text, fontSize: 15, lineHeight: 22 },
  note: { position: "absolute", left: 20, right: 20, borderRadius: 18, backgroundColor: color.ink, paddingHorizontal: 18, paddingVertical: 14 },
  noteText: { color: color.onInk, fontFamily: font.strong, fontSize: 15, lineHeight: 21, textAlign: "center" },
});
