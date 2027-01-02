import { Skia } from "@shopify/react-native-skia";
import { BREEZE } from "../dock/liquid";

/** The breeze of the web's entry, calm, over the ink of the page. It fades before its top edge. */
const made = Skia.RuntimeEffect.Make(`
uniform float2 size;
uniform float2 rest;
uniform float time, rise, level;
${BREEZE}
half4 main(float2 xy) {
  float2 p = float2(xy.x / size.x, 1.0 - xy.y / size.y);
  float3 light = breeze(p) * smoothstep(1.0, 0.45, p.y) * 0.92;
  light += (hash(xy) - 0.5) / 255.0;
  float a = clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
  return half4(half3(clamp(light, 0.0, a)), half(a));
}`);
if (!made) throw new Error("The entry could not be drawn");
export const backdrop = made;
