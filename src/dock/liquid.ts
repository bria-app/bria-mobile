import { Skia } from "@shopify/react-native-skia";
import { COUNT, DROP } from "./geometry";

/**
 * The ribbons of the web (bria-web, Breeze.tsx). Whoever draws them gives `size`, `rest` (the ground is a
 * little over it), `time`, `rise` (how far they have come up) and `level` (how much they move).
 */
export const BREEZE = `
float hash(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float2 p) {
  float2 i = floor(p); float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float3 breeze(float2 p) {
  float x = (p.x - 0.5) * max(size.x / size.y, 0.9);
  float up = clamp(rise * 1.6 - abs(p.x - 0.5) * 1.2 * (1.0 - min(rise, 1.0)) - 0.6 * min(rise, 1.0), 0.0, 1.4);
  float ground = (size.y - rest.y) / size.y + 0.17;
  float3 light = float3(0.0);
  for (int n = 0; n < 5; n++) {
    float i = float(n);
    float sway = sin(x * (1.5 + i * 0.55) + time * (0.42 + i * 0.12) + i * 1.9) * 0.05
               + (noise(float2(x * 1.7 - time * 0.16 + i * 7.0, time * 0.2 + i * 3.0)) - 0.5) * 0.19;
    sway *= 0.65 + level * 1.15;
    float crest = mix(-0.2, ground + (i - 1.5) * 0.026 + level * 0.1 + sway, up);
    float d = p.y - crest;
    float veil = d > 0.0 ? exp(-d * (10.0 - level * 4.0)) : exp(d * 13.0);
    float threads = 0.35 + 0.65 * noise(float2(x * (7.0 + i * 2.0) + sway * 22.0 + i * 13.0, time * 0.35 + p.y * 1.5));
    float3 tint = i < 1.0 ? float3(0.95, 0.30, 0.10) : i < 2.0 ? float3(1.0, 0.46, 0.12) : i < 3.0 ? float3(0.96, 0.62, 0.16) : i < 4.0 ? float3(0.96, 0.72, 0.24) : float3(0.95, 0.40, 0.26);
    light += tint * veil * threads * (0.26 + level * 0.16);
  }
  light *= smoothstep(0.0, 0.25, up);
  return 1.0 - exp(-light * 1.25);
}
`;

/**
 * The whole dock in one pass on the graphics chip: the breeze that follows the voice and, over it, bria's
 * dot, which melts into drops. The ribbons are the ones of the web (bria-web, Breeze.tsx).
 */
const SOURCE = `
uniform float2 size;
uniform float2 orb;
uniform float2 rest;
uniform float orbR, reach, open, time, rise, level, hover;

${BREEZE}
float melt(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

half4 main(float2 xy) {
  float awake = max(min(rise, 1.0), min(open, 1.0));
  float2 p = float2(xy.x / size.x, 1.0 - xy.y / size.y);

  // Dark ground under the lights, gone before the top edge: no seam over the screen.
  float shade = awake * 0.94 * smoothstep(1.0, 0.72, p.y);
  float3 color = float3(0.071, 0.075, 0.09) * shade;
  float alpha = shade;
  if (rise > 0.01) {
    float3 light = breeze(p) * smoothstep(1.0, 0.8, p.y);
    light += (hash(xy) - 0.5) / 255.0;
    float a = clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
    color = color * (1.0 - a) + clamp(light, 0.0, 1.0);
    alpha = alpha + a * (1.0 - alpha);
  }

  float d = length(xy - orb) - orbR * (1.0 + level * 0.22);
  if (open > 0.005) {
    float k = mix(36.0, 9.0, smoothstep(0.55, 1.0, open));
    for (int n = 0; n < ${COUNT}; n++) {
      float i = float(n);
      float far = clamp(open * 1.24 - abs(i - 2.0) * 0.12, 0.0, 1.12);
      float angle = radians(170.0 - i * 40.0);
      float2 at = rest + float2(cos(angle), -sin(angle)) * reach * far;
      float r = ${DROP.toFixed(1)} * smoothstep(0.0, 0.7, far) * (abs(hover - i) < 0.5 ? 1.17 : 1.0);
      if (r > 1.0) d = melt(d, length(xy - at) - r, k);
    }
  }
  // Flat and sharp like the brand's dot, with a thread of light where it bends.
  float3 amber = mix(float3(1.0, 0.82, 0.47), float3(0.961, 0.722, 0.239), smoothstep(0.0, 4.0, -d));
  float body = clamp(0.5 - d, 0.0, 1.0);
  float glow = exp(-max(d, 0.0) / 11.0) * 0.2 * awake * (1.0 - body);
  // At rest it floats over the page: a soft shadow, only under the dot.
  float under = length(xy - orb - float2(0.0, 7.0)) - orbR + 4.0;
  float shadow = 0.2 * (1.0 - smoothstep(-6.0, 18.0, under)) * (1.0 - awake) * (1.0 - body);
  color = color * (1.0 - body) * (1.0 - glow) + amber * body + float3(0.96, 0.66, 0.2) * glow;
  alpha = max(alpha * (1.0 - body) + body, max(glow, shadow));
  return half4(half3(clamp(color, 0.0, alpha)), half(alpha));
}`;

const made = Skia.RuntimeEffect.Make(SOURCE);
if (!made) throw new Error("The dock could not be drawn");
export const liquid = made;
