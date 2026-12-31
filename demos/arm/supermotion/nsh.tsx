import { mount } from "nsh";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Extrude3D,
  Group3D,
  Light,
  Points3D,
  Scene3D,
  loadFontFile,
  useCurrentFrame,
  type Material3D,
  type Vec3,
} from "supermotion";
import { RobotArm } from "./arm-model";
import { HudOverlay } from "./hud";
import { Lab } from "./lab";
import { CLEAN_CONTOURS } from "./letter-contours";
import {
  EYE,
  clamp,
  flange,
  mat4Decompose,
  mat4TransformPoint,
  quatToEulerYXZ,
  v3Add,
  v3Scale,
} from "./math3d";
import {
  FPS,
  HEIGHT,
  REACTION_T,
  SHOW_OFF_T,
  STORY,
  WIDTH,
  cameraAt,
  dustPoints,
  expressionAt,
  focusAt,
  letterWorldAt,
  lightsLevel,
  sampleTrack,
  sparkPoints,
  type PointCloud,
} from "./story";

const LETTER_DEPTH = 0.076;
const LETTER_BEVEL = 0.012;
const LETTER_Z_SHIFT = -LETTER_DEPTH * 0.5;

const LETTER_MATERIAL: Material3D = {
  color: "#111113",
  roughness: 0.2,
  metalness: 0.0,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
};

const EMPTY_POINTS: PointCloud = { positions: [], sizes: [], colors: [] };

const DURATION_FRAMES = Math.round(STORY.duration * FPS);

const MASTER_GAIN_DB = 6.5;

function dbToVolume(db: number): number {
  return Math.pow(10, (db + MASTER_GAIN_DB) / 20);
}

function lerpHex(hexA: number, hexB: number, t: number): string {
  const c = clamp(t, 0, 1);
  const ar = (hexA >> 16) & 0xff, ag = (hexA >> 8) & 0xff, ab = hexA & 0xff;
  const br = (hexB >> 16) & 0xff, bg = (hexB >> 8) & 0xff, bb = hexB & 0xff;
  const r = Math.round(ar + (br - ar) * c);
  const g = Math.round(ag + (bg - ag) * c);
  const b = Math.round(ab + (bb - ab) * c);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function LettersLayer(props: { t: () => number }) {
  return (
    <Group3D>
      {STORY.letters.map((letter) => {
        const pose = () => {
          const m = letterWorldAt(letter, props.t(), STORY.keys, STORY.falls);
          const { pos, rot } = mat4Decompose(m);
          return { pos, rot: quatToEulerYXZ(rot) };
        };
        return (
          <Group3D position={() => pose().pos} rotation={() => pose().rot}>
            <Extrude3D
              contours={CLEAN_CONTOURS[letter.ch]}
              depth={LETTER_DEPTH}
              bevelSize={LETTER_BEVEL}
              bevelSegments={2}
              position={[0, 0, LETTER_Z_SHIFT]}
              material={LETTER_MATERIAL}
            />
          </Group3D>
        );
      })}
    </Group3D>
  );
}

function LabSceneSlice(props: { t: () => number }) {
  const t = props.t;
  const state = () => sampleTrack(STORY.keys, t());
  const q = () => state().q;
  const gap = () => state().gap;
  const face = () => expressionAt(t());
  const cam = () => cameraAt(t());
  const level = () => lightsLevel(t());
  const airColor = () => lerpHex(0x0c1220, 0xbfc3c7, level());

  const eyeLightVec = () => {
    const f = face();
    const strength = f.eye * clamp(f.lid, 0, 1);
    const fl = flange(q());
    const pos = mat4TransformPoint(fl, [EYE[0], EYE[1], EYE[2] + 0.034]);
    const dir: Vec3 = [fl[8], fl[9], fl[10]];
    const target = v3Add(pos, v3Scale(dir, 2.0));
    return { pos, target, strength };
  };

  let dustCacheT = Number.NaN;
  let dustCache: PointCloud = EMPTY_POINTS;
  const dustData = () => {
    const cur = t();
    if (cur === dustCacheT) return dustCache;
    const f = face();
    const beamStrength = f.beam * (f.eye / 7) * clamp(f.lid, 0, 1);
    dustCache = dustPoints(cur, q(), beamStrength) ?? EMPTY_POINTS;
    dustCacheT = cur;
    return dustCache;
  };

  let sparkCacheT = Number.NaN;
  let sparkCache: PointCloud = EMPTY_POINTS;
  const sparkData = () => {
    const cur = t();
    if (cur === sparkCacheT) return sparkCache;
    sparkCache = sparkPoints(cur) ?? EMPTY_POINTS;
    sparkCacheT = cur;
    return sparkCache;
  };

  return (
    <Scene3D
      width={WIDTH}
      height={HEIGHT}
      camera={cam}
      background={() => airColor()}
      environment={{ src: "assets/lab-studio.hdr" }}
      envIntensity={() => 0.6 * Math.max(level(), 0.04)}
      shadows
      antialias={4}
      toneMapping="neutral"
      exposure={0.92}
      fog={() => ({ type: "exp2", density: 0.045, color: airColor() })}
      bloom={{ threshold: 1.2, intensity: 0.4, radius: 0.025 }}
      dof={() => {
        const focus = focusAt(t());
        const maxBlur = Math.min(focus.blur * 1.6, 40);
        return {
          focusDistance: focus.distance,
          aperture: focus.blur / maxBlur,
          maxBlur: maxBlur / HEIGHT,
        };
      }}
      motionBlur={() => (t() >= SHOW_OFF_T && t() < REACTION_T ? { samples: 3, shutterAngle: 180 } : null)}
    >
      <Light
        type="directional"
        color="#fff6ea"
        intensity={() => 2.4 * level()}
        position={[1.8, 8.6, 4.2]}
        target={[0, 1.6, 0.2]}
        shadowMapSize={3072}
        shadowSoftness={3.5}
        shadowStrength={0.95}
        shadowBounds={4.0625}
      />
      <Light
        type="directional"
        color="#cfe0ff"
        intensity={() => 0.6 * level()}
        position={[-4.0, 3.0, -2.0]}
        target={[0, 0, 0]}
        castShadow={false}
      />
      <Light
        type="hemisphere"
        color="#f2f4f6"
        groundColor="#8a8680"
        intensity={() => (level() + 0.25) / Math.PI}
      />
      <Light
        type="spot"
        color="#ffd6a8"
        intensity={() => eyeLightVec().strength * 0.55}
        angle={17}
        penumbra={0.55}
        position={() => eyeLightVec().pos}
        target={() => eyeLightVec().target}
        castShadow={false}
      />
      <Light
        type="point"
        color="#ff4a00"
        intensity={() => face().ring * 0.08}
        position={[0, 0.385, 0]}
        distance={1.6}
        castShadow={false}
      />

      <Lab lightLevel={level} />
      <RobotArm q={q} gap={gap} face={face} />
      <LettersLayer t={t} />

      <Points3D
        positions={() => dustData().positions}
        colors={() => dustData().colors}
        sizes={() => dustData().sizes}
        color="#ffffff"
        blending="additive"
      />
      <Points3D
        positions={() => sparkData().positions}
        colors={() => sparkData().colors}
        sizes={() => sparkData().sizes}
        color="#ffffff"
        blending="additive"
      />
    </Scene3D>
  );
}

function ArmShow() {
  const monoReg = loadFontFile("assets/IBMPlexMono-Regular.ttf");
  const monoBold = loadFontFile("assets/IBMPlexMono-SemiBold.ttf");
  const frame = useCurrentFrame();
  const t = () => frame() / FPS;
  const cam = () => cameraAt(t());

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <LabSceneSlice t={t} />

      <HudOverlay t={t} camera={cam} monoFamily={monoReg} monoBoldFamily={monoBold} />

      <Audio src="assets/music.wav" volume={dbToVolume(-4)} trimEnd={STORY.duration} />
      <Audio src="assets/room.wav" volume={dbToVolume(-18)} fadeIn={30} trimEnd={STORY.duration} />
      <Audio src="assets/servos.wav" volume={dbToVolume(-11)} trimEnd={STORY.duration} />
      {STORY.sounds.map((s) => (
        <Audio
          src={`assets/${s.file}`}
          from={Math.max(0, Math.round(s.t * FPS))}
          volume={dbToVolume(s.gainDb)}
        />
      ))}
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="arm"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_FRAMES}
    component={ArmShow}
  />
));
