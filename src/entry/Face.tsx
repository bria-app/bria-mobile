import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import { color } from "../theme";

export const FACE = 92;

interface FaceProps {
  /** −1 to 1, or null when she looks at whoever is in front. */
  gaze: number | null;
  /** She does not look at passwords. */
  shut: boolean;
  /** Grows each time something went wrong: she shakes her head. */
  no: number;
  busy: boolean;
}

/** bria, in person. */
export function Face({ gaze, shut, no, busy }: FaceProps) {
  const calm = useReducedMotion();
  const [x, y] = [useSharedValue(0), useSharedValue(0)];
  const lid = useSharedValue(1);
  const blink = useSharedValue(1);
  const shake = useSharedValue(0);
  const float = useSharedValue(0);

  useEffect(() => {
    if (calm) return;
    blink.set(withRepeat(withSequence(withDelay(3600, withTiming(0.08, { duration: 70 })), withTiming(1, { duration: 130 })), -1));
    float.set(withRepeat(withSequence(withTiming(-4, { duration: 2100 }), withTiming(0, { duration: 2100 })), -1));
    return () => {
      cancelAnimation(blink);
      cancelAnimation(float);
    };
  }, [blink, calm, float]);
  useEffect(() => {
    if (busy && !calm) {
      x.set(withRepeat(withSequence(withTiming(10, { duration: 300 }), withTiming(-10, { duration: 600 }), withTiming(0, { duration: 300 })), -1));
      y.set(withTiming(0));
      return;
    }
    const soft = { damping: 16, stiffness: 170 };
    x.set(withSpring(gaze === null ? 0 : gaze * 12, soft));
    y.set(withSpring(gaze === null ? 0 : 8, soft));
  }, [busy, calm, gaze, x, y]);
  useEffect(() => {
    lid.set(withTiming(shut ? 0.13 : 1, { duration: 170 }));
  }, [lid, shut]);
  useEffect(() => {
    if (no) shake.set(withSequence(withTiming(-9, { duration: 60 }), withTiming(9, { duration: 90 }), withTiming(-7, { duration: 80 }), withSpring(0, { damping: 9, stiffness: 320 })));
  }, [no, shake]);

  const head = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }, { translateY: float.get() }] }));
  const eyes = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() + shake.get() * 0.6 }, { translateY: y.get() }] }));
  const eye = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.min(lid.get(), blink.get()) }] }));
  return (
    <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.head, head]}>
      <Animated.View style={[styles.eyes, eyes]}>
        <Animated.View style={[styles.eye, eye]} />
        <Animated.View style={[styles.eye, eye]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { width: FACE, height: FACE, borderRadius: FACE / 2, backgroundColor: color.amber, alignItems: "center", justifyContent: "center" },
  eyes: { flexDirection: "row", gap: FACE * 0.155 },
  eye: { width: FACE * 0.095, height: FACE * 0.24, borderRadius: FACE * 0.05, backgroundColor: color.ink },
});
