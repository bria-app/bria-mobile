import { useCallback, useEffect, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Canvas, Fill, Shader } from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation, interpolate, useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withDelay, withRepeat,
  withSequence, withSpring, withTiming, type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { SECTIONS, type Section } from "../sections";
import { color, font } from "../theme";
import { COUNT, DROP, LIFT, ORB, STAGE, dropAt, dropUnder, out, pageAfter, reachFor } from "./geometry";
import { liquid } from "./liquid";
import { useVoice, type Heard } from "./useVoice";

const SPRING = { damping: 15, stiffness: 190, mass: 0.9 };
const SOFT = { damping: 20, stiffness: 120 };
const HOLD_MS = 240;

const tick = () => void Haptics.selectionAsync().catch(() => {});
const bump = (style: Haptics.ImpactFeedbackStyle) => void Haptics.impactAsync(style).catch(() => {});
const softly = () => bump(Haptics.ImpactFeedbackStyle.Soft);
const firmly = () => bump(Haptics.ImpactFeedbackStyle.Medium);

interface DockProps {
  page: number;
  /** Working out what she said: the eyes look around. */
  busy?: boolean;
  onPage: (page: number) => void;
  /** Where the pages are, in pages: 2.4 is on the way from the third to the fourth. Follows the finger. */
  at: SharedValue<number>;
  onHeard: (heard: Heard) => void;
}

/**
 * bria is the dock. At rest, one dot. Touch it or pull it up and it melts into the five places she goes;
 * slide it sideways and the page follows the finger; hold it down and it listens.
 */
export function Dock({ page, busy = false, onPage, at, onHeard }: DockProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  const reach = reachFor(width);
  const restX = width / 2;
  const restY = STAGE - insets.bottom - LIFT;

  const open = useSharedValue(0);
  const rise = useSharedValue(0);
  const pullX = useSharedValue(0);
  const pullY = useSharedValue(0);
  const hover = useSharedValue(-1);
  const time = useSharedValue(20);
  const blink = useSharedValue(1);
  const held = useSharedValue(false);
  const start = useSharedValue({ open: 0, page: 0, axis: 0 });
  const [isOpen, setIsOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const voice = useVoice();
  const { level } = voice;

  // The light only moves while there is light: at rest nothing is redrawn and no battery is spent.
  const clock = useFrameCallback((frame) => {
    "worklet";
    time.set(time.get() + Math.min(50, frame.timeSincePreviousFrame ?? 16) * 0.001 * (1 + level.get() * 1.6));
  }, false);
  useEffect(() => {
    clock.setActive(listening && !calm);
  }, [clock, listening, calm]);

  useEffect(() => {
    if (calm) return;
    blink.set(withRepeat(withSequence(withDelay(3800, withTiming(0.1, { duration: 70 })), withTiming(1, { duration: 130 })), -1));
    return () => cancelAnimation(blink);
  }, [blink, calm]);

  const look = useSharedValue(0);
  useEffect(() => {
    if (busy && !calm) look.set(withRepeat(withSequence(withTiming(7, { duration: 320 }), withTiming(-7, { duration: 640 }), withTiming(0, { duration: 320 })), -1));
    else look.set(withTiming(0, { duration: 150 }));
  }, [busy, calm, look]);

  const settle = useCallback(
    (wide: boolean) => {
      setIsOpen(wide);
      hover.set(-1);
      open.set(calm ? withTiming(wide ? 1 : 0, { duration: 120 }) : withSpring(wide ? 1 : 0, SPRING));
    },
    [calm, hover, open],
  );

  const choose = useCallback(
    (i: number) => {
      firmly();
      settle(false);
      onPage(i);
    },
    [onPage, settle],
  );

  const listen = useCallback(async () => {
    firmly();
    setIsOpen(false);
    setListening(true);
    try {
      if (!(await voice.start())) {
        setListening(false);
        rise.set(withSpring(0, SOFT));
        onHeard("denied");
      }
    } catch {
      setListening(false);
      rise.set(withSpring(0, SOFT));
      onHeard("failed");
    }
  }, [onHeard, rise, voice]);

  const understood = useCallback(async () => {
    softly();
    const heard = await voice.stop();
    setListening(false);
    onHeard(heard);
  }, [onHeard, voice]);

  useEffect(() => {
    if (!isOpen) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      settle(false);
      return true;
    });
    return () => back.remove();
  }, [isOpen, settle]);

  const hold = Gesture.LongPress()
    .minDuration(HOLD_MS)
    .maxDistance(600) // the finger may wander while she talks
    .onStart(() => {
      if (open.get() > 0.3) return;
      held.set(true);
      open.set(withSpring(0, SPRING));
      rise.set(withSpring(1, SOFT));
      scheduleOnRN(listen);
    })
    .onFinalize(() => {
      if (!held.get()) return;
      held.set(false);
      rise.set(withTiming(0, { duration: 420 }));
      scheduleOnRN(understood);
    });

  const pull = Gesture.Pan()
    .minDistance(9)
    .onStart(() => {
      start.set({ open: open.get(), page: at.get(), axis: 0 });
      scheduleOnRN(softly);
    })
    .onUpdate((e) => {
      let from = start.get();
      if (from.axis === 0) {
        // The movement counts from zero once the pan starts: the direction is known a little later.
        if (Math.hypot(e.translationX, e.translationY) < 3) return;
        from = { ...from, axis: Math.abs(e.translationX) > Math.abs(e.translationY) && from.open < 0.3 ? 1 : 2 };
        start.set(from);
      }
      if (from.axis === 1) {
        pullX.set(e.translationX * 0.28);
        const next = from.page - (e.translationX / width) * 1.35;
        // Past the first and the last it gives a little and no more.
        at.set(next < 0 ? next * 0.3 : next > COUNT - 1 ? COUNT - 1 + (next - COUNT + 1) * 0.3 : next);
        return;
      }
      open.set(Math.min(1.04, Math.max(0, from.open - e.translationY / (reach * 0.85))));
      pullX.set(e.translationX * 0.12);
      pullY.set(Math.max(-26, Math.min(8, e.translationY * 0.16)));
      // `absolute` minus where the touch began, from the centre of the orb.
      const under = open.get() > 0.6 ? dropUnder(e.x - DROP * 1.4, e.y - DROP * 1.4, reach) : -1;
      if (under !== hover.get()) {
        hover.set(under);
        if (under >= 0) scheduleOnRN(tick);
      }
    })
    .onEnd((e) => {
      // Decided with where the finger left, not with the last frame drawn: a slow phone skips many.
      const from = start.get();
      const sideways = from.axis === 1 || (from.axis === 0 && from.open < 0.3 && Math.abs(e.translationX) > Math.abs(e.translationY));
      if (sideways) {
        scheduleOnRN(onPage, pageAfter(Math.round(from.page), e.translationX, e.velocityX, width));
        return;
      }
      const under = dropUnder(e.x - DROP * 1.4, e.y - DROP * 1.4, reach);
      if (under >= 0) scheduleOnRN(choose, under);
      else scheduleOnRN(settle, e.velocityY < -350 || (from.open - e.translationY / (reach * 0.85) > 0.45 && e.velocityY < 350));
    })
    .onFinalize(() => {
      pullX.set(withSpring(0, SPRING));
      pullY.set(withSpring(0, SPRING));
    });

  const tap = Gesture.Tap()
    .maxDuration(HOLD_MS)
    .onEnd(() => {
      scheduleOnRN(tick);
      scheduleOnRN(settle, open.get() < 0.5);
    });

  // The first one to recognise itself wins. Not `Exclusive`: a still finger never fails the pan, so the hold would wait forever.
  const gesture = Gesture.Race(pull, hold, tap);

  const uniforms = useDerivedValue(() => ({
    size: [width, STAGE],
    rest: [restX, restY],
    orb: [restX + pullX.get(), restY + pullY.get()],
    orbR: ORB + rise.get() * 9,
    reach,
    open: open.get(),
    time: time.get(),
    rise: Math.max(0, rise.get()),
    level: level.get(),
    hover: hover.get(),
  }));

  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(open.get(), rise.get())) * 0.55 }));
  const face = useAnimatedStyle(() => ({
    transform: [
      { translateX: pullX.get() * 1.35 + look.get() },
      { translateY: pullY.get() * 1.35 - rise.get() * 2 },
      { scale: 1 + rise.get() * 0.32 + level.get() * 0.2 },
    ],
  }));
  const eye = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.get() * (1 + level.get() * 0.25) }] }));
  const hint = useAnimatedStyle(() => ({ opacity: interpolate(rise.get(), [0.5, 1], [0, 1], "clamp") }));

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents={isOpen ? "auto" : "none"} style={[StyleSheet.absoluteFill, { backgroundColor: color.ink }, scrim]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" aria-hidden={!isOpen} style={StyleSheet.absoluteFill} onPress={() => settle(false)} />
      </Animated.View>

      <View pointerEvents="box-none" style={styles.stage}>
        {/* Only a drawing: the canvas ignores `pointerEvents` by itself and would take the touches of the page under it. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Canvas colorSpace="srgb" style={StyleSheet.absoluteFill}>
            <Fill>
              <Shader source={liquid} uniforms={uniforms} />
            </Fill>
          </Canvas>
        </View>

        <Animated.View aria-hidden={!listening} pointerEvents="none" style={[styles.hint, { bottom: STAGE - restY + 262 }, hint]}>
          <Text style={styles.hintTitle}>Te escucho</Text>
          <Text style={styles.hintText}>Suelta cuando termines</Text>
        </Animated.View>

        {SECTIONS.map((section, i) => (
          <Drop key={section.id} section={section} index={i} open={open} hover={hover} reach={reach} x={restX} y={restY} active={i === page} enabled={isOpen} onPress={() => choose(i)} />
        ))}

        <GestureDetector gesture={gesture}>
          <Animated.View
            accessible
            accessibilityRole="button"
            accessibilityLabel="bria"
            accessibilityHint="Toca para ver el menú. Mantén presionado para hablar."
            aria-expanded={isOpen}
            aria-busy={listening || busy}
            accessibilityActions={[{ name: "activate", label: isOpen ? "Cerrar el menú" : "Abrir el menú" }]}
            onAccessibilityAction={() => settle(!isOpen)}
            style={[styles.orb, { left: restX - DROP * 1.4, top: restY - DROP * 1.4 }]}
          >
            <Animated.View style={[styles.eyes, face]}>
              <Animated.View style={[styles.eye, eye]} />
              <Animated.View style={[styles.eye, eye]} />
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>
    </View>
  );
}

interface DropProps {
  section: Section;
  index: number;
  open: SharedValue<number>;
  hover: SharedValue<number>;
  reach: number;
  x: number;
  y: number;
  active: boolean;
  enabled: boolean;
  onPress: () => void;
}

/** What goes on a drop: the amber itself is drawn by the shader, underneath. */
function Drop({ section, index, open, hover, reach, x, y, active, enabled, onPress }: DropProps) {
  const Icon = section.icon;
  const place = useAnimatedStyle(() => {
    const at = dropAt(index, open.get(), reach);
    const seen = interpolate(out(open.get(), index), [0.55, 0.95], [0, 1], "clamp");
    return { opacity: seen, transform: [{ translateX: at.x }, { translateY: at.y }, { scale: (0.6 + seen * 0.4) * (hover.get() === index ? 1.14 : 1) }] };
  });
  return (
    <Animated.View pointerEvents={enabled ? "auto" : "none"} style={[styles.drop, { left: x - 44, top: y - DROP }, place]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={section.title}
        aria-selected={active}
        aria-hidden={!enabled}
        disabled={!enabled}
        onPress={onPress}
        style={styles.dropTouch}
      >
        <View style={styles.dropIcon}>
          <Icon color={color.ink} size={25} strokeWidth={2.1} />
        </View>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.dropLabel, active && { color: color.amber }]}>
          {section.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { position: "absolute", left: 0, right: 0, bottom: 0, height: STAGE },
  orb: { position: "absolute", width: DROP * 2.8, height: DROP * 2.8, alignItems: "center", justifyContent: "center" },
  eyes: { flexDirection: "row", gap: 9 },
  eye: { width: 5.5, height: 14, borderRadius: 3, backgroundColor: color.ink },
  drop: { position: "absolute", width: 88, alignItems: "center" },
  dropTouch: { alignItems: "center", width: 88 },
  dropIcon: { width: DROP * 2, height: DROP * 2, alignItems: "center", justifyContent: "center" },
  dropLabel: { marginTop: 5, color: color.onInk, fontFamily: font.strong, fontSize: 13 },
  hint: { position: "absolute", left: 24, right: 24, alignItems: "center", gap: 2 },
  hintTitle: { color: color.onInk, fontFamily: font.display, fontSize: 28, letterSpacing: -0.6 },
  hintText: { color: color.onInk, fontFamily: font.text, fontSize: 15 },
});
