import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, font } from "./theme";

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: "main" | "quiet" | "danger";
  busy?: boolean;
  disabled?: boolean;
}

export function Button({ label, onPress, kind = "main", busy = false, disabled = false }: ButtonProps) {
  const off = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={busy}
      aria-disabled={off}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, kind === "main" ? styles.main : styles.quiet, pressed && styles.pressed, disabled && { opacity: 0.45 }]}
    >
      {busy ? <ActivityIndicator color={color.ink} /> : <Text style={[styles.buttonText, kind === "danger" && { color: color.danger }]}>{label}</Text>}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
}

export function Field({ label, style, ...input }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={color.soft} selectionColor={color.amber} {...input} style={[styles.input, style]} />
    </View>
  );
}

interface ChipProps {
  label: string;
  on?: boolean;
  /** Something that is still to be said. */
  empty?: boolean;
  onPress?: () => void;
}

export function Chip({ label, on = false, empty = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={on}
      disabled={!onPress}
      hitSlop={6}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn, empty && styles.chipEmpty]}
    >
      <Text style={[styles.chipText, empty && { color: color.soft }]}>{label}</Text>
    </Pressable>
  );
}

interface ToggleProps {
  label: string;
  text?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/** The whole row turns it on and off, not only the little switch. */
export function Toggle({ label, text, on, onChange }: ToggleProps) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={text} aria-checked={on} onPress={() => onChange(!on)} style={styles.toggle}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.toggleText}>{label}</Text>
        {text ? <Text style={styles.toggleHint}>{text}</Text> : null}
      </View>
      <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
        <Switch value={on} focusable={false} trackColor={{ false: color.line, true: color.amber }} thumbColor={color.surface} ios_backgroundColor={color.line} {...(Platform.OS === "web" ? { activeThumbColor: color.surface } : {})} />
      </View>
    </Pressable>
  );
}

interface SheetProps {
  title: string;
  text?: string;
  onClose: () => void;
  children: ReactNode;
  /** Stays in sight under what scrolls. */
  footer?: ReactNode;
}

export function Sheet({ title, text, onClose, children, footer }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.back}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
            <View style={{ gap: 4 }}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              {text ? <Text style={styles.text}>{text}</Text> : null}
            </View>
            {children}
          </ScrollView>
          {footer ? <View style={{ gap: 8, paddingTop: 12 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  main: { backgroundColor: color.amber },
  quiet: { backgroundColor: color.paper, borderWidth: 1, borderColor: color.line },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  buttonText: { color: color.ink, fontFamily: font.strong, fontSize: 17 },
  field: { gap: 6 },
  label: { color: color.soft, fontFamily: font.strong, fontSize: 14 },
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, color: color.text, fontFamily: font.text, fontSize: 17, paddingHorizontal: 16 },
  chip: { minHeight: 36, justifyContent: "center", borderRadius: 18, backgroundColor: color.paper, borderWidth: 1, borderColor: color.line, paddingHorizontal: 13 },
  chipOn: { backgroundColor: color.amber, borderColor: color.amber },
  chipEmpty: { backgroundColor: "transparent", borderStyle: "dashed", borderColor: color.faint },
  chipText: { color: color.text, fontFamily: font.strong, fontSize: 14 },
  toggle: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 14 },
  toggleText: { color: color.text, fontFamily: font.strong, fontSize: 17 },
  toggleHint: { color: color.soft, fontFamily: font.text, fontSize: 14, lineHeight: 19 },
  back: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(18,19,23,0.55)" },
  sheet: { maxHeight: "88%", borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: color.surface, paddingHorizontal: 22, paddingTop: 10 },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: color.line, marginBottom: 14 },
  title: { color: color.text, fontFamily: font.display, fontSize: 27, letterSpacing: -0.7 },
  text: { color: color.soft, fontFamily: font.text, fontSize: 16, lineHeight: 23 },
});
