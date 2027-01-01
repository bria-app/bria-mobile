/** Where everything of the dock is, in points. The shader (`liquid.ts`) and the views share these numbers. */
export const ORB = 29;
export const DROP = 31;
/** From the centre of the orb to each drop. */
export const REACH = 134;
/** Height of the drawing, from the bottom edge. */
export const STAGE = 470;
/** From the bottom safe area to the centre of the orb. */
export const LIFT = 46;
export const COUNT = 5;
const FIRST = 170;
const STEP = 40;

const clamp = (v: number, min: number, max: number) => {
  "worklet";
  return Math.min(max, Math.max(min, v));
};

/** How far out a drop is, 0 to 1 and a little past it when the spring overshoots. The middle one leads. */
export function out(open: number, i: number): number {
  "worklet";
  return clamp(open * 1.24 - Math.abs(i - 2) * 0.12, 0, 1.12);
}

/** The reach that fits the screen, so the side drops never touch its edge. */
export function reachFor(width: number): number {
  "worklet";
  return Math.min(REACH, width / 2 - DROP - 8);
}

/** Centre of a drop, from the centre of the orb. */
export function dropAt(i: number, open: number, reach: number): { x: number; y: number } {
  "worklet";
  const angle = ((FIRST - i * STEP) * Math.PI) / 180;
  const r = reach * out(open, i);
  return { x: Math.cos(angle) * r, y: -Math.sin(angle) * r };
}

/** The drop under the finger, or -1. Wider than what is drawn: a thumb is not a pointer. */
export function dropUnder(x: number, y: number, reach: number): number {
  "worklet";
  let best = -1;
  let nearest = 46;
  for (let i = 0; i < COUNT; i++) {
    const at = dropAt(i, 1, reach);
    const far = Math.hypot(x - at.x, y - at.y);
    if (far < nearest) {
      best = i;
      nearest = far;
    }
  }
  return best;
}

/** Which page a sideways drag ends on: by distance, or by a quick flick. Never more than one away. */
export function pageAfter(from: number, drag: number, velocity: number, width: number): number {
  "worklet";
  const flick = Math.abs(velocity) > 500 && Math.abs(drag) > 12;
  const moved = flick || Math.abs(drag) > width * 0.22;
  return moved ? clamp(from - Math.sign(drag), 0, COUNT - 1) : from;
}
