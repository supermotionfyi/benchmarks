// Port of examples/svg-in-3d from FFrames (github.com/dmtrKovalenko/fframes,
// commit a97d5803c4, MIT licence): an svgr UI on the screen of a turning 3D
// monitor. The UI holds a 3D render of a cube with an svgr logo on its faces.
// logo svgr -> cube (3D) -> UI svgr -> monitor (3D) -> frame svgr.
import * as THREE_NS from 'three';

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION = 8;

/** The files this scene reads from the demo's assets folder. */
export const ASSETS = ['DMSans-Medium.ttf', 'JetBrainsMono-Regular.ttf'];

/** The room behind the transparent 3D image of the monitor (the frame SVG gradient). */
export const ROOM_BACKGROUND =
  'radial-gradient(ellipse 75% 75% at 50% 38%, #3a4150 0%, #0b0d12 100%)';

/** The frame caption drawn over the 3D render. */
export const CAPTION = 'An svgr UI on a 3D screen. The UI holds a 3D render with an svgr logo.';
export const CAPTION_X = 96;
export const CAPTION_BASELINE = 1010;
export const CAPTION_SIZE = 34;
export const CAPTION_COLOR = '#8b949e';

const UI_W = 1280;
const UI_H = 800;
const CUBE_SIZE = 480;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hexLinear = (hex) => {
  const r = ((hex >> 16) & 255) / 255;
  const g = ((hex >> 8) & 255) / 255;
  const b = (hex & 255) / 255;
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
};
const mulColor = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm3 = (a, fallback = [0, 1, 0]) => {
  const len = Math.hypot(a[0], a[1], a[2]);
  return len > 1e-8 ? [a[0] / len, a[1] / len, a[2] / len] : fallback;
};
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** FFrames' Environment::studio(), a gradient backdrop with four softboxes. */
function defaultStudio() {
  const softbox = (dir, wDeg, hDeg, color) => {
    const d = norm3(dir);
    const u = norm3(cross3(d, [0, 1, 0]), [1, 0, 0]);
    const v = cross3(u, d);
    return {dir: d, u, v, hx: (wDeg * DEG) / 2, hy: (hDeg * DEG) / 2, color};
  };
  return {
    sky: [0.05, 0.055, 0.065],
    horizon: [0.12, 0.12, 0.13],
    ground: [0.02, 0.02, 0.022],
    softboxes: [
      softbox([-0.6, 0.75, 0.6], 50, 30, [3.2, 3.2, 3.3]),
      softbox([1.0, 0.2, 0.15], 14, 70, [2.4, 2.45, 2.6]),
      softbox([-0.3, 0.35, -1.0], 70, 8, [1.8, 1.9, 2.1]),
      softbox([0, 1, 0], 40, 40, [0.9, 0.9, 0.95]),
    ],
  };
}

function studioRadiance(studio, dir) {
  const soft = 0.015;
  const y = dir[1];
  let color;
  if (y >= 0) {
    color = mix3(studio.horizon, studio.sky, smoothstep(0, 0.08 + 0.35, y));
  } else {
    color = mix3(studio.horizon, studio.ground, smoothstep(0, 0.08, -y));
  }
  for (const b of studio.softboxes) {
    const d = dot3(dir, b.dir);
    if (d <= -0.2) continue;
    const a = b.hx + soft;
    const bb = b.hy + soft;
    if (Math.max(a, bb) < Math.PI / 2 && d <= Math.max(0, Math.cos(Math.hypot(a, bb)))) continue;
    const inside = (angle, half) => 1 - smoothstep(half - soft * 0.5, half + soft, angle);
    const au = Math.abs(Math.atan2(dot3(dir, b.u), d));
    const av = Math.abs(Math.atan2(dot3(dir, b.v), d));
    const mask = inside(au, b.hx) * inside(av, b.hy);
    if (mask > 0) {
      const energy = (b.hx * b.hy) / ((b.hx + soft * 0.75) * (b.hy + soft * 0.75));
      color = [
        color[0] + b.color[0] * mask * energy,
        color[1] + b.color[1] * mask * energy,
        color[2] + b.color[2] * mask * energy,
      ];
    }
  }
  return color;
}

/** Bakes the studio as an equirectangular linear HDR texture; PMREM turns it into an env map. */
function makeStudioEnvironment(THREE, studio) {
  const W = 512;
  const H = 256;
  const data = new Uint16Array(W * H * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    const lat = (v - 0.5) * Math.PI;
    const cl = Math.cos(lat);
    const sy = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const lon = (u - 0.5) * TAU;
      const dir = [cl * Math.cos(lon), sy, cl * Math.sin(lon)];
      const c = studioRadiance(studio, dir);
      const i = (y * W + x) * 4;
      data[i] = toHalf(c[0]);
      data[i + 1] = toHalf(c[1]);
      data[i + 2] = toHalf(c[2]);
      data[i + 3] = toHalf(1);
    }
  }
  const texture = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** FFrames Geometry::rounded_box, the same vertices and UVs. */
function roundedBoxGeometry(THREE, width, height, depth, radius, segments) {
  const hx = Math.abs(width) * 0.5;
  const hy = Math.abs(height) * 0.5;
  const hz = Math.abs(depth) * 0.5;
  const r = Math.max(0, Math.min(radius, Math.min(hx, hy, hz)));
  const ix = hx - r;
  const iy = hy - r;
  const iz = hz - r;
  const segs = Math.max(1, Math.round(segments));
  const axisCoords = (h) => {
    if (r <= 0) return [-h, h];
    const inner = h - r;
    const step = (k) => r * Math.tan(((k / segs) * Math.PI) / 4);
    const coords = [];
    for (let k = segs; k >= 1; k--) coords.push(-inner - step(k));
    coords.push(-inner);
    if (inner > 1e-6) coords.push(inner);
    for (let k = 1; k <= segs; k++) coords.push(inner + step(k));
    return coords;
  };
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (const [n, u, v] of faces) {
    const hn = Math.abs(n[0]) * hx + Math.abs(n[1]) * hy + Math.abs(n[2]) * hz;
    const hu = Math.abs(u[0]) * hx + Math.abs(u[1]) * hy + Math.abs(u[2]) * hz;
    const hv = Math.abs(v[0]) * hx + Math.abs(v[1]) * hy + Math.abs(v[2]) * hz;
    const us = axisCoords(hu);
    const vs = axisCoords(hv);
    const base = positions.length / 3;
    const su = Math.max(2 * hu, 1e-9);
    const sv = Math.max(2 * hv, 1e-9);
    for (const cv of vs) {
      for (const cu of us) {
        let px = n[0] * hn + u[0] * cu + v[0] * cv;
        let py = n[1] * hn + u[1] * cu + v[1] * cv;
        let pz = n[2] * hn + u[2] * cu + v[2] * cv;
        let nx = n[0];
        let ny = n[1];
        let nz = n[2];
        if (r > 0) {
          const cx = Math.max(-ix, Math.min(ix, px));
          const cy = Math.max(-iy, Math.min(iy, py));
          const cz = Math.max(-iz, Math.min(iz, pz));
          const dx = px - cx;
          const dy = py - cy;
          const dz = pz - cz;
          const len = Math.hypot(dx, dy, dz);
          if (len > 1e-9) {
            nx = dx / len;
            ny = dy / len;
            nz = dz / len;
            px = cx + nx * r;
            py = cy + ny * r;
            pz = cz + nz * r;
          }
        }
        positions.push(px, py, pz);
        normals.push(nx, ny, nz);
        uvs.push((cu + hu) / su, 1 - (cv + hv) / sv);
      }
    }
    const cols = us.length;
    const rows = vs.length;
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = base + j * cols + i;
        indices.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

/** FFrames' shadow fit: a square orthographic box around the casters in light space. */
function fitDirectionalShadow(THREE, light, box) {
  const dir = new THREE.Vector3().subVectors(light.target.position, light.position).normalize();
  const up = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(dir, up).normalize();
  const upv = new THREE.Vector3().crossVectors(right, dir).normalize();
  const corners = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const p of corners) {
    const px = p.dot(right);
    const py = p.dot(upv);
    const pz = p.dot(dir);
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
    minZ = Math.min(minZ, pz);
    maxZ = Math.max(maxZ, pz);
  }
  const pad = Math.max(maxX - minX, maxY - minY) * 0.02 + 1e-3;
  const extent = Math.max(maxX - minX, maxY - minY) + pad * 2;
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  const cam = light.shadow.camera;
  cam.left = midX - extent / 2;
  cam.right = midX + extent / 2;
  cam.bottom = midY - extent / 2;
  cam.top = midY + extent / 2;
  const radius = box.getSize(new THREE.Vector3()).length() * 0.5;
  const lightDist = light.position.distanceTo(light.target.position);
  cam.near = Math.max(0.1, lightDist - maxZ - radius * 2);
  cam.far = lightDist - minZ + radius * 2;
  cam.updateProjectionMatrix();
}

const defaultLoadAsset = (name) => fetch(new URL(`../assets/${name}`, import.meta.url)).then((r) => r.arrayBuffer());

function timerText(t) {
  const centis = Math.round(t * 100);
  const mins = Math.floor(centis / 6000);
  const secs = Math.floor(centis / 100) % 60;
  const cs = centis % 100;
  return `${mins}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/**
 * Builds the scene.
 * @param THREE the three.js namespace the caller uses, so that all objects share one copy.
 * @param {{width: number, height: number, fps: number, loadAsset?: (name: string) => Promise<ArrayBuffer>}} opts
 */
export async function createScene(THREE, opts) {
  const T = THREE || THREE_NS;
  const {width, height, fps, loadAsset = defaultLoadAsset} = opts;

  for (const name of ASSETS) {
    const buf = await loadAsset(name);
    const family = name === 'DMSans-Medium.ttf' ? 'DM Sans' : 'JetBrains Mono';
    const face = new FontFace(family, buf);
    await face.load();
    document.fonts.add(face);
  }

  const envTex = makeStudioEnvironment(T, defaultStudio());

  // ---- Level 1: the svgr logo, rendered once to a texture.
  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = 256;
  logoCanvas.height = 256;
  const logoCtx = logoCanvas.getContext('2d');
  logoCtx.fillStyle = '#2f81f7';
  logoCtx.fillRect(0, 0, 256, 256);
  logoCtx.beginPath();
  logoCtx.roundRect(14, 14, 228, 228, 28);
  logoCtx.strokeStyle = '#ffffff';
  logoCtx.lineWidth = 10;
  logoCtx.stroke();
  logoCtx.fillStyle = '#ffffff';
  logoCtx.font = '400 116px "DM Sans"';
  logoCtx.textAlign = 'center';
  logoCtx.textBaseline = 'alphabetic';
  logoCtx.fillText('ff', 128, 168);
  const logoTexture = new T.CanvasTexture(logoCanvas);
  logoTexture.colorSpace = T.SRGBColorSpace;
  logoTexture.minFilter = T.LinearFilter;
  logoTexture.magFilter = T.LinearFilter;

  // ---- Level 2: the logo on the faces of a turning cube, rendered at 480 x 480.
  const cubeScene = new T.Scene();
  cubeScene.environment = envTex;
  const cubeGeo = new T.BoxGeometry(1, 1, 1);
  const cubeMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0,
    map: logoTexture,
  });
  const cubeMesh = new T.Mesh(cubeGeo, cubeMat);
  cubeMesh.castShadow = true;
  cubeMesh.receiveShadow = true;
  cubeScene.add(cubeMesh);
  const cubeLight = new T.DirectionalLight(0xffffff, 2.0);
  cubeLight.position.set(2, 3, 4);
  cubeLight.target.position.set(0, 0, 0);
  cubeScene.add(cubeLight);
  cubeScene.add(cubeLight.target);
  cubeLight.castShadow = true;
  cubeLight.shadow.mapSize.set(2048, 2048);
  fitDirectionalShadow(T, cubeLight, new T.Box3(new T.Vector3(-0.9, -0.9, -0.9), new T.Vector3(0.9, 0.9, 0.9)));
  cubeLight.shadow.radius = 1.5;
  cubeLight.shadow.bias = -0.0005;
  const cubeCamera = new T.PerspectiveCamera(35, 1, 0.05, 500);
  cubeCamera.position.set(0, 0, 3.4);
  cubeCamera.lookAt(0, 0, 0);

  const cubeCanvas = document.createElement('canvas');
  cubeCanvas.width = CUBE_SIZE;
  cubeCanvas.height = CUBE_SIZE;
  const cubeRenderer = new T.WebGLRenderer({
    canvas: cubeCanvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  cubeRenderer.setPixelRatio(1);
  cubeRenderer.setSize(CUBE_SIZE, CUBE_SIZE, false);
  cubeRenderer.outputColorSpace = T.SRGBColorSpace;
  cubeRenderer.toneMapping = T.NeutralToneMapping;
  cubeRenderer.toneMappingExposure = 1;
  cubeRenderer.setClearColor(0x000000, 0);
  cubeRenderer.shadowMap.enabled = true;
  cubeRenderer.shadowMap.type = T.PCFSoftShadowMap;

  // ---- Level 3: the svgr UI with the cube render, redrawn every frame.
  const uiCanvas = document.createElement('canvas');
  uiCanvas.width = UI_W;
  uiCanvas.height = UI_H;
  const uiCtx = uiCanvas.getContext('2d');
  const uiTexture = new T.CanvasTexture(uiCanvas);
  uiTexture.colorSpace = T.SRGBColorSpace;
  uiTexture.minFilter = T.LinearFilter;
  uiTexture.magFilter = T.LinearFilter;
  uiTexture.generateMipmaps = false;

  const drawUi = (frameIndex, t) => {
    const ctx = uiCtx;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, UI_W, UI_H);
    ctx.fillStyle = '#161b22';
    ctx.fillRect(0, 0, UI_W, 96);
    const dot = (cx, color) => {
      ctx.beginPath();
      ctx.arc(cx, 48, 12, 0, TAU);
      ctx.fillStyle = color;
      ctx.fill();
    };
    dot(52, '#ff5f56');
    dot(88, '#ffbd2e');
    dot(124, '#27c93f');
    ctx.fillStyle = '#e6edf3';
    ctx.font = '400 38px "DM Sans"';
    ctx.textAlign = 'left';
    ctx.fillText('ctx.render_svgr', 168, 62);
    ctx.fillStyle = '#ff7b72';
    ctx.font = '400 40px "JetBrains Mono"';
    ctx.textAlign = 'right';
    ctx.fillText(timerText(t), 1232, 64);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#161b22';
    ctx.beginPath();
    ctx.roundRect(64, 148, 528, 528, 24);
    ctx.fill();
    ctx.drawImage(cubeCanvas, 88, 172, CUBE_SIZE, CUBE_SIZE);

    const rows = [
      ['svg  -> 3D', 236, '#7ee787'],
      ['3D   -> svg', 296, '#79c0ff'],
      ['svg  -> 3D', 356, '#d2a8ff'],
      ['3D   -> frame', 416, '#ffa657'],
    ];
    ctx.font = '400 34px "JetBrains Mono"';
    for (const [text, y, color] of rows) {
      ctx.fillStyle = color;
      ctx.fillText(text, 660, y);
    }
    ctx.fillStyle = '#8b949e';
    ctx.font = '400 30px "DM Sans"';
    ctx.fillText(`frame ${frameIndex}`, 660, 520);
    const progress = t / DURATION;
    ctx.fillStyle = '#30363d';
    ctx.beginPath();
    ctx.roundRect(660, 600, 540, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#2f81f7';
    ctx.beginPath();
    ctx.roundRect(660, 600, 18 + 522 * progress, 18, 9);
    ctx.fill();
    ctx.restore();
    uiTexture.needsUpdate = true;
  };

  // ---- Level 4: the monitor in the room.
  const scene = new T.Scene();
  scene.environment = envTex;
  const camera = new T.PerspectiveCamera(30, width / height, 0.05, 500);
  const frameMat = new T.MeshPhysicalMaterial({
    color: 0x2a2d33,
    metalness: 1.0,
    roughness: 0.35,
    clearcoat: 0.6,
    clearcoatRoughness: 0.05,
  });
  const body = new T.Group();
  body.position.set(0, 1.32, 0);
  scene.add(body);
  const bezel = new T.Mesh(roundedBoxGeometry(T, 1.84, 1.2, 0.09, 0.035, 4), frameMat);
  bezel.castShadow = true;
  bezel.receiveShadow = true;
  body.add(bezel);
  const screenMat = new T.MeshBasicMaterial({map: uiTexture});
  const screen = new T.Mesh(new T.PlaneGeometry(1.68, 1.05), screenMat);
  screen.position.set(0, 0, 0.0455);
  screen.castShadow = true;
  screen.receiveShadow = true;
  body.add(screen);
  const neck = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.62, 24), frameMat);
  neck.position.set(0, 0.5, -0.06);
  neck.castShadow = true;
  neck.receiveShadow = true;
  scene.add(neck);
  const base = new T.Mesh(roundedBoxGeometry(T, 0.8, 0.04, 0.42, 0.02, 3), frameMat);
  base.position.set(0, 0.2, -0.06);
  base.castShadow = true;
  base.receiveShadow = true;
  scene.add(base);
  const floor = new T.Mesh(
    new T.PlaneGeometry(20, 20),
    new T.ShadowMaterial({color: 0x000000, opacity: 0.55, transparent: true}),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.18, 0);
  floor.castShadow = false;
  floor.receiveShadow = true;
  scene.add(floor);

  const sun = new T.DirectionalLight(0xffffff, 2.5);
  sun.position.set(2.5, 6, 4);
  sun.target.position.set(0, 0, 0);
  scene.add(sun);
  scene.add(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 1.5;
  sun.shadow.bias = -0.0004;

  const casterBox = new T.Box3();
  const tmpBox = new T.Box3();
  const target = new T.Vector3(0, 1.1, 0);
  const poseAt = (t) => {
    const frameIndex = Math.round(t * fps);
    body.rotation.y = Math.sin((t / DURATION) * TAU) * 52 * DEG;

    const az = 12 * Math.sin(t * 0.4) * DEG;
    const el = 9 * DEG;
    const dist = 4.6;
    camera.position.set(
      target.x + Math.sin(az) * Math.cos(el) * dist,
      target.y + Math.sin(el) * dist,
      target.z + Math.cos(az) * Math.cos(el) * dist,
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();

    // The cube scene render for this frame.
    cubeMesh.rotation.set(t * 0.7, t * 1.1, 0.25);
    cubeRenderer.render(cubeScene, cubeCamera);
    drawUi(frameIndex, t);

    // Fit the sun's shadow box around the casters (body+screen, neck, base).
    scene.updateMatrixWorld(true);
    casterBox.makeEmpty();
    casterBox.expandByObject(body);
    tmpBox.setFromObject(neck);
    casterBox.union(tmpBox);
    tmpBox.setFromObject(base);
    casterBox.union(tmpBox);
    fitDirectionalShadow(T, sun, casterBox);
    return {t, frameIndex, bodyYaw: body.rotation.y};
  };
  poseAt(0);

  const hints = {
    toneMapping: 'Neutral',
    exposure: 1,
    bloom: null,
    depthOfField: null,
    shadowMapSize: 2048,
    msaaSamples: 4,
    transparentBackground: true,
    background: null,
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
      cubeScene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
      logoTexture.dispose();
      uiTexture.dispose();
      envTex.dispose();
      cubeRenderer.dispose();
    },
  };
}