import { useEffect, useState } from "react";
import { AppState, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions, type BarcodeType } from "expo-camera";
import { Flashlight, Keyboard, ScanBarcode } from "lucide-react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { color, font } from "../theme";
import { Button } from "../ui";

const TYPES: BarcodeType[] = ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "itf14", "qr"];

interface ScannerProps {
  /** Off while another page or a sheet is in front: the camera is what spends the battery. */
  on: boolean;
  /** Grows with each code that was counted. */
  hits: number;
  onCode: (code: string) => void;
  onType: () => void;
}

export function Scanner({ on, hits, onCode, onType }: ScannerProps) {
  const [permission, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [awake, setAwake] = useState(true);
  const calm = useReducedMotion();
  const flash = useSharedValue(0);

  useEffect(() => {
    const watch = AppState.addEventListener("change", (s) => setAwake(s === "active"));
    return () => watch.remove();
  }, []);
  useEffect(() => {
    if (hits > 0) flash.set(withSequence(withTiming(1, { duration: 70 }), withDelay(90, withTiming(0, { duration: 320 }))));
  }, [hits, flash]);

  const frame = useAnimatedStyle(() => ({ transform: [{ scale: calm ? 1 : 1 - flash.get() * 0.06 }] }));
  const light = useAnimatedStyle(() => ({ opacity: flash.get() * 0.4 }));

  if (!permission?.granted) {
    const blocked = permission && !permission.canAskAgain;
    return (
      <View style={[styles.box, styles.ask]}>
        <ScanBarcode color={color.amber} size={34} strokeWidth={1.8} />
        <Text style={styles.askText}>Con la cámara, cada código que pasas se cuenta solo.</Text>
        <View style={styles.askButtons}>
          <Button label={blocked ? "Abrir ajustes" : "Usar la cámara"} onPress={() => void (blocked ? Linking.openSettings() : ask())} />
          <Button kind="quiet" label="Escribir código" onPress={onType} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.box}>
      {on && awake && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: TYPES }}
          onBarcodeScanned={({ data }) => data && onCode(data)}
        />
      )}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color.amber }, light]} />
      <Animated.View pointerEvents="none" style={[styles.frame, frame]}>
        {(["tl", "tr", "bl", "br"] as const).map((c) => <View key={c} style={[styles.corner, styles[c]]} />)}
      </Animated.View>
      <Tool side="left" label={torch ? "Apagar la luz" : "Prender la luz"} on={torch} onPress={() => setTorch(!torch)}>
        <Flashlight color={torch ? color.ink : color.onInk} size={21} />
      </Tool>
      <Tool side="right" label="Escribir el código" onPress={onType}>
        <Keyboard color={color.onInk} size={21} />
      </Tool>
    </View>
  );
}

function Tool({ side, label, on = false, onPress, children }: { side: "left" | "right"; label: string; on?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={on} onPress={onPress} style={[styles.tool, { [side]: 12 }, on && { backgroundColor: color.amber }]}>
      {children}
    </Pressable>
  );
}

const CORNER = 28;
const styles = StyleSheet.create({
  box: { height: 224, borderRadius: 30, overflow: "hidden", backgroundColor: color.ink, alignItems: "center", justifyContent: "center" },
  ask: { height: "auto", gap: 12, padding: 20 },
  askText: { color: color.onInk, fontFamily: font.text, fontSize: 16, lineHeight: 22, textAlign: "center" },
  askButtons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  frame: { width: "68%", height: 112 },
  corner: { position: "absolute", width: CORNER, height: CORNER, borderColor: color.amber },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 16 },
  tool: { position: "absolute", bottom: 12, width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(18,19,23,0.62)" },
});
