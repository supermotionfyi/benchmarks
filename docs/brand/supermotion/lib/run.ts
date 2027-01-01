import { planted, tracks, trailing, type Plant } from "./move";
import type { P, Pose } from "./rig";

type Row = [number, ...number[]];
const LOOP = 40;
const STEP = 20;
const BEAT = 38.71;
export const STRIDE = 600;
const HIP_BACK = -130;
const AT = 80;
const GROUND_HIP = -414;

const cycle = (rows: Row[], shift: number): Row[] => {
  const out: Row[] = [];
  for (let b = -3; b < 7; b++)
    for (const [u, ...v] of rows) out.push([((b + shift) * BEAT + u) * (LOOP / BEAT), ...v]);
  return out;
};
const LEG: Row[] = [[0, 32, 58, -4], [6, 50, 90, 4], [11, 98, 122, 40], [15, 124, 144, 74], [21, 142, 198, 144], [28, 80, 194, 118], [33.5, 8, 98, 10]];
const T = tracks({
  torso: cycle([[0, -53], [5, -58], [13, -49], [19.35, -53], [24.4, -58], [32.4, -49]], 0),
  head: cycle([[0, 0], [10, 4], [19.35, 0], [29, 4]], 0),
  nl: cycle(LEG, 0),
  fl: cycle(LEG, 0.5),
  na: cycle([[0, 166, 150, 146], [10, 158, 138, 134], [19.35, 124, 100, 94], [29, 142, 122, 116]], 0),
  fa: cycle([[0, 26, -56, -54], [8, 52, -28, -32], [19.35, 128, 58, 48], [29, 78, 2, -6]], 0),
  blade: cycle([[0, 192], [10, 188], [19.35, 176], [29, 182]], 0),
});
const three = (key: string, f: number) => T(key, f) as [number, number, number];
const one = (key: string, f: number) => T(key, f)[0] ?? 0;
const bare = (f: number): Pose => ({
  torso: one("torso", f), head: one("head", f),
  near: { a: three("na", f) }, far: { a: three("fa", f) },
  nearLeg: { a: three("nl", f) }, farLeg: { a: three("fl", f) },
  blade: one("blade", f), bladeS: 0.95, tails: [],
});

const contacts = Array.from({ length: 18 }, (_, i) => ({ k: i - 5, f: (i - 5) * STEP, x: (i - 5) * STRIDE }));
const HIP = tracks({
  x: contacts.map((c): Row => [c.f, c.x + HIP_BACK]),
  y: contacts.flatMap((c): Row[] => [[c.f, GROUND_HIP], [c.f + 5, GROUND_HIP + 26], [c.f + 15, GROUND_HIP - 32]]),
});
const root = (f: number): P => [HIP("x", f)[0] ?? 0, HIP("y", f)[0] ?? 0];
const plants = contacts.map((c): Plant => ({ leg: c.k % 2 ? "f" : "n", from: c.f, to: c.f + 11, at: [c.x, 0] }));
const rig = planted({ bare, hip: root, scale: 1, plants });
const trail = trailing(root, bare, { wind: [-6, 0] });

const mod = (v: number, n: number) => ((v % n) + n) % n;
const memo = new Map<number, { pose: Pose; y: number }>();
export function runner(phase: number) {
  const q = Math.round(mod(phase, 2) * STEP * 20) / 20;
  const kept = memo.get(q);
  if (kept) return kept;
  const f = AT + q;
  const made = { pose: { ...rig.pose(f), ...trail(f) }, y: root(f)[1] };
  memo.set(q, made);
  return made;
}
