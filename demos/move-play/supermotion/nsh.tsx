import { AbsoluteFill, Composition, Extrude3D, Light, Mesh, physics, Scene3D, Svg, useBake, useCurrentFrame, createRandom, type PhysicsBodies, type Vec3 } from "supermotion";
import { mount } from "nsh";

const W = 960;
const H = 540;
const LOOP = 150;
const HALF = 75;
const LEAD = 24;
const BURST = 67;
const GONE = 98;
const DEPTH = 0.85;
const TAU = Math.PI * 2;
const TALL = 1.14;
const HALFH = TALL;
// The hull is deeper at the bottom than the drawn letter, so letters land upright.
const FOOT = 1;

type Ring = [number, number][];
const arc = (cx: number, cy: number, r: number, from: number, to: number, n: number): Ring =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

const GLYPHS: Record<string, Ring[]> = {
  M: [[[-0.95, -1], [-0.45, -1], [-0.45, 0.2], [0, -0.4], [0.45, 0.2], [0.45, -1], [0.95, -1], [0.95, 1], [0.45, 1], [0, 0.4], [-0.45, 1], [-0.95, 1]]],
  O: [arc(0, 0, 1.02, 0, 350, 35), arc(0, 0, 0.47, 0, 350, 35)],
  V: [[[-1.04, 1], [-0.48, 1], [0, -0.2], [0.48, 1], [1.04, 1], [0.45, -1], [-0.45, -1]]],
  E: [[[-0.75, -1], [0.75, -1], [0.75, -0.54], [-0.23, -0.54], [-0.23, -0.23], [0.6, -0.23], [0.6, 0.23], [-0.23, 0.23], [-0.23, 0.54], [0.75, 0.54], [0.75, 1], [-0.75, 1]]],
  P: [[[-0.75, -1], [-0.22, -1], [-0.22, -0.32], ...arc(0.17, 0.34, 0.66, -90, 90, 16), [-0.75, 1]], [[-0.22, 0.12], ...arc(0.14, 0.34, 0.22, -90, 90, 10), [-0.22, 0.56]]],
  L: [[[-0.75, -1], [0.75, -1], [0.75, -0.5], [-0.2, -0.5], [-0.2, 1], [-0.75, 1]]],
  A: [[[-1.02, -1], [-0.48, -1], [-0.34, -0.56], [0.34, -0.56], [0.48, -1], [1.02, -1], [0.36, 1], [-0.36, 1]], [[-0.2, -0.14], [0.2, -0.14], [0, 0.48]]],
  Y: [[[-1.04, 1], [-0.42, 1], [0, 0.34], [0.42, 1], [1.04, 1], [0.42, -0.1], [0.42, -1], [-0.42, -1], [-0.42, -0.1]]],
};

for (const rings of Object.values(GLYPHS)) for (const ring of rings) for (const p of ring) p[1] *= TALL;

const WORDS = [
  { text: "MOVE", colors: ["#ffe13a", "#ff4f8b", "#2ee6c0", "#ff9126"], tilt: [0, 0, 0, 0] },
  { text: "PLAY", colors: ["#ffffff", "#ffe13a", "#33d2ff", "#8af25c"], tilt: [0, 0, 0, 0] },
];
const CANDY = ["#ffd23f", "#ff4f8b", "#2ee6c0", "#ff8a30", "#33d2ff", "#ffffff"];
const KINDS = 30;
const SLOTS = [-3.5, -1.17, 1.17, 3.5];

function stage(word: number) {
  const random = createRandom("candy" + word);
  const bodies: Record<string, PhysicsBodies> = {
    slab: { shape: "box", size: [10.4, 0.5, 2.8], type: "fixed", positions: [0, -0.27, 0.2] },
  };
  const rail = (z: number): PhysicsBodies => ({ shape: "box", size: [10.4, 0.7, 0.04], type: "fixed", positions: [0, 0.35, z] });
  const candy: Record<string, PhysicsBodies> = { slab: bodies.slab, front: rail(0.6), back: rail(-0.55) };
  WORDS[word].text.split("").forEach((char, i) => {
    bodies["l" + i] = {
      shape: "hull",
      points: [-1, 1].flatMap((side) => [[-1, -HALFH], [1, -HALFH], [1, HALFH], [-1, HALFH]].map(([x, y]): Vec3 => [x, y, side * (y < 0 ? FOOT : DEPTH / 2)])),
      positions: [SLOTS[i], HALFH + 3.6 + i * 0.25, 0],
      rotations: [0, 0, WORDS[word].tilt[i]],
      start: i * 3,
      restitution: 0.04,
      friction: 0.8,
    };
  });
  CANDY.forEach((_, c) => {
    candy["c" + c] = {
      shape: "sphere",
      radius: 0.15,
      density: 14,
      restitution: 0.55,
      positions: Array.from({ length: 5 }, (_, i): Vec3 => [-4.7 + (i * 6 + c) * 0.32 + random.next() * 0.1, 3 + random.next() * 4, (i * 6 + c) % 3 === 0 ? 1 + random.next() * 0.45 : -0.75 - random.next() * 0.3]),
      start: Array.from({ length: 5 }, () => Math.floor(random.next() * 26)),
    };
  });
  const bake = (set: Record<string, PhysicsBodies>, strength: number) => physics({ gravity: [0, -16, 0], bodies: set, burst: [{ frame: BURST, position: [0.2, -1.4, -1.5], strength, radius: 13 }] });
  return { letters: bake(bodies, 95), candy: bake(candy, 30) };
}

const shade = (id: number, f: number): number => (((f + LEAD - id * HALF) % LOOP) + LOOP) % LOOP;

function Word(props: { id: number; bake: string }) {
  const world = useBake(props.bake);
  const sweets = useBake(props.bake + "c");
  const frame = useCurrentFrame();
  const t = () => shade(props.id, frame());
  const look = (color: string) => ({ color, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, emissive: color, emissiveIntensity: 0.22 });
  const set = WORDS[props.id];
  return (
    <>
      {set.text.split("").map((char, i) => (
        <Extrude3D contours={GLYPHS[char]} depth={DEPTH} bevelSize={0.07} bevelSegments={4} instances={t() < GONE ? world.instances("l" + i, t()) : []} material={look(set.colors[i])} />
      ))}
      {CANDY.map((color, c) => (
        <Mesh geometry="sphere" instances={t() < GONE ? sweets.instances("c" + c, t()) : []} material={look(color)} />
      ))}
    </>
  );
}

const drift = createRandom("drift");
const FLOATERS = Array.from({ length: KINDS }, (_, i) => ({
  x: -9 + drift.next() * 18,
  y: drift.next() * 12,
  z: -3.5 - drift.next() * 4,
  s: 0.14 + drift.next() * 0.26,
  laps: 1 + Math.floor(drift.next() * 2),
  phase: drift.next() * 360,
  color: CANDY[i % CANDY.length],
  ring: i % 3 === 0,
}));

const GROUNDS = [
  ["#4b22c9", "#5e35e0", "#1d0b63"],
  ["#f0356b", "#ff5a7a", "#8c0f45"],
];

function burstAge(f: number) {
  const first = BURST - LEAD;
  const since = (at: number) => (f - at + LOOP) % LOOP;
  const a = since(first);
  const b = since(first + HALF);
  return a < b ? { age: a, now: 1, before: 0 } : { age: b, now: 0, before: 1 };
}

function backdrop(f: number) {
  const spin = (f / LOOP) * 90;
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * TAU) / 16;
    const b = a + TAU / 32;
    return "M0 0L" + (900 * Math.cos(a)).toFixed(1) + " " + (900 * Math.sin(a)).toFixed(1) + "L" + (900 * Math.cos(b)).toFixed(1) + " " + (900 * Math.sin(b)).toFixed(1) + "Z";
  }).join("");
  const layer = (g: string[], clip: string) =>
    '<g ' + clip + '><rect width="960" height="540" fill="' + g[0] + '"/><path transform="translate(480 300) rotate(' + spin.toFixed(3) + ')" fill="' + g[1] + '" d="' + rays + '"/></g>';
  const { age, now, before } = burstAge(f);
  const p = Math.min(1, age / 11);
  const r = 40 + 620 * (1 - Math.pow(1 - p, 3));
  const ring = p < 1 ? '<circle cx="480" cy="330" r="' + r.toFixed(1) + '" fill="none" stroke="#fff6d8" stroke-width="' + (46 * (1 - p)).toFixed(1) + '"/>' : "";
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><defs><clipPath id="c"><circle cx="480" cy="330" r="' + r.toFixed(1) + '"/></clipPath>' +
    '<radialGradient id="v" cx="0.5" cy="0.55" r="0.65"><stop offset="0.35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#12032e" stop-opacity="0.62"/></radialGradient></defs>' +
    (p < 1 ? layer(GROUNDS[before], "") : "") +
    layer(GROUNDS[now], p < 1 ? 'clip-path="url(#c)"' : "") +
    ring +
    '<rect width="960" height="540" fill="url(#v)"/></svg>'
  );
}

function Hero() {
  const frame = useCurrentFrame();
  const camera = () => {
    const f = frame();
    const u = (f / LOOP) * TAU;
    const { age } = burstAge(f);
    const kick = Math.exp(-age / 4);
    return {
      position: [Math.sin(u) * 1.7 + Math.sin(age * 2.3) * 0.12 * kick, 2.5 + Math.cos(u * 2) * 0.25 + Math.cos(age * 2.9) * 0.14 * kick, 11.7 - 0.45 * Math.cos(u * 2) + 0.8 * kick] as Vec3,
      target: [0, 1.25, 0] as Vec3,
      fov: 31,
    };
  };
  return (
    <AbsoluteFill style={{ backgroundColor: GROUNDS[0][0] }}>
      <Svg src={() => backdrop(frame())} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />
      <Scene3D width={W} height={H} camera={camera()} environment="studio" shadows antialias={4} toneMapping="neutral" envIntensity={0.85} bloom={{ threshold: 1.15, intensity: 0.35, radius: 0.02 }}>
        <Light type="directional" position={[3, 7, 6]} intensity={2.1} />
        <Light type="directional" position={[-6, 3, -4]} color="#8fd8ff" intensity={1.3} castShadow={false} />
        <Mesh geometry="roundedBox" args={[10.4, 0.5, 2.8, 0.2]} position={[0, -0.27, 0.2]} material={{ color: "#ffffff", roughness: 0.2, clearcoat: 1, emissive: "#d9d2ff", emissiveIntensity: 0.35 }} />
        {FLOATERS.map((o) => (
          <Mesh
            geometry={o.ring ? "torus" : "sphere"}
            args={o.ring ? [o.s, o.s * 0.38] : [o.s * 0.8]}
            position={[o.x, ((o.y + (frame() / LOOP) * 12 * o.laps) % 12) - 4, o.z]}
            rotation={[o.phase + (frame() / LOOP) * 360 * o.laps, o.phase, 0]}
            castShadow={false}
            material={{ color: o.color, roughness: 0.25, clearcoat: 1 }}
          />
        ))}
        <Word id={0} bake="a" />
        <Word id={1} bake="b" />
      </Scene3D>
    </AbsoluteFill>
  );
}

const A = stage(0);
const B = stage(1);

mount(() => <Composition id="hero" width={W} height={H} fps={30} durationInFrames={LOOP} component={Hero} bakes={{ a: A.letters, ac: A.candy, b: B.letters, bc: B.candy }} />);
