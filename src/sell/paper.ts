import { Linking, Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as SecureStore from "expo-secure-store";
import { authorization, url } from "../lib/api";

export type Paper = 80 | 58;
const KEY = "bria.paper";

export async function savedPaper(): Promise<Paper> {
  if (Platform.OS === "web") return 80;
  return (await SecureStore.getItemAsync(KEY).catch(() => null)) === "58" ? 58 : 80;
}
export const savePaper = (paper: Paper) => (Platform.OS === "web" ? Promise.resolve() : SecureStore.setItemAsync(KEY, String(paper)));

/** Opens the phone's own printing, with the PDF already at the size of the paper. */
export async function printComprobante(id: string, paper: Paper): Promise<void> {
  const from = url(`/electronic-documents/${id}/pdf?width=${paper}`);
  if (Platform.OS === "web") {
    const res = await fetch(from, { headers: authorization() });
    if (!res.ok) throw new Error("No se pudo preparar la impresión. Inténtalo otra vez.");
    await Linking.openURL(URL.createObjectURL(await res.blob()));
    return;
  }
  let file: File;
  try {
    file = await File.downloadFileAsync(from, new File(Paths.cache, `comprobante-${paper}.pdf`), { headers: authorization(), idempotent: true });
  } catch {
    throw new Error("No se pudo preparar la impresión. Revisa tu internet.");
  }
  try {
    await Print.printAsync({ uri: file.uri });
  } catch {
    // she closed the dialog: nothing to say
  }
}
