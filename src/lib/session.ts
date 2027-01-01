import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/** The keys of the session, in the phone's protected storage. In a browser (only to preview) they live in memory. */
export interface Session {
  access: string;
  refresh: string;
}

const KEY = "bria.session";
let current: Session | null = null;

export const session = () => current;

export async function loadSession(): Promise<Session | null> {
  if (Platform.OS !== "web") {
    try {
      current = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? "null") as Session | null;
    } catch {
      current = null; // unreadable after restoring a phone: sign in again
    }
  }
  return current;
}

export async function keepSession(next: Session | null): Promise<void> {
  current = next;
  if (Platform.OS === "web") return;
  if (next) await SecureStore.setItemAsync(KEY, JSON.stringify(next));
  else await SecureStore.deleteItemAsync(KEY);
}
