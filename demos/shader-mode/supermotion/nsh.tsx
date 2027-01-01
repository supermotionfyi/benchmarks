import { computed, mount, Text, View } from "nsh";
import {
  AbsoluteFill,
  Audio,
  Composition,
  loadFontFile,
  RuntimeShader,
  Sequence,
  Svg,
  useCurrentFrame,
  type RuntimeShaderImages,
  type RuntimeShaderUniforms,
} from "supermotion";

import binaryAtlas from "./assets/binary-atlas.png";
import catalogAtlas from "./assets/catalog.png";
import fframesSdf from "./assets/fframes-sdf.png";
import glyphAtlas from "./assets/glyph-atlas.png";
import previewPoster from "./assets/native-preview-poster.jpg";
import { CATALOG_FRAMES, MAX_CATALOG_CARDS, PORTAL } from "./catalog";
import { SHADERS, type EffectName } from "./shaders";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const TOTAL_FRAMES = 932;
const SOURCE_FPS_NUM = 30000;
const SOURCE_FPS_DEN = 1001;
const OUTRO_BEAT = 0.454522;
const OUTRO_WORD_SIZE = 300;
const OUTRO_WORD_WIDTH = 834.9;
const OUTRO_LETTER_WIDTH = 81.9;
const DM_ASCENT = 0.992;
const DM_LINE = 1.302;
const MONO_ASCENT = 1.02;
const MONO_LINE = 1.32;
const SERIF_ASCENT = 0.99;
const SERIF_LINE = 1.3;

type ShotSpec = {
  readonly name: string;
  readonly start: number;
  readonly end: number;
  readonly effect: EffectName | null;
  readonly variant: number;
  readonly clockStart: number;
};

const SHOTS: readonly ShotSpec[] = [
  { name: "BlackLead", start: 0, end: 6, effect: null, variant: 0, clockStart: 0 },
  { name: "Boot", start: 6, end: 26, effect: "Binary", variant: 0, clockStart: 6 },
  { name: "Glass", start: 26, end: 57, effect: "Glass", variant: 0, clockStart: 26 },
  { name: "GlassAmber", start: 57, end: 82, effect: "Glass", variant: 1, clockStart: 26 },
  { name: "Chrome", start: 82, end: 91, effect: "Material", variant: 0, clockStart: 82 },
  { name: "Crystal", start: 91, end: 97, effect: "Material", variant: 4, clockStart: 82 },
  { name: "Gold", start: 97, end: 104, effect: "Material", variant: 1, clockStart: 82 },
  { name: "Ceramic", start: 104, end: 111, effect: "Material", variant: 5, clockStart: 82 },
  { name: "Carbon", start: 111, end: 119, effect: "Material", variant: 2, clockStart: 82 },
  { name: "ChromeSoft", start: 119, end: 126, effect: "Material", variant: 0, clockStart: 82 },
  { name: "Pixels", start: 126, end: 132, effect: "Material", variant: 3, clockStart: 82 },
  { name: "PrismGlass", start: 132, end: 141, effect: "Material", variant: 6, clockStart: 82 },
  { name: "OpenSource", start: 141, end: 209, effect: "LiquidChrome", variant: 0, clockStart: 141 },
  { name: "OpenSourceHold", start: 209, end: 222, effect: "LiquidChrome", variant: 0, clockStart: 141 },
  { name: "Rose", start: 222, end: 229, effect: "Obsidian", variant: 1, clockStart: 222 },
  { name: "Tunnel", start: 229, end: 238, effect: "Tunnel", variant: 0, clockStart: 229 },
  { name: "Halftone", start: 238, end: 256, effect: "Halftone", variant: 0, clockStart: 238 },
  { name: "ShaderLibrary", start: 256, end: 307, effect: "Catalog", variant: 0, clockStart: 256 },
  { name: "Gradient", start: 307, end: 344, effect: "Gradient", variant: 0, clockStart: 307 },
  { name: "Ascii", start: 344, end: 357, effect: "Ascii", variant: 1, clockStart: 344 },
  { name: "Particles", start: 357, end: 377, effect: "Particles", variant: 0, clockStart: 357 },
  { name: "Obsidian", start: 377, end: 391, effect: "Obsidian", variant: 0, clockStart: 377 },
  { name: "Silver", start: 391, end: 397, effect: "Spectral", variant: 2, clockStart: 391 },
  { name: "AuroraGreen", start: 397, end: 400, effect: "Aurora", variant: 1, clockStart: 391 },
  { name: "AuroraPurple", start: 400, end: 403, effect: "Aurora", variant: 2, clockStart: 391 },
  { name: "AuroraAqua", start: 403, end: 407, effect: "Aurora", variant: 3, clockStart: 391 },
  { name: "AuroraOrange", start: 407, end: 410, effect: "Aurora", variant: 4, clockStart: 391 },
  { name: "BlackBreak", start: 410, end: 417, effect: null, variant: 0, clockStart: 410 },
  { name: "Flow", start: 417, end: 447, effect: "Flow", variant: 0, clockStart: 417 },
  { name: "EmbossBlue", start: 447, end: 459, effect: "Emboss", variant: 0, clockStart: 447 },
  { name: "EmbossGreen", start: 459, end: 471, effect: "Emboss", variant: 1, clockStart: 447 },
  { name: "EmbossOrange", start: 471, end: 483, effect: "Emboss", variant: 2, clockStart: 447 },
  { name: "EmbossPearl", start: 483, end: 496, effect: "Emboss", variant: 3, clockStart: 447 },
  { name: "NativePreview", start: 496, end: 567, effect: "Preview", variant: 0, clockStart: 496 },
  { name: "ShaderModeEditor", start: 567, end: 586, effect: "Spectral", variant: 0, clockStart: 567 },
  { name: "ShaderModeZoom", start: 586, end: 610, effect: "Spectral", variant: 0, clockStart: 567 },
  { name: "ShaderMode", start: 610, end: 626, effect: "Spectral", variant: 0, clockStart: 567 },
  { name: "ShaderModeWide", start: 626, end: 640, effect: "Spectral", variant: 0, clockStart: 567 },
  { name: "BlackPause", start: 640, end: 654, effect: null, variant: 0, clockStart: 640 },
  { name: "Eclipse", start: 654, end: 849, effect: "Eclipse", variant: 0, clockStart: 654 },
  { name: "BlackTail", start: 849, end: 932, effect: null, variant: 0, clockStart: 849 },
];

const EMPTY_IMAGES: RuntimeShaderImages = {};
const BINARY_IMAGES: RuntimeShaderImages = {
  uMask: { src: binaryAtlas, tile: "clamp", filter: "linear", coords: "pixels" },
};
const ASCII_IMAGES: RuntimeShaderImages = {
  uMask: { src: glyphAtlas, tile: "clamp", filter: "linear", coords: "pixels" },
};
const SDF_IMAGES: RuntimeShaderImages = {
  uMask: { src: fframesSdf, tile: "clamp", filter: "linear", coords: "pixels" },
};
const CATALOG_IMAGES: RuntimeShaderImages = {
  uMask: { src: catalogAtlas, tile: "clamp", filter: "linear", coords: "pixels" },
};
const PREVIEW_IMAGES: RuntimeShaderImages = {
  uRecording: { src: previewPoster, tile: "clamp", filter: "linear", coords: "pixels" },
};

const CATALOG_SLOTS = Array.from({ length: MAX_CATALOG_CARDS }, (_, i) => i);

function clamp(value: number, lo: number, hi: number): number {
  return value < lo ? lo : value > hi ? hi : value;
}

function progressWindow(index: number, start: number, end: number): number {
  return clamp((index - start) / (end - start), 0, 1);
}

function findShot(index: number): ShotSpec {
  for (let i = 0; i < SHOTS.length; i++) {
    const shot = SHOTS[i];
    if (index >= shot.start && index < shot.end) return shot;
  }
  return SHOTS[SHOTS.length - 1];
}

function effectImages(effect: EffectName): RuntimeShaderImages {
  if (effect === "Ascii") return ASCII_IMAGES;
  if (effect === "Binary") return BINARY_IMAGES;
  if (effect === "Halftone" || effect === "Emboss") return SDF_IMAGES;
  if (effect === "Preview") return PREVIEW_IMAGES;
  return EMPTY_IMAGES;
}

function dampedSpring(seconds: number, stiffness: number, damping: number): number {
  if (seconds <= 0) return 0;
  const natural = Math.sqrt(stiffness);
  const ratio = damping / (2 * natural);
  const damped = natural * Math.sqrt(1 - ratio * ratio);
  return (
    1 -
    Math.exp(-ratio * natural * seconds) *
      (Math.cos(damped * seconds) + ((ratio * natural) / damped) * Math.sin(damped * seconds))
  );
}

function expoOut(progress: number): number {
  const p = clamp(progress, 0, 1);
  return p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
}

function escapeXmlAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

function buildGlitchSvg(index: number): string | null {
  let glitch = 0;
  if (index >= 608 && index < 610) {
    glitch = 0.18;
  } else if (index >= 636 && index < 640) {
    glitch = progressWindow(index + 1, 636, 640);
  }
  if (glitch <= 0) return null;
  let rects = "";
  for (let row = 0; row < 28; row++) {
    const hash = ((row * 73 + index * 19) % 101) / 101;
    const y = (row * 1080) / 28;
    const height = (1080 / 28) * clamp(glitch * 1.5 - hash * 0.45, 0.02, 1.0);
    rects += `<rect x="0" y="${y}" width="1920" height="${height}" fill="#000" />`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">${rects}</svg>`;
}

function transitionStyle(index: number, shotName: string): { opacity: number; transform: string; flash: number } {
  let scale = 1;
  let rotation = 0;
  let skew = 0;
  let dx = 0;
  let dy = 0;
  let opacity = 1;
  if (shotName === "Glass") {
    scale = 1 + 3 * Math.pow(1 - progressWindow(index, 26, 35), 3);
  } else if (shotName === "Halftone") {
    scale = 1 + Math.pow(progressWindow(index, 253, 256), 3) * 1.3;
  } else if (shotName === "Flow") {
    scale = 1 + Math.pow(progressWindow(index, 443, 447), 3) * 8.0;
  } else if (shotName === "ShaderModeEditor") {
    scale = 0.85;
    skew = -3;
    rotation = -0.6;
  } else if (shotName === "ShaderModeZoom") {
    scale = 1.14;
    dx = -60 * (1 - progressWindow(index, 586, 610));
    skew = -3;
  } else if (shotName === "ShaderModeWide") {
    scale = 0.86;
    skew = -2;
  } else if (shotName === "Eclipse") {
    const p = Math.pow(progressWindow(index, 836, 849), 2);
    scale = 1 - p * 0.97;
    rotation = p * 14;
    dy = p * 170;
    opacity = Math.pow(progressWindow(index, 654, 680), 2) * (1 - p);
  }
  let flash = 0;
  if (index >= 137 && index < 148) {
    flash = Math.exp(-Math.pow((index - 141) / 2.7, 2));
  } else if (index >= 445 && index < 450) {
    flash = Math.exp(-Math.pow((index - 446) / 1.3, 2)) * 0.45;
  }
  const steps: string[] = [];
  if (dx !== 0 || dy !== 0) steps.push(`translate(${dx}px, ${dy}px)`);
  if (rotation !== 0) steps.push(`rotate(${rotation}deg)`);
  if (skew !== 0) steps.push(`skewX(${skew}deg)`);
  if (scale !== 1) steps.push(`scale(${scale}, ${scale})`);
  return {
    opacity,
    transform: steps.length === 0 ? "none" : steps.join(" "),
    flash,
  };
}

function GlassTitle(props: { dmSans: () => string }) {
  const localFrame = useCurrentFrame();
  const opacity = () => {
    const idx = localFrame();
    return idx < 9 ? clamp((idx - 5) / 4, 0, 1) : 1;
  };
  const top = 638 - 68 * DM_ASCENT;
  const baseStyle = (color: string, dx: number, dy: number) => ({
    position: "absolute" as const,
    left: dx,
    top: top + dy,
    width: WIDTH,
    textAlign: "center" as const,
    fontFamily: props.dmSans() || "DM Sans",
    fontWeight: 500 as const,
    fontSize: 68,
    lineHeight: 68 * DM_LINE,
    letterSpacing: -1.8,
    color,
  });
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: opacity() }}>
      <Text style={baseStyle("#ff7c51", 1.2, 1.4)}>FFRAMES HAS SHADERS</Text>
      <Text style={baseStyle("#6989ff", -1, -1)}>FFRAMES HAS SHADERS</Text>
      <Text style={baseStyle("#f8f8f8", 0, 0)}>FFRAMES HAS SHADERS</Text>
    </View>
  );
}

function OpenSourceTitle(props: { dmSans: () => string; mono: () => string }) {
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}>
      <Text
        style={{
          position: "absolute",
          left: 152,
          top: 278 - 26 * MONO_ASCENT,
          fontFamily: props.mono() || "JetBrains Mono",
          fontWeight: 400,
          fontSize: 26,
          lineHeight: 26 * MONO_LINE,
          letterSpacing: 3,
          color: "#565967",
        }}
      >
        YOURS TO CREATE.
      </Text>
      <Text
        style={{
          position: "absolute",
          left: 145.5,
          top: 478 - (167 - 174 * DM_LINE) / 2 - 174 * DM_ASCENT + 16.5,
          fontFamily: props.dmSans() || "DM Sans",
          fontWeight: 500,
          fontSize: 174,
          lineHeight: 167,
          letterSpacing: -7,
          color: "#171922",
        }}
      >
        {"open\nsource"}
      </Text>
      <View
        style={{
          position: "absolute",
          left: 154,
          top: 721,
          width: 68,
          height: 2,
          backgroundColor: "#79758b",
        }}
      />
      <Text
        style={{
          position: "absolute",
          left: 152,
          top: 785 - 32 * DM_ASCENT,
          fontFamily: props.dmSans() || "DM Sans",
          fontWeight: 500,
          fontSize: 32,
          lineHeight: 32 * DM_LINE,
          color: "#565967",
        }}
      >
        Made with fframes.
      </Text>
    </View>
  );
}

function GradientTitle(props: { dmSans: () => string }) {
  return (
    <Text
      style={{
        position: "absolute",
        left: 0,
        top: 576 - 64 * DM_ASCENT,
        width: WIDTH,
        textAlign: "center",
        fontFamily: props.dmSans() || "DM Sans",
        fontWeight: 500,
        fontSize: 64,
        lineHeight: 64 * DM_LINE,
        letterSpacing: -1.8,
        color: "#fcf5ff",
      }}
    >
      SkSL + SHADERTOY
    </Text>
  );
}

function ShaderModeTitle(props: { dmSans: () => string; mono: () => string }) {
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}>
      <Text
        style={{
          position: "absolute",
          left: 362,
          top: 381 - 27 * MONO_ASCENT,
          width: 1200,
          textAlign: "center",
          fontFamily: props.mono() || "JetBrains Mono",
          fontWeight: 400,
          fontSize: 27,
          lineHeight: 27 * MONO_LINE,
          letterSpacing: 4,
          color: "#c9c4df",
        }}
      >
        FFRAMES
      </Text>
      <Text
        style={{
          position: "absolute",
          left: 357,
          top: 554 - 152 * DM_ASCENT,
          width: 1200,
          textAlign: "center",
          fontFamily: props.dmSans() || "DM Sans",
          fontWeight: 500,
          fontSize: 152,
          lineHeight: 152 * DM_LINE,
          letterSpacing: -6,
          color: "#f6f4ff",
        }}
      >
        shader mode
      </Text>
      <Text
        style={{
          position: "absolute",
          left: 360,
          top: 637 - 32 * DM_ASCENT,
          width: 1200,
          textAlign: "center",
          fontFamily: props.dmSans() || "DM Sans",
          fontWeight: 500,
          fontSize: 32,
          lineHeight: 32 * DM_LINE,
          letterSpacing: 0.5,
          color: "#c9c4df",
        }}
      >
        Your code. In motion.
      </Text>
    </View>
  );
}

function buildOutroEchoesSvg(localFrame: number, serif: string, baseX: number, step: number): string {
  const seconds = localFrame / FPS;
  const beats = seconds / OUTRO_BEAT;
  const y = 530;
  const serifAttr = escapeXmlAttr(serif);
  const colors = ["#fb6a22", "#c4531c", "#8a3712"];
  let echoes = "";
  for (let i = 2; i >= 0; i--) {
    const amount = dampedSpring((beats - 0.5 - i * 0.5) * OUTRO_BEAT, 170, 15);
    const dx = -step * (i + 1) * amount;
    const opacity = clamp(amount, 0, 1) * (1 - i * 0.18);
    echoes += `<text x="${baseX + dx}" y="${y}" font-family="${serifAttr}" font-style="italic" font-weight="400" font-size="${OUTRO_WORD_SIZE}" fill="${colors[i]}" opacity="${opacity}">f</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">${echoes}</svg>`;
}

function OutroTitle(props: { serif: () => string; mono: () => string }) {
  const localFrame = useCurrentFrame();
  const step = OUTRO_LETTER_WIDTH * 0.78;
  const total = OUTRO_WORD_WIDTH + step * 3;
  const baseX = 960 - total / 2 + step * 3 + 1;
  const wordLine = 309;
  const wordTop = 530 - OUTRO_WORD_SIZE * SERIF_ASCENT + 61.5;
  const state = computed(() => {
    const seconds = localFrame() / FPS;
    const beats = seconds / OUTRO_BEAT;
    const wordOpacity = Math.min(1, dampedSpring(seconds, 260, 20));
    const wordScale = 1 + (1 - expoOut(beats / 0.5)) * 0.25;
    const tagOpacity = clamp((beats - 4.0) / 0.6, 0, 1);
    const ty = (wordScale - 1) * 10;
    const wordTransform =
      wordScale === 1 ? "none" : `translate(0px, ${ty}px) scale(${wordScale}, ${wordScale})`;
    return { wordOpacity, wordTransform, tagOpacity };
  });
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}>
      <Svg
        src={() => buildOutroEchoesSvg(localFrame(), props.serif() || "Instrument Serif", baseX, step)}
        width={WIDTH}
        height={HEIGHT}
        style={{ position: "absolute", left: 0, top: 0 }}
      />
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          opacity: state().wordOpacity,
          transform: state().wordTransform,
        }}
      >
        <Text
          style={{
            position: "absolute",
            left: baseX,
            top: wordTop,
            fontFamily: props.serif() || "Instrument Serif",
            fontStyle: "italic",
            fontWeight: 400,
            fontSize: OUTRO_WORD_SIZE,
            lineHeight: wordLine,
            color: "#ece8e1",
          }}
        >
          fframes
        </Text>
      </View>
      <Text
        style={{
          position: "absolute",
          left: 1.5,
          top: 636 - 30 * MONO_ASCENT,
          width: WIDTH,
          textAlign: "center",
          fontFamily: props.mono() || "JetBrains Mono",
          fontWeight: 400,
          fontSize: 30,
          lineHeight: 30 * MONO_LINE,
          letterSpacing: 3,
          color: "#c6b4ef",
          opacity: state().tagOpacity,
        }}
      >
        SHADER MODE
      </Text>
    </View>
  );
}

function CatalogCardLayer(props: { index: number }) {
  const localFrame = useCurrentFrame();
  const state = computed(() => {
    const idx = localFrame();
    const cf = CATALOG_FRAMES[idx] ?? CATALOG_FRAMES[0];
    const card = cf.cards[props.index] ?? cf.cards[0];
    return { idx, cf, card };
  });
  return (
    <RuntimeShader
      source={SHADERS.Catalog}
      width={state().card.w}
      height={state().card.h}
      uniforms={() => {
        const { idx, cf, card } = state();
        return {
          iResolution: [WIDTH, HEIGHT, 1],
          uClock: (idx * SOURCE_FPS_DEN) / SOURCE_FPS_NUM,
          uProgress: idx / 51,
          uVariant: 0,
          uBeat: 0,
          uShutter: cf.shutter,
          uHero: card.hero,
          uOrigin: [card.x, card.y],
          uPortal: PORTAL,
          uAtlas: card.atlas,
          uCenter: card.center,
          uRight: card.right,
          uDown: card.down,
          uCenterMotion: card.centerMotion,
          uRightMotion: card.rightMotion,
          uDownMotion: card.downMotion,
        };
      }}
      images={CATALOG_IMAGES}
      style={() => {
        const { card } = state();
        return { position: "absolute", left: card.x, top: card.y, width: card.w, height: card.h };
      }}
    />
  );
}

function CatalogSlot(props: { index: number }) {
  const localFrame = useCurrentFrame();
  const active = computed(() => props.index < (CATALOG_FRAMES[localFrame()]?.cards.length ?? 0));
  return <>{() => (active() ? <CatalogCardLayer index={props.index} /> : null)}</>;
}

function CatalogStage(props: { dmSans: () => string }) {
  const localFrame = useCurrentFrame();
  const portalSvg = computed(() => {
    const clip = CATALOG_FRAMES[localFrame()]?.portalClip ?? "";
    if (!clip) return null;
    const dmAttr = escapeXmlAttr(props.dmSans() || "DM Sans");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><defs><clipPath id="catalog-portal-title"><path d="${clip}" /></clipPath></defs><text x="960" y="576" text-anchor="middle" clip-path="url(#catalog-portal-title)" font-family="${dmAttr}" font-weight="500" font-size="64" letter-spacing="-1.8" fill="#fcf5ff">SkSL + SHADERTOY</text></svg>`;
  });
  return (
    <AbsoluteFill style={{ backgroundColor: "#08080a" }}>
      {CATALOG_SLOTS.map((slotIndex) => (
        <CatalogSlot index={slotIndex} />
      ))}
      {() => {
        const svg = portalSvg();
        return svg ? (
          <Svg src={svg} width={WIDTH} height={HEIGHT} style={{ position: "absolute", left: 0, top: 0 }} />
        ) : null;
      }}
    </AbsoluteFill>
  );
}

function OpeningOverlay() {
  const localFrame = useCurrentFrame();
  return (
    <RuntimeShader
      source={SHADERS.Binary}
      width={WIDTH}
      height={HEIGHT}
      uniforms={() => ({
        iResolution: [WIDTH, HEIGHT, 1],
        uClock: ((20 + localFrame()) * SOURCE_FPS_DEN) / SOURCE_FPS_NUM,
        uProgress: 0,
        uVariant: 1,
        uBeat: 0,
      })}
      images={BINARY_IMAGES}
      style={{ position: "absolute", left: 0, top: 0 }}
    />
  );
}

function ShaderBackdrop() {
  const frame = useCurrentFrame();
  const active = computed(() => {
    const idx = frame();
    const shot = findShot(idx);
    if (shot.effect === null || shot.effect === "Catalog") return null;
    const shotFrames = shot.end - shot.start;
    const localInShot = idx - shot.start;
    const clockFrames = idx - shot.clockStart;
    const seconds = (clockFrames * SOURCE_FPS_DEN) / SOURCE_FPS_NUM;
    const uniforms: RuntimeShaderUniforms =
      shot.effect === "Preview"
        ? {
            iResolution: [WIDTH, HEIGHT, 1],
            uClock: seconds,
            uProgress: localInShot / shotFrames,
            uVariant: shot.variant,
            uBeat: Math.exp(-(seconds % 0.5) * 12),
            uRecordingSize: [1920, 1124],
          }
        : {
            iResolution: [WIDTH, HEIGHT, 1],
            uClock: seconds,
            uProgress: localInShot / shotFrames,
            uVariant: shot.variant,
            uBeat: Math.exp(-(seconds % 0.5) * 12),
          };
    return {
      source: SHADERS[shot.effect],
      uniforms,
      images: effectImages(shot.effect),
    };
  });
  const hasShader = computed(() => active() !== null);
  return (
    <>
      {() =>
        hasShader() ? (
          <RuntimeShader
            source={() => active()!.source}
            width={WIDTH}
            height={HEIGHT}
            uniforms={() => active()!.uniforms}
            images={() => active()!.images}
            style={{ position: "absolute", left: 0, top: 0 }}
          />
        ) : null
      }
    </>
  );
}

function ShaderModeComposition() {
  const frame = useCurrentFrame();
  const dmSans = loadFontFile("assets/DMSans-Medium.ttf");
  const instrumentSerif = loadFontFile("assets/InstrumentSerif-Italic.ttf");
  const jetbrainsMono = loadFontFile("assets/JetBrainsMono-Regular.ttf");

  const shotState = computed(() => {
    const idx = frame();
    const shot = findShot(idx);
    const xform = transitionStyle(idx, shot.name);
    const glitchSvg = buildGlitchSvg(idx);
    return { shot, xform, glitchSvg };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000", overflow: "hidden" }}>
      <Audio src="assets/reference-audio.wav" />
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          opacity: shotState().xform.opacity,
          transform: shotState().xform.transform,
        }}
      >
        <ShaderBackdrop />
        <Sequence from={256} durationInFrames={51}>
          <CatalogStage dmSans={dmSans} />
        </Sequence>
        <Sequence from={26} durationInFrames={56}>
          <GlassTitle dmSans={dmSans} />
        </Sequence>
        <Sequence from={141} durationInFrames={81}>
          <OpenSourceTitle dmSans={dmSans} mono={jetbrainsMono} />
        </Sequence>
        <Sequence from={307} durationInFrames={37}>
          <GradientTitle dmSans={dmSans} />
        </Sequence>
        <Sequence from={567} durationInFrames={73}>
          <ShaderModeTitle dmSans={dmSans} mono={jetbrainsMono} />
        </Sequence>
        <Sequence from={654} durationInFrames={195}>
          <OutroTitle serif={instrumentSerif} mono={jetbrainsMono} />
        </Sequence>
      </View>
      {() => {
        const svg = shotState().glitchSvg;
        return svg ? (
          <Svg src={svg} width={WIDTH} height={HEIGHT} style={{ position: "absolute", left: 0, top: 0 }} />
        ) : null;
      }}
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          backgroundColor: "#fffcf2",
          opacity: shotState().xform.flash,
        }}
      />
      <Sequence from={26} durationInFrames={7}>
        <OpeningOverlay />
      </Sequence>
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="shader-mode"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={TOTAL_FRAMES}
    background="#000000"
    component={ShaderModeComposition}
  />
));
