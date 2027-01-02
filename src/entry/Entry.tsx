import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Canvas, Fill, Shader } from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing, FadeIn, FadeInDown, useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { LIFT, ORB } from "../dock/geometry";
import { ApiError, changePassword, passForPassword, sendCode, signIn, signInWithCode } from "../lib/api";
import { color, font } from "../theme";
import { backdrop } from "./backdrop";
import { Face, FACE } from "./Face";
import { Line } from "./Line";
import { CODE, gaze, isEmail, weak } from "./rules";

type Step = "who" | "password" | "code" | "new";
const AGAIN = 60;

interface EntryProps {
  /** She is in: bria goes down to her place while the shop appears behind. */
  leaving: boolean;
  onIn: () => void;
  onGone: () => void;
}

/** bria says hello and asks one thing at a time. */
export function Entry({ leaving, onIn, onGone }: EntryProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  const [step, setStep] = useState<Step>("who");
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [seen, setSeen] = useState(false);
  const [code, setCode] = useState("");
  const [fresh, setFresh] = useState("");
  const [why, setWhy] = useState<"login" | "password">("login");
  const [pass, setPass] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [no, setNo] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const face = useRef<ComponentRef<typeof View>>(null);
  const email = isEmail(who);

  const to = useCallback((next: Step) => {
    setError("");
    setSeen(false);
    setStep(next);
  }, []);
  const back = useCallback(() => {
    setCode("");
    setFresh("");
    to("who");
  }, [to]);
  useEffect(() => {
    // The first time she reads the greeting; after that the keyboard is already what she expects.
    if (step === "who" && !who) return;
    const timer = setTimeout(() => input.current?.focus(), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  useEffect(() => {
    if (step === "who" || leaving) return;
    const pressed = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => pressed.remove();
  }, [back, leaving, step]);

  async function run(work: () => Promise<unknown>, lost?: () => void) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setNo((n) => n + 1);
      setError((e as Error).message);
      // Without internet what she wrote is still good.
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) lost?.();
    }
    setBusy(false);
  }
  const enter = async (how: Promise<unknown>) => {
    await how;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    input.current?.blur();
    onIn();
  };
  const send = (purpose: "login" | "password") => run(async () => {
    await sendCode(who.trim().toLowerCase(), purpose);
    setWhy(purpose);
    setSentAt(Date.now());
    setCode("");
    to("code");
  });
  const check = (full: string) => run(async () => {
    if (why === "login") return enter(signInWithCode(who.trim().toLowerCase(), full));
    setPass(await passForPassword(who.trim().toLowerCase(), full));
    to("new");
  }, () => setCode(""));

  const go = () => {
    if (step === "who") return to("password");
    if (step === "password") return void run(() => enter(signIn(who.trim(), password)), () => setPassword(""));
    if (step === "code") return void check(code);
    if (weak(fresh)) {
      setNo((n) => n + 1);
      return setError(weak(fresh)!);
    }
    void run(() => enter(changePassword(pass, fresh)));
  };

  // --- the light answers to each letter
  const time = useSharedValue(30);
  const rise = useSharedValue(calm ? 1 : 0);
  const level = useSharedValue(0);
  const gone = useSharedValue(0);
  useFrameCallback((frame) => {
    "worklet";
    if (!calm) time.set(time.get() + Math.min(50, frame.timeSincePreviousFrame ?? 16) * 0.001 * (0.8 + level.get() * 1.6));
  }, !calm);
  useEffect(() => {
    if (!calm) rise.set(withDelay(150, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) })));
  }, [calm, rise]);
  const touch = () => level.set(withSequence(withTiming(0.55, { duration: 90 }), withTiming(0, { duration: 700 })));
  const STAGE = Math.min(height, 620);
  const uniforms = useDerivedValue(() => ({ size: [width, STAGE], rest: [width / 2, STAGE * 0.96], time: time.get(), rise: rise.get(), level: level.get() }));

  // --- and she goes to her place in the dock
  const [dx, dy] = [useSharedValue(0), useSharedValue(0)];
  useEffect(() => {
    if (!leaving) return;
    const done = () => gone.set(withTiming(1, { duration: calm ? 150 : 620, easing: Easing.inOut(Easing.cubic) }, (end) => { if (end) scheduleOnRN(onGone); }));
    if (!face.current) return done();
    face.current.measureInWindow((x, y, w, h) => {
      dx.set(width / 2 - (x + w / 2));
      dy.set(height - insets.bottom - LIFT - (y + h / 2));
      done();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const page = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, gone.get() * 1.25) }));
  const words = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, gone.get() * 3), transform: [{ translateY: gone.get() * 26 }] }));
  const fly = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.get() * gone.get() }, { translateY: dy.get() * gone.get() }, { scale: 1 + ((ORB * 2) / FACE - 1) * gone.get() }],
  }));

  const asked = {
    who: { title: "Hola, soy bria", text: "¿Quién eres?" },
    password: { title: error ? "Algo no cuadra" : "Qué bueno verte", text: email ? who.trim() : `Entras como ${who.trim()}` },
    code: { title: "Mira tu correo", text: `Te envié 6 números a ${who.trim()}. Revisa también Spam.` },
    new: { title: "Elige otra contraseña", text: "Con letras y números. Al guardarla, entras." },
  }[step];
  const value = { who, password, code, new: fresh }[step];
  const hidden = (step === "password" || step === "new") && !seen;
  const ready = { who: who.trim().length > 1, password: password.length > 0, code: code.length === CODE, new: fresh.length > 0 }[step];
  const common = { input, ready, busy, onGo: go, autoCapitalize: "none" as const, autoCorrect: false };

  return (
    <View pointerEvents={leaving ? "none" : "auto"} style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.ink }, page]}>
        <View pointerEvents="none" style={[styles.stage, { height: STAGE }]}>
          <Canvas colorSpace="srgb" style={StyleSheet.absoluteFill}><Fill><Shader source={backdrop} uniforms={uniforms} /></Fill></Canvas>
        </View>
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.page, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
        <Animated.View ref={face} collapsable={false} style={[{ width: FACE }, fly]}>
          <Face gaze={value && !hidden ? gaze(value.length) : null} shut={hidden && password.length + fresh.length > 0} no={no} busy={busy} />
        </Animated.View>
        <Animated.View style={words}>
          <Animated.View key={step} entering={calm ? FadeIn.duration(120) : FadeInDown.duration(380).easing(Easing.out(Easing.cubic))}>
            <Text accessibilityRole="header" style={styles.title}>{asked.title}</Text>
            <Text accessibilityLiveRegion="polite" style={[styles.text, error ? styles.error : null]}>{error || asked.text}</Text>
            <View style={{ marginTop: 22 }}>
              {step === "who" && (
                <Line {...common} label="Tu correo o usuario" placeholder="Tu correo o usuario" value={who} onChangeText={(t) => { touch(); setError(""); setWho(t); }} autoComplete="username" keyboardType="email-address" />
              )}
              {step === "password" && (
                <Line {...common} label="Tu contraseña" placeholder="Tu contraseña" value={password} onChangeText={(t) => { touch(); setError(""); setPassword(t); }} secureTextEntry={!seen} autoComplete="current-password" seen={seen} onSee={() => setSeen(!seen)} />
              )}
              {step === "code" && (
                <Line {...common} label="El código de 6 números" placeholder="······" value={code} style={styles.code} maxLength={CODE} keyboardType="number-pad" autoComplete="one-time-code"
                  onChangeText={(t) => {
                    const next = t.replace(/\D/g, "").slice(0, CODE);
                    touch();
                    setError("");
                    setCode(next);
                    if (next.length === CODE && next !== code) void check(next);
                  }}
                />
              )}
              {step === "new" && (
                <Line {...common} label="Contraseña nueva" placeholder="Contraseña nueva" value={fresh} onChangeText={(t) => { touch(); setError(""); setFresh(t); }} secureTextEntry={!seen} autoComplete="new-password" seen={seen} onSee={() => setSeen(!seen)} />
              )}
            </View>
            <View style={styles.ways}>
              {step === "who" && <Text style={styles.small}>Tu sesión se queda abierta en este celular.</Text>}
              {step === "password" && email && <Way label="Usar un código" busy={busy} onPress={() => void send("login")} />}
              {step === "password" && email && <Way label="La olvidé" busy={busy} onPress={() => void send("password")} />}
              {step === "password" && !email && <Text style={styles.small}>¿La olvidaste? Pídesela a quien administra la tienda.</Text>}
              {step === "code" && <Again key={sentAt} from={sentAt} busy={busy} onPress={() => void send(why)} />}
              {step !== "who" && <Way label="No soy yo" busy={busy} onPress={back} />}
            </View>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Way({ label, busy, onPress }: { label: string; busy: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={busy} hitSlop={6} onPress={onPress} style={({ pressed }) => [styles.way, (pressed || busy) && { opacity: 0.5 }]}>
      <Text style={styles.wayText}>{label}</Text>
    </Pressable>
  );
}

/** The server sends one a minute. */
function Again({ from, busy, onPress }: { from: number; busy: boolean; onPress: () => void }) {
  const [now, setNow] = useState(from);
  const left = Math.ceil(AGAIN - (now - from) / 1000);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [left, now]);
  return left > 0 ? <Text style={styles.small}>Otro código en {left} s</Text> : <Way label="Enviar otro código" busy={busy} onPress={onPress} />;
}

const styles = StyleSheet.create({
  stage: { position: "absolute", left: 0, right: 0, bottom: 0 },
  page: { flex: 1, justifyContent: "center", paddingHorizontal: 28, gap: 24, maxWidth: 560, width: "100%", alignSelf: "center" },
  title: { color: color.onInk, fontFamily: font.display, fontSize: 42, lineHeight: 46, letterSpacing: -1.5 },
  text: { marginTop: 8, minHeight: 50, color: "rgba(244,245,247,0.72)", fontFamily: font.text, fontSize: 18, lineHeight: 25 },
  error: { color: "#FFB59C", fontFamily: font.strong },
  code: { fontSize: 36, letterSpacing: 12 },
  ways: { minHeight: 48, marginTop: 12, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 22 },
  way: { minHeight: 46, justifyContent: "center" },
  wayText: { color: color.amber, fontFamily: font.strong, fontSize: 16 },
  small: { color: "rgba(244,245,247,0.62)", fontFamily: font.text, fontSize: 15, lineHeight: 21 },
});
