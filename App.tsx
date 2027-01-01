import { useCallback, useEffect, useRef, useState } from "react";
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
import { HOME, SECTIONS, type Section } from "./src/sections";
import { color, font } from "./src/theme";

const TOLD: Record<Extract<Heard, string>, string> = {
  denied: "Para hablar con bria, permite el micrófono en los ajustes del celular.",
  short: "Mantén presionado mientras hablas.",
  failed: "No pude escucharte. Inténtalo otra vez.",
};

export default function App() {
  const [ready] = useFonts({ BricolageGrotesque_700Bold, Geist_400Regular, Geist_600SemiBold });
  if (!ready) return <View style={{ flex: 1, backgroundColor: color.ink }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Shop />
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
  const heard = useCallback((what: Heard) => {
    setNote(typeof what === "string" ? TOLD[what] : `Te escuché ${what.seconds.toFixed(1)} segundos. Pronto te responderé aquí.`);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 3200);
  }, []);

  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -at.get() * width }] }));
  return (
    <View style={styles.app}>
      <Animated.View style={[styles.strip, { width: width * SECTIONS.length }, strip]}>
        {SECTIONS.map((section, i) => (
          <Page key={section.id} section={section} width={width} shown={i === page} />
        ))}
      </Animated.View>
      <Dock page={page} onPage={go} at={at} onHeard={heard} />
      {note && <Note text={note} />}
    </View>
  );
}

function Page({ section, width, shown }: { section: Section; width: number; shown: boolean }) {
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
        <Text style={styles.emptyText}>Esta pantalla es la siguiente en construirse.</Text>
      </View>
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
  strip: { flex: 1, flexDirection: "row" },
  title: { color: color.text, fontFamily: font.display, fontSize: 38, letterSpacing: -1.2 },
  text: { marginTop: 6, color: color.soft, fontFamily: font.text, fontSize: 17, lineHeight: 25 },
  empty: { marginTop: 28, gap: 12, alignItems: "flex-start", borderRadius: 24, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, padding: 22 },
  emptyText: { color: color.soft, fontFamily: font.text, fontSize: 15, lineHeight: 22 },
  note: { position: "absolute", left: 20, right: 20, borderRadius: 18, backgroundColor: color.ink, paddingHorizontal: 18, paddingVertical: 14 },
  noteText: { color: color.onInk, fontFamily: font.strong, fontSize: 15, lineHeight: 21, textAlign: "center" },
});
