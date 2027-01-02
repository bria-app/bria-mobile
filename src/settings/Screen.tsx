import { useEffect, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import Animated, { FadeIn, SlideInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, font } from "../theme";

interface ScreenProps {
  title: string;
  text?: string;
  onBack: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** A whole page over everything else, with its way back: the arrow or the phone's own gesture. */
export function Screen({ title, text, onBack, children, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => back.remove();
  }, [onBack]);
  return (
    <Animated.View accessibilityViewIsModal entering={Platform.OS === "web" ? FadeIn.duration(140) : SlideInRight.duration(220)} style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Volver" hitSlop={8} onPress={onBack} style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}>
            <ChevronLeft color={color.text} size={24} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 18, paddingBottom: 28, gap: 18 }}>
          <View style={{ gap: 6 }}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {text ? <Text style={styles.text}>{text}</Text> : null}
          </View>
          {children}
        </ScrollView>
        {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

export function Line({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} onPress={onPress} style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name}>{title}</Text>
        <Text numberOfLines={2} style={styles.detail}>{detail}</Text>
      </View>
      <ChevronRight color={color.faint} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: color.paper },
  back: { width: 46, height: 46, marginLeft: -6, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  title: { color: color.text, fontFamily: font.display, fontSize: 34, letterSpacing: -1.1 },
  text: { color: color.soft, fontFamily: font.text, fontSize: 16, lineHeight: 23 },
  footer: { gap: 8, paddingTop: 12, paddingHorizontal: 18, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.paper },
  line: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface, paddingHorizontal: 18, paddingVertical: 13 },
  name: { color: color.text, fontFamily: font.strong, fontSize: 18 },
  detail: { color: color.soft, fontFamily: font.text, fontSize: 15, lineHeight: 20 },
});
