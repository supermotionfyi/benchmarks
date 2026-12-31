import { Image, Text, mount } from "nsh";
import {
  AbsoluteFill,
  Composition,
  CustomMesh3D,
  Group3D,
  Light,
  Mesh,
  Scene3D,
  loadFontFile,
  sceneDesc,
  svgTexture,
  useCurrentFrame,
  type Camera3D,
  type Material3D,
  type Vec2,
  type Vec3,
} from "supermotion";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const SECONDS = 8;
const FRAMES = FPS * SECONDS;
const UI_WIDTH = 1280;
const UI_HEIGHT = 800;
const CUBE_SIZE = 480;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

type MeshData = {
  positions: Vec3[];
  normals: Vec3[];
  uvs: Vec2[];
  indices: number[];
};

const FRAME_MATERIAL: Material3D = {
  color: "#2a2d33",
  metalness: 1,
  roughness: 0.35,
  clearcoat: 0.6,
  clearcoatRoughness: 0.05,
};

function makeRoundedBox(width: number, height: number, depth: number, radius: number, segments: number): MeshData {
  const hx = Math.abs(width) * 0.5;
  const hy = Math.abs(height) * 0.5;
  const hz = Math.abs(depth) * 0.5;
  const r = Math.max(0, Math.min(radius, hx, hy, hz));
  const ix = hx - r;
  const iy = hy - r;
  const iz = hz - r;
  const segs = Math.max(1, Math.round(segments));

  const axisCoords = (h: number): number[] => {
    if (r <= 0) return [-h, h];
    const inner = h - r;
    const step = (k: number) => r * Math.tan(((k / segs) * Math.PI) / 4);
    const coords: number[] = [];
    for (let k = segs; k >= 1; k--) coords.push(-inner - step(k));
    coords.push(-inner);
    if (inner > 1e-6) coords.push(inner);
    for (let k = 1; k <= segs; k++) coords.push(inner + step(k));
    return coords;
  };

  const faces: [Vec3, Vec3, Vec3][] = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];

  const halfDot = (a: Vec3) => Math.abs(a[0]) * hx + Math.abs(a[1]) * hy + Math.abs(a[2]) * hz;
  const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));

  const positions: Vec3[] = [];
  const normals: Vec3[] = [];
  const uvs: Vec2[] = [];
  const indices: number[] = [];

  for (const [n, u, v] of faces) {
    const hn = halfDot(n);
    const hu = halfDot(u);
    const hv = halfDot(v);
    const us = axisCoords(hu);
    const vs = axisCoords(hv);
    const base = positions.length;
    const su = Math.max(2 * hu, 1e-9);
    const sv = Math.max(2 * hv, 1e-9);

    for (const cv of vs) {
      for (const cu of us) {
        const px = n[0] * hn + u[0] * cu + v[0] * cv;
        const py = n[1] * hn + u[1] * cu + v[1] * cv;
        const pz = n[2] * hn + u[2] * cu + v[2] * cv;
        let outX = px;
        let outY = py;
        let outZ = pz;
        let nx = n[0];
        let ny = n[1];
        let nz = n[2];
        if (r > 0) {
          const cx = clamp(px, ix);
          const cy = clamp(py, iy);
          const cz = clamp(pz, iz);
          const dx = px - cx;
          const dy = py - cy;
          const dz = pz - cz;
          const len = Math.hypot(dx, dy, dz);
          if (len > 1e-9) {
            nx = dx / len;
            ny = dy / len;
            nz = dz / len;
            outX = cx + nx * r;
            outY = cy + ny * r;
            outZ = cz + nz * r;
          }
        }
        positions.push([outX, outY, outZ]);
        normals.push([nx, ny, nz]);
        uvs.push([(cu + hu) / su, 1 - (cv + hv) / sv]);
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

  return { positions, normals, uvs, indices };
}

function makePlane(width: number, height: number): MeshData {
  const hw = width * 0.5;
  const hh = height * 0.5;
  return {
    positions: [
      [-hw, -hh, 0],
      [hw, -hh, 0],
      [hw, hh, 0],
      [-hw, hh, 0],
    ],
    normals: [
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 1],
    ],
    uvs: [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    indices: [0, 1, 2, 0, 2, 3],
  };
}

const BEZEL_MESH = makeRoundedBox(1.84, 1.2, 0.09, 0.035, 4);
const BASE_MESH = makeRoundedBox(0.8, 0.04, 0.42, 0.02, 3);
const SCREEN_MESH = makePlane(1.68, 1.05);
const CUBE_MESH = makeRoundedBox(1, 1, 1, 0, 1);

const ROOM_SVG = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">`,
  `<defs><radialGradient id="room" cx="50%" cy="38%" r="75%">`,
  `<stop offset="0%" stop-color="#3a4150" />`,
  `<stop offset="100%" stop-color="#0b0d12" />`,
  `</radialGradient></defs>`,
  `<rect x="0" y="0" width="1920" height="1080" fill="url(#room)" />`,
  `</svg>`,
].join("");

const ROOM_URI = `data:image/svg+xml;utf8,${encodeURIComponent(ROOM_SVG)}`;

function formatTimer(seconds: number): string {
  const centis = Math.round(seconds * 100);
  const mins = Math.floor(centis / 6000);
  const secs = Math.floor(centis / 100) % 60;
  const cs = centis % 100;
  return `${mins}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function eulerXyzMatrix(rx: number, ry: number, rz: number): number[] {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return [
    cy * cz,
    cx * sz + sx * sy * cz,
    sx * sz - cx * sy * cz,
    0,
    -cy * sz,
    cx * cz - sx * sy * sz,
    sx * cz + cx * sy * sz,
    0,
    sy,
    -sx * cy,
    cx * cy,
    0,
    0,
    0,
    0,
    1,
  ];
}

function orbitCamera(target: Vec3, distance: number, azimuthDeg: number, elevationDeg: number, fov: number): Camera3D {
  const az = azimuthDeg * DEG;
  const el = elevationDeg * DEG;
  const cosEl = Math.cos(el);
  return {
    position: [
      target[0] + Math.sin(az) * cosEl * distance,
      target[1] + Math.sin(el) * distance,
      target[2] + Math.cos(az) * cosEl * distance,
    ],
    target,
    fov,
    near: 0.05,
    far: 500,
  };
}

function makeLogoSvg(sansFamily: string): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">`,
    `<rect x="0" y="0" width="256" height="256" fill="#2f81f7" />`,
    `<rect x="14" y="14" width="228" height="228" rx="28" fill="none" stroke="#ffffff" stroke-width="10" />`,
    `<text x="128" y="168" text-anchor="middle" font-family="${sansFamily}" font-size="116" fill="#ffffff">ff</text>`,
    `</svg>`,
  ].join("");
}

function makeUiSvg(sansFamily: string, monoFamily: string, frameIndex: number, seconds: number): string {
  const progress = seconds / SECONDS;
  const barWidth = 18 + 522 * progress;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" width="1280" height="800">`,
    `<rect x="0" y="0" width="1280" height="800" fill="#0d1117" />`,
    `<rect x="0" y="0" width="1280" height="96" fill="#161b22" />`,
    `<circle cx="52" cy="48" r="12" fill="#ff5f56" />`,
    `<circle cx="88" cy="48" r="12" fill="#ffbd2e" />`,
    `<circle cx="124" cy="48" r="12" fill="#27c93f" />`,
    `<text x="168" y="62" font-family="${sansFamily}" font-size="38" fill="#e6edf3">ctx.render_svgr</text>`,
    `<text x="1232" y="64" text-anchor="end" font-family="${monoFamily}" font-size="40" fill="#ff7b72">${formatTimer(seconds)}</text>`,
    `<rect x="64" y="148" width="528" height="528" rx="24" fill="#161b22" />`,
    `<image href="embed:cube" x="88" y="172" width="480" height="480" />`,
    `<text x="660" y="236" font-family="${monoFamily}" font-size="34" fill="#7ee787">svg</text><text x="0" y="0" transform="translate(762 236) scale(2 1)" font-family="${monoFamily}" font-size="34" fill="#7ee787">→</text><text x="823.2" y="236" font-family="${monoFamily}" font-size="34" fill="#7ee787">3D</text>`,
    `<text x="660" y="296" font-family="${monoFamily}" font-size="34" fill="#79c0ff">3D</text><text x="0" y="0" transform="translate(762 296) scale(2 1)" font-family="${monoFamily}" font-size="34" fill="#79c0ff">→</text><text x="823.2" y="296" font-family="${monoFamily}" font-size="34" fill="#79c0ff">svg</text>`,
    `<text x="660" y="356" font-family="${monoFamily}" font-size="34" fill="#d2a8ff">svg</text><text x="0" y="0" transform="translate(762 356) scale(2 1)" font-family="${monoFamily}" font-size="34" fill="#d2a8ff">→</text><text x="823.2" y="356" font-family="${monoFamily}" font-size="34" fill="#d2a8ff">3D</text>`,
    `<text x="660" y="416" font-family="${monoFamily}" font-size="34" fill="#ffa657">3D</text><text x="0" y="0" transform="translate(762 416) scale(2 1)" font-family="${monoFamily}" font-size="34" fill="#ffa657">→</text><text x="823.2" y="416" font-family="${monoFamily}" font-size="34" fill="#ffa657">frame</text>`,
    `<text x="660" y="520" font-family="${sansFamily}" font-size="30" fill="#8b949e">frame ${frameIndex}</text>`,
    `<rect x="660" y="600" width="540" height="18" rx="9" fill="#30363d" />`,
    `<rect x="660" y="600" width="${barWidth}" height="18" rx="9" fill="#2f81f7" />`,
    `</svg>`,
  ].join("");
}

function SvgIn3d() {
  const frame = useCurrentFrame();
  const dmSans = loadFontFile("assets/DMSans-Medium.ttf");
  const jetBrainsMono = loadFontFile("assets/JetBrainsMono-Regular.ttf");

  const sansFamily = () => dmSans() || "DM Sans";
  const monoFamily = () => jetBrainsMono() || "JetBrains Mono";

  const camera = (): Camera3D => {
    const t = frame() / FPS;
    return orbitCamera([0, 1.1, 0], 4.6, 12 * Math.sin(t * 0.4), 9, 30);
  };

  const bodyRotation = (): Vec3 => {
    const t = frame() / FPS;
    return [0, Math.sin((t / SECONDS) * TAU) * 52, 0];
  };

  const screenMaterial = (): Material3D => {
    const idx = frame();
    const t = idx / FPS;
    const sans = sansFamily();
    const mono = monoFamily();
    const logoTex = svgTexture(makeLogoSvg(sans), 256, 256);
    const cubeScene = sceneDesc({
      camera: { position: [0, 0, 3.4], target: [0, 0, 0], fov: 35, near: 0.05, far: 500 },
      environment: "studio",
      toneMapping: "neutral",
      antialias: 4,
      shadows: true,
      lights: [{ type: "directional", color: "#ffffff", intensity: 2, position: [2, 3, 4], target: [0, 0, 0], shadowMapSize: 2048, shadowSoftness: 1.5 }],
      objects: [
        {
          kind: "custom",
          positions: CUBE_MESH.positions,
          normals: CUBE_MESH.normals,
          uvs: CUBE_MESH.uvs,
          indices: CUBE_MESH.indices,
          matrix: eulerXyzMatrix(t * 0.7, t * 1.1, 0.25),
          material: {
            color: "#ffffff",
            roughness: 0.35,
            metalness: 0,
            map: logoTex,
          },
        },
      ],
    });
    return {
      color: "#ffffff",
      unlit: true,
      map: svgTexture(makeUiSvg(sans, mono, idx, t), UI_WIDTH, UI_HEIGHT, {
        embeds: {
          cube: { scene: cubeScene, width: CUBE_SIZE, height: CUBE_SIZE },
        },
      }),
    };
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Image src={ROOM_URI} style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }} />
      <Scene3D
        width={WIDTH}
        height={HEIGHT}
        camera={camera}
        environment="studio"
        shadows
        antialias={4}
        toneMapping="neutral"
      >
        <Light
          type="directional"
          color="#ffffff"
          intensity={2.5}
          position={[2.5, 7.05, 3.94]}
          target={[0, 1.05, -0.06]}
          shadowMapSize={2048}
          shadowSoftness={1.5}
          shadowBounds={1.4}
        />
        <Group3D position={[0, 1.32, 0]} rotation={bodyRotation}>
          <CustomMesh3D
            positions={BEZEL_MESH.positions}
            normals={BEZEL_MESH.normals}
            uvs={BEZEL_MESH.uvs}
            indices={BEZEL_MESH.indices}
            material={FRAME_MATERIAL}
          />
          <CustomMesh3D
            positions={SCREEN_MESH.positions}
            normals={SCREEN_MESH.normals}
            uvs={SCREEN_MESH.uvs}
            indices={SCREEN_MESH.indices}
            position={[0, 0, 0.0455]}
            material={screenMaterial}
          />
        </Group3D>
        <Mesh geometry="frustum" args={[0.06, 0.05, 0.62, 24]} position={[0, 0.5, -0.06]} material={FRAME_MATERIAL} />
        <CustomMesh3D
          positions={BASE_MESH.positions}
          normals={BASE_MESH.normals}
          uvs={BASE_MESH.uvs}
          indices={BASE_MESH.indices}
          position={[0, 0.2, -0.06]}
          material={FRAME_MATERIAL}
        />
        <Mesh
          geometry="plane"
          args={[20, 20]}
          position={[0, 0.18, 0]}
          rotation={[-90, 0, 0]}
          castShadow={false}
          receiveShadow={true}
          material={{ shadowCatcher: 0.55 }}
        />
      </Scene3D>
      <Text
        style={{
          position: "absolute",
          left: 96,
          top: 984,
          fontFamily: sansFamily(),
          fontSize: 34,
          lineHeight: 34,
          color: "#8b949e",
        }}
      >
        An svgr UI on a 3D screen. The UI holds a 3D render with an svgr logo.
      </Text>
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition id="svg-in-3d" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FRAMES} component={SvgIn3d} />
));
