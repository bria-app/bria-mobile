import type { ComponentRef, Ref } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { ArrowRight, Eye, EyeOff } from "lucide-react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { color, font } from "../theme";

interface LineProps extends Omit<TextInputProps, "ref"> {
  label: string;
  input: Ref<ComponentRef<typeof TextInput>>;
  /** Whether it can go on: then the arrow lights up. */
  ready: boolean;
  busy: boolean;
  onGo: () => void;
  /** Only for passwords. */
  seen?: boolean;
  onSee?: () => void;
}

/** Her answer: written big on a line, and an arrow to go on. No box. */
export function Line({ label, input, ready, busy, onGo, seen, onSee, style, ...rest }: LineProps) {
  const thread = useAnimatedStyle(() => ({ opacity: withTiming(ready ? 1 : 0.28, { duration: 220 }) }));
  const go = useAnimatedStyle(() => ({ opacity: withTiming(ready || busy ? 1 : 0.3, { duration: 180 }), transform: [{ scale: withTiming(ready || busy ? 1 : 0.9, { duration: 180 }) }] }));
  return (
    <View>
      <View style={styles.row}>
        <TextInput
          ref={input}
          accessibilityLabel={label}
          placeholderTextColor="rgba(244,245,247,0.34)"
          selectionColor={color.amber}
          cursorColor={color.amber}
          keyboardAppearance="dark"
          returnKeyType="go"
          submitBehavior="submit"
          onSubmitEditing={() => ready && !busy && onGo()}
          {...rest}
          style={[styles.input, bare, style]}
        />
        {onSee && (
          <Pressable accessibilityRole="button" accessibilityLabel={seen ? "Ocultar la contraseña" : "Ver la contraseña"} hitSlop={6} onPress={onSee} style={styles.see}>
            {seen ? <EyeOff color={color.onInk} size={21} /> : <Eye color={color.onInk} size={21} />}
          </Pressable>
        )}
        <Animated.View style={go}>
          <Pressable accessibilityRole="button" accessibilityLabel="Continuar" aria-busy={busy} aria-disabled={!ready || busy} disabled={!ready || busy} onPress={onGo} style={({ pressed }) => [styles.go, pressed && { transform: [{ scale: 0.94 }] }]}>
            {busy ? <ActivityIndicator color={color.ink} /> : <ArrowRight color={color.ink} size={25} strokeWidth={2.4} />}
          </Pressable>
        </Animated.View>
      </View>
      <Animated.View style={[styles.thread, thread]} />
    </View>
  );
}

// Browsers draw their own frame on what is being written.
const bare = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null;

const styles = StyleSheet.create({
  row: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 60, color: color.onInk, fontFamily: font.strong, fontSize: 24, letterSpacing: -0.4, padding: 0 },
  see: { width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: 0.75 },
  go: { width: 54, height: 54, borderRadius: 27, backgroundColor: color.amber, alignItems: "center", justifyContent: "center" },
  thread: { height: 2, borderRadius: 1, backgroundColor: color.amber },
});
