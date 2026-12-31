// Port of examples/neon-triangle from FFrames (github.com/dmtrKovalenko/fframes,
// commit a97d5803c4, MIT licence): one neon triangle drawn by a fragment shader on
// the right, a flickering neon title, a subtitle and a readout on the left.
//
// The scene is flat: an orthographic camera over a 1920 x 1080 canvas, a shader
// quad where the original places the SkSL <image>, and canvas textures where the
// original draws SVG text with the neon filter. Nothing is tone mapped, as in
// the original, where the shader writes straight into the Skia surface.
import * as THREE_NS from 'three';

export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION = 6;

/** The files this scene reads from the demo's assets folder. */
export const ASSETS = ['DMSans-Medium.ttf', 'JetBrainsMono-Regular.ttf'];

/** The GLSL of triangle.sksl, with the same maths. `vUv` is the element, origin top left. */
const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 iResolution;
uniform float uYaw;
uniform float uRoll;
uniform vec4 uColor;

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

vec2 project(vec3 v) {
  v.xy = rot(uRoll) * v.xy;
  v.xz = rot(uYaw) * v.xz;
  return v.xy * (2.7 / (v.z + 4.0));
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 toPoint = p - a;
  vec2 edge = b - a;
  float h = clamp(dot(toPoint, edge) / dot(edge, edge), 0.0, 1.0);
  return length(toPoint - edge * h);
}

void main() {
  vec2 coord = vec2(vUv.x, 1.0 - vUv.y) * iResolution;
  vec2 p = (coord - 0.5 * iResolution.xy) / iResolution.y;
  p.y = -p.y;

  vec2 a = project(vec3(0.0, 0.62, 0.0));
  vec2 b = project(vec3(0.537, -0.31, 0.0));
  vec2 c = project(vec3(-0.537, -0.31, 0.0));
  float d = min(sdSegment(p, a, b), min(sdSegment(p, b, c), sdSegment(p, c, a)));

  float px = 1.0 / iResolution.y;
  float core = 1.0 - smoothstep(0.003, 0.003 + 1.5 * px, d);
  float tube = 1.0 - smoothstep(0.008, 0.008 + 1.5 * px, d);
  float glow = 0.45 * exp(-d * 16.0) + 0.25 * exp(-d * 60.0);

  vec3 col = uColor.rgb * (tube + glow) + vec3(0.9) * core;
  col = clamp(col, 0.0, 1.0);
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** CSS cubic-bezier easing, solved as FFrames solves it. */
function cubicBezier(x1, y1, x2, y2, x) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const err = sampleX(t) - x;
    if (Math.abs(err) < 1e-6) break;
    const d = sampleDX(t);
    if (Math.abs(d) < 1e-6) break;
    t -= err / d;
  }
  return sampleY(Math.min(1, Math.max(0, t)));
}
const EASE_OUT = (x) => cubicBezier(0, 0, 0.58, 1, x);
const LINEAR = (x) => x;

/** FFrames' unit-step spring with zero initial velocity. */
export function spring(mass, stiffness, damping, seconds) {
  const w2 = stiffness / mass;
  const decay = Math.max(0, damping) / (2 * mass);
  const freq2 = w2 - decay * decay;
  if (seconds === Infinity) return 1;
  if (freq2 > 0) {
    const w = Math.sqrt(freq2);
    return 1 - (Math.cos(w * seconds) + (decay / w) * Math.sin(w * seconds)) * Math.exp(-decay * seconds);
  }
  // Overdamped: the critically damped curve, as in FFrames.
  const d = Math.sqrt(w2);
  const x = d * seconds;
  return 1 - (1 + x) * Math.exp(-x);
}

/** Keyframes of [start, end, from, to, easing]; the value holds between and after them. */
function timeline(t, keys) {
  let value = keys[0][2];
  for (const [start, end, from, to, easing] of keys) {
    if (t < start) break;
    if (t >= end) {
      value = to;
      continue;
    }
    value = from + (to - from) * easing((t - start) / (end - start));
    break;
  }
  return value;
}

const TITLE_KEYS = [
  [0.2, 0.24, 0.0, 1.0, LINEAR],
  [0.3, 0.33, 1.0, 0.15, LINEAR],
  [0.4, 0.43, 0.15, 1.0, LINEAR],
  [0.56, 0.58, 1.0, 0.4, LINEAR],
  [0.66, 0.8, 0.4, 1.0, LINEAR],
];

/** Rust's `{:03.0}`: the nearest integer, halves to even, three digits. */
function rust000(x) {
  const r = Math.floor(x);
  const frac = x - r;
  let n = r;
  if (frac > 0.5 || (frac === 0.5 && r % 2 === 1)) n = r + 1;
  return String(Math.trunc(n)).padStart(3, '0');
}

export const yawAt = (t) => (t * (2 * Math.PI)) / 4.0;
export const rollAt = (t) => (t * (2 * Math.PI)) / 12.0;

/** The readout line of the frame at `t`. */
export function readout(t) {
  const deg = (rad) => ((rad * 180) / Math.PI) % 360;
  return `yaw ${rust000(deg(yawAt(t)))}\u00b0  roll ${rust000(deg(rollAt(t)))}\u00b0  frame ${String(Math.round(t * FPS)).padStart(3, '0')}`;
}

const defaultLoadAsset = (name) => fetch(new URL(`../assets/${name}`, import.meta.url)).then((r) => r.arrayBuffer());

/**
 * Builds the scene.
 * @param THREE the three.js namespace the caller uses, so that all objects share one copy.
 * @param {{width: number, height: number, fps: number, loadAsset?: (name: string) => Promise<ArrayBuffer>}} opts
 * @returns {Promise<{scene: THREE_NS.Scene, camera: THREE_NS.OrthographicCamera, poseAt(t: number): object, hints: object, dispose(): void}>}
 */
export async function createScene(THREE, opts) {
  const T = THREE || THREE_NS;
  const {width, height, loadAsset = defaultLoadAsset} = opts;
  const fonts = await Promise.all(
    ASSETS.map(async (name) => {
      const face = new FontFace(name.replace('.ttf', ''), await loadAsset(name));
      await face.load();
      document.fonts.add(face);
      return face.family;
    })
  );
  const [DM_SANS, JETBRAINS] = fonts;

  const scene = new T.Scene();
  scene.background = new T.Color(0x000000);
  // One unit is one pixel; the origin is the centre of the frame, y up, as three.js
  // cameras are set up by default. `px` places a point given in frame pixels.
  const camera = new T.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, -100, 100);
  camera.position.z = 10;
  const px = (x, y) => [x - width / 2, height / 2 - y];

  const plane = (w, h, material, x, y) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material);
    mesh.position.set(...px(x, y), 0);
    mesh.frustumCulled = false;
    return mesh;
  };
  const textureOf = (canvas) => {
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.minFilter = T.LinearFilter;
    texture.magFilter = T.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  };
  const flat = (texture) =>
    new T.MeshBasicMaterial({map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false});

  // The shader image: x 820, y 0, 1100 x 1080; iResolution follows the element.
  const IW = 1100;
  const IH = 1080;
  const shader = new T.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      iResolution: {value: new T.Vector2(IW, IH)},
      uYaw: {value: 0},
      uRoll: {value: 0},
      // The sRGB channels of #ff2bd6 as floats, as FFrames passes a Color to a float4 uniform.
      uColor: {value: new T.Vector4(0xff / 255, 0x2b / 255, 0xd6 / 255, 1)},
    },
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  scene.add(plane(IW, IH, shader, 820 + IW / 2, IH / 2));

  // The title with the neon filter: the blurred alpha of the text, flooded with
  // magenta, merged twice under the white text. The filter region is the group's
  // box grown by x -20%..120% and y -50%..150%; the glow is clipped to it.
  const measureCtx = document.createElement('canvas').getContext('2d');
  const measure = (text, size, spacing) => {
    measureCtx.font = `500 ${size}px "${DM_SANS}"`;
    measureCtx.letterSpacing = `${spacing}px`;
    return measureCtx.measureText(text).width;
  };
  const neonWidth = measure('NEON', 190, 6);
  const triWidth = measure('TRIANGLE', 104, 14);
  const box = {x0: 140, y0: 480 - 190 * 0.75, x1: Math.max(140 + neonWidth, 146 + triWidth), y1: 620};
  const region = {x0: box.x0 - 0.2 * (box.x1 - box.x0), y0: box.y0 - 0.5 * (box.y1 - box.y0)};
  region.x1 = region.x0 + 1.4 * (box.x1 - box.x0);
  region.y1 = region.y0 + 2.0 * (box.y1 - box.y0);
  const titleCanvas = document.createElement('canvas');
  titleCanvas.width = Math.ceil(region.x1 - region.x0);
  titleCanvas.height = Math.ceil(region.y1 - region.y0);
  const tctx = titleCanvas.getContext('2d');
  const drawTitleText = (fill, blurPx) => {
    tctx.save();
    // CSS blur() takes the Gaussian standard deviation directly.
    tctx.filter = blurPx ? `blur(${blurPx}px)` : 'none';
    tctx.fillStyle = fill;
    tctx.font = `500 190px "${DM_SANS}"`;
    tctx.letterSpacing = '6px';
    tctx.fillText('NEON', 140 - region.x0, 480 - region.y0);
    tctx.font = `500 104px "${DM_SANS}"`;
    tctx.letterSpacing = '14px';
    tctx.fillText('TRIANGLE', 146 - region.x0, 620 - region.y0);
    tctx.restore();
  };
  // feMerge: the tight blur over the wide one, both flooded magenta; then that glow once more; then the text.
  drawTitleText('#ff2bd6', 18);
  drawTitleText('#ff2bd6', 5);
  drawTitleText('#ff2bd6', 18);
  drawTitleText('#ff2bd6', 5);
  drawTitleText('#ffffff', 0);
  const titleMaterial = flat(textureOf(titleCanvas));
  const title = plane(titleCanvas.width, titleCanvas.height, titleMaterial, region.x0 + titleCanvas.width / 2, region.y0 + titleCanvas.height / 2);
  scene.add(title);

  // A canvas texture with one line of text, redrawn when its text changes.
  const line = (font, color, w, h, text, x, y) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const texture = textureOf(canvas);
    const material = flat(texture);
    const mesh = plane(w, h, material, w / 2, h / 2);
    mesh.userData.setText = (str) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      texture.needsUpdate = true;
    };
    mesh.userData.setText(text);
    return mesh;
  };

  // Subtitle group: x 148, baseline 720, 30 px; it slides in on a spring.
  const SUB_W = 1300;
  const subtitle = line(`30px "${JETBRAINS}"`, '#f5d0fe', SUB_W, 60, 'one SkSL shader, drawn by Skia on the GPU', 0, 40);
  scene.add(subtitle);

  // The readout: x 148, baseline 1000, 24 px.
  const READ_W = 1000;
  const readoutMesh = line(`24px "${JETBRAINS}"`, '#a78bfa', READ_W, 48, readout(0), 0, 32);
  scene.add(readoutMesh);

  let lastReadout = readout(0);
  const poseAt = (t) => {
    const yaw = yawAt(t);
    const roll = rollAt(t);
    shader.uniforms.uYaw.value = yaw;
    shader.uniforms.uRoll.value = roll;

    titleMaterial.opacity = timeline(t, TITLE_KEYS);
    const subtitleOpacity = t < 0.9 ? 0 : t >= 1.5 ? 1 : EASE_OUT((t - 0.9) / 0.6);
    const slide = t < 0.9 ? 0 : spring(1.0, 140.0, 20.0, t - 0.9);
    const dx = -40 + 40 * slide;
    subtitle.position.set(...px(148 + SUB_W / 2 + dx, 680 + 30), 0);
    subtitle.material.opacity = subtitleOpacity;

    const text = readout(t);
    if (text !== lastReadout) {
      lastReadout = text;
      readoutMesh.userData.setText(text);
    }
    readoutMesh.position.set(...px(READ_W / 2 + 148, 1000 - 8), 0);
    readoutMesh.material.opacity = subtitleOpacity;
    return {t, yaw, roll, subtitleOpacity, slide};
  };
  poseAt(0);

  const hints = {
    toneMapping: 'None',
    exposure: 1,
    bloom: null,
    depthOfField: null,
    shadowMapSize: null,
    msaaSamples: 0,
    post: false,
    background: '#000000',
  };

  return {
    scene,
    camera,
    poseAt,
    hints,
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    },
  };
}