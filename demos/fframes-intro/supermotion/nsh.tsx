import { Canvas, mount, View } from "nsh";
import {
  AbsoluteFill,
  Audio,
  Composition,
  loadFontFile,
  RuntimeShader,
  Sequence,
  useCurrentFrame,
} from "supermotion";

import {
  beatTime,
  DROPS,
  FPS,
  gbeat,
  gsec,
  HEIGHT,
  prog,
  pulse,
  PUMPING,
  remEuclid,
  SCENE_WINDOWS,
  SECTIONS,
  TOTAL_FRAMES,
  TOTAL_SECONDS,
  WIDTH,
} from "./beat";
import { CARD_BEATS } from "./facts";
import { CodeScene, GpuScene, ImageScene, OriginScene, PromptScene, ShaderScene, TextScene, VideoScene } from "./scenes-a";
import { AgentsScene, BenchmarkScene, DoneScene, OutroScene, PreviewScene, RecapScene, RenderScene, ScaleScene } from "./scenes-b";
import { GRAIN_SKSL } from "./shaders";
import { BG, BONE, drawCorners, drawLabel, ORANGE, timecode } from "./ui";

const FULL_RES: readonly [number, number, number] = [WIDTH, HEIGHT, 1];

const FONT_FILES: readonly string[] = [
  "assets/Anton-Regular.ttf",
  "assets/ArchivoBlack-Regular.ttf",
  "assets/IBMPlexMono-Regular.ttf",
  "assets/IBMPlexMono-Medium.ttf",
  "assets/IBMPlexMono-SemiBold.ttf",
  "assets/IBMPlexMono-Bold.ttf",
  "assets/InstrumentSerif-Italic.ttf",
];

type SfxCue = { readonly src: string; readonly from: number; readonly volume: number };

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

function cue(file: string, atSeconds: number, gainDb: number): SfxCue {
  return {
    src: `assets/${file}`,
    from: Math.max(0, Math.round(Math.max(0, atSeconds) * FPS)),
    volume: dbToGain(gainDb),
  };
}

const SFX_CUES: readonly SfxCue[] = [
  cue("sfx_typing.mp3", 0.02, -15),
  cue("sfx_enter.mp3", beatTime(-1) - 0.067, -9),
  cue("sfx_impact.mp3", beatTime(48), -10),
  cue("sfx_shutter.mp3", beatTime(62) - 0.02, -2),
  cue("sfx_glitch.mp3", beatTime(70) - 0.2, -8),
  cue("sfx_impact.mp3", beatTime(96), -10),
  cue("sfx_impact.mp3", beatTime(144), -12),
  cue("sfx_impact.mp3", beatTime(208), -11),
  cue("sfx_typing.mp3", beatTime(236.2), -18),
  cue("sfx_impact.mp3", beatTime(240), -7),
  cue("sfx_braam.mp3", beatTime(240), -9),
  ...[56, 62, 66, 72, 80, 128, 160, 224].map((b) => cue("sfx_whoosh.mp3", beatTime(b) - 0.18, -15)),
  ...CARD_BEATS.map((b) => cue("sfx_blip.mp3", beatTime(b), -9)),
];

function sectionForBeat(b: number): string {
  for (let i = SECTIONS.length - 1; i >= 0; i--) {
    if (b >= SECTIONS[i][0]) return SECTIONS[i][1];
  }
  return "";
}

function pumpScale(b: number): number {
  for (let i = 0; i < PUMPING.length; i++) {
    if (b >= PUMPING[i][0] && b < PUMPING[i][1]) {
      return 1 + pulse(b, 9) * 0.008;
    }
  }
  return 1;
}

function dropFlash(b: number): number {
  let max = 0;
  for (let i = 0; i < DROPS.length; i++) {
    const d = DROPS[i];
    if (b >= d) {
      const v = Math.exp(-(b - d) * 7);
      if (v > max) max = v;
    }
  }
  return max * 0.55;
}

function HudLayer() {
  const frame = useCurrentFrame();
  const state = () => {
    const gf = frame();
    const sec = gsec(gf);
    const b = gbeat(gf);
    const hidden = b >= 236 && b < 244;
    const appear = prog(sec, 0.1, 0.5);
    return { gf, sec, b, visible: !hidden && appear > 0, opacity: hidden ? 0 : appear * 0.9 };
  };

  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: WIDTH,
        height: HEIGHT,
        mixBlendMode: "difference",
        opacity: state().opacity,
      }}
    >
      <Canvas
        style={{ width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const st = state();
          if (!st.visible) return;
          const b = st.b;
          const bar = b < 0 ? 0 : Math.floor(b / 4) + 1;
          const beatInBar = b < 0 ? 0 : Math.floor(remEuclid(b, 4)) + 1;
          const tc = timecode(st.sec);
          const fnum = `F ${String(st.gf).padStart(5, "0")}`;
          const bpm = `132 BPM   BAR ${String(bar).padStart(3, "0")}.${beatInBar}`;
          const tick = b < 0 ? 0 : pulse(b, 7);
          const section = sectionForBeat(b);

          drawCorners(cx, 36, 36, 1848, 1008, 26, "#d8d4cc", 2);
          drawLabel(cx, 66, 78, "FFRAMES — INTRO", "#d8d4cc", 17, "start");
          drawLabel(cx, 1854, 78, bpm, "#d8d4cc", 17, "end");
          cx.save();
          cx.globalAlpha = 0.25 + tick * 0.75;
          cx.fillStyle = ORANGE;
          cx.fillRect(1840, 92, 14, 14);
          cx.restore();
          drawLabel(cx, 66, 1018, tc, "#d8d4cc", 17, "start");
          drawLabel(cx, 290, 1018, fnum, "#77736d", 17, "start");
          drawLabel(cx, 1854, 1018, section, "#d8d4cc", 17, "end");
        }}
      />
    </View>
  );
}

function IntroVideo() {
  for (let i = 0; i < FONT_FILES.length; i++) {
    loadFontFile(FONT_FILES[i]);
  }
  const frame = useCurrentFrame();
  const beat = () => gbeat(frame());

  return (
    <AbsoluteFill style={{ backgroundColor: BG, overflow: "hidden" }}>
      <Audio src="assets/music.wav" from={0} trimEnd={TOTAL_SECONDS} fadeOut={90} />
      {SFX_CUES.map((c) => (
        <Audio src={c.src} from={c.from} volume={c.volume} />
      ))}

      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          transform: `scale(${pumpScale(beat())})`,
        }}
      >
        <Sequence from={SCENE_WINDOWS.prompt.from} durationInFrames={SCENE_WINDOWS.prompt.durationInFrames}>
          <PromptScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.origin.from} durationInFrames={SCENE_WINDOWS.origin.durationInFrames}>
          <OriginScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.code.from} durationInFrames={SCENE_WINDOWS.code.durationInFrames}>
          <CodeScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.gpu.from} durationInFrames={SCENE_WINDOWS.gpu.durationInFrames}>
          <GpuScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.text.from} durationInFrames={SCENE_WINDOWS.text.durationInFrames}>
          <TextScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.image.from} durationInFrames={SCENE_WINDOWS.image.durationInFrames}>
          <ImageScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.video.from} durationInFrames={SCENE_WINDOWS.video.durationInFrames}>
          <VideoScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.shader.from} durationInFrames={SCENE_WINDOWS.shader.durationInFrames}>
          <ShaderScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.scale.from} durationInFrames={SCENE_WINDOWS.scale.durationInFrames}>
          <ScaleScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.benchmark.from} durationInFrames={SCENE_WINDOWS.benchmark.durationInFrames}>
          <BenchmarkScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.preview.from} durationInFrames={SCENE_WINDOWS.preview.durationInFrames}>
          <PreviewScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.agents.from} durationInFrames={SCENE_WINDOWS.agents.durationInFrames}>
          <AgentsScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.render.from} durationInFrames={SCENE_WINDOWS.render.durationInFrames}>
          <RenderScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.recap.from} durationInFrames={SCENE_WINDOWS.recap.durationInFrames}>
          <RecapScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.done.from} durationInFrames={SCENE_WINDOWS.done.durationInFrames}>
          <DoneScene />
        </Sequence>
        <Sequence from={SCENE_WINDOWS.outro.from} durationInFrames={SCENE_WINDOWS.outro.durationInFrames}>
          <OutroScene />
        </Sequence>
      </View>

      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          backgroundColor: BONE,
          opacity: dropFlash(beat()),
        }}
      />

      <RuntimeShader
        source={GRAIN_SKSL}
        width={WIDTH}
        height={HEIGHT}
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => (Math.floor(gsec(frame()) * 30) + 0.5) / 30,
          uGrain: 0.07,
          uVignette: 0.55,
        }}
      />

      <HudLayer />
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="fframes-intro"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={TOTAL_FRAMES}
    background={BG}
    component={IntroVideo}
  />
));
