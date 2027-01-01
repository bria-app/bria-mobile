import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { signIn } from "./lib/api";
import { color, font } from "./theme";
import { Button, Field } from "./ui";

export function Login({ onIn }: { onIn: () => void }) {
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function enter() {
    setBusy(true);
    setError("");
    try {
      await signIn(who.trim(), password);
      onIn();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.page}>
      <View style={styles.face}>
        <View style={styles.eye} />
        <View style={styles.eye} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>Hola, soy bria</Text>
      <View style={styles.card}>
        <Field label="Correo o usuario" value={who} onChangeText={setWho} autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={() => void enter()} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Button label="Entrar" busy={busy} disabled={!who.trim() || !password} onPress={() => void enter()} />
        <Pressable accessibilityRole="link" style={styles.forgot} onPress={() => void Linking.openURL("https://bria-web.vercel.app/login")}>
          <Text style={styles.forgotText}>Olvidé mi contraseña</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", backgroundColor: color.ink, padding: 22, gap: 18 },
  face: { width: 74, height: 74, borderRadius: 37, backgroundColor: color.amber, flexDirection: "row", gap: 11, alignItems: "center", justifyContent: "center" },
  eye: { width: 7, height: 18, borderRadius: 4, backgroundColor: color.ink },
  title: { color: color.onInk, fontFamily: font.display, fontSize: 38, letterSpacing: -1.2 },
  card: { gap: 16, borderRadius: 28, backgroundColor: color.surface, padding: 20 },
  error: { color: color.danger, fontFamily: font.strong, fontSize: 15, lineHeight: 21 },
  forgot: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  forgotText: { color: color.accentText, fontFamily: font.strong, fontSize: 15 },
});
