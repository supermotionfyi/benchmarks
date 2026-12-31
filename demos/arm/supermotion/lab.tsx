import {
  CustomMesh3D,
  Extrude3D,
  Group3D,
  Mesh,
  Reflector3D,
  Ring3D,
  composeMatrix,
  type Material3D,
  type Vec2,
  type Vec3,
} from "supermotion";
import { RAD2DEG, TAU, hash } from "./math3d";
import { STENCIL_SHAPES } from "./stencils";
import { RACK_Z } from "./story";

const FLOOR_TILE = 2.4;
const FLOOR_SIZE = 60;
const FLOOR_REPEAT: Vec2 = [1 / FLOOR_TILE, 1 / FLOOR_TILE];

const FLOOR_MATERIAL: Material3D = {
  color: "#ffffff",
  roughness: 1.0,
  metalness: 0.0,
  map: { src: "assets/floor-color.png", repeat: FLOOR_REPEAT },
  normalMap: { src: "assets/floor-normal.png", repeat: FLOOR_REPEAT },
  aoMap: { src: "assets/floor-ao-rough.png", repeat: FLOOR_REPEAT },
  metalRoughMap: { src: "assets/floor-ao-rough.png", repeat: FLOOR_REPEAT },
};

const HAZARD_MATERIAL: Material3D = {
  color: "#ffffff",
  roughness: 0.55,
  metalness: 0.0,
  map: { src: "assets/hazard.png", repeat: [1, 1] },
};

const PAINT_MATERIAL: Material3D = {
  color: "#f3f3f0",
  roughness: 0.6,
  metalness: 0.0,
};

const GRID_MATERIAL: Material3D = {
  color: "#ffffff",
  roughness: 0.7,
  metalness: 0.0,
  map: { src: "assets/grid.png", repeat: [4, 4] },
};

const WALL_MATERIAL: Material3D = { color: "#c9ccd0", roughness: 0.8, metalness: 0.0 };
const SEAM_MATERIAL: Material3D = { color: "#b9bcc0", roughness: 0.7, metalness: 0.0 };
const BENCH_TOP_MATERIAL: Material3D = { color: "#d7d9dc", roughness: 0.5, metalness: 0.0 };
const BENCH_BASE_MATERIAL: Material3D = { color: "#b4b8bd", roughness: 0.6, metalness: 0.0 };
const SCREEN_MATERIAL: Material3D = {
  color: "#1b1c1f",
  roughness: 0.15,
  metalness: 0.0,
  emissive: "#ffffff",
  emissiveIntensity: 1.2,
  emissiveMap: "assets/screen.png",
};
const SHELF_MATERIAL: Material3D = { color: "#8d9196", metalness: 1.0, roughness: 0.45 };
const BIN_MATERIAL: Material3D = { color: "#ffffff", roughness: 0.55, metalness: 0.0 };
const RACK_BASE_MATERIAL: Material3D = { color: "#34363b", metalness: 1.0, roughness: 0.45 };
const RACK_ALU_MATERIAL: Material3D = { color: "#c9ccd1", metalness: 1.0, roughness: 0.32 };
const RACK_CAP_MATERIAL: Material3D = { color: "#5b5e64", metalness: 1.0, roughness: 0.5 };

function buildHazardGeometry(): { positions: Vec3[]; normals: Vec3[]; uvs: Vec2[]; indices: number[] } {
  const x0 = -2.9, x1 = 2.9, z0 = -2.15, z1 = 2.35;
  const strips: [Vec2, Vec2, number][] = [
    [[x0, z0], [x1, z0], 0.14],
    [[x0, z1], [x1, z1], 0.14],
    [[x0, z0 - 0.07], [x0, z1 + 0.07], 0.14],
    [[x1, z0 - 0.07], [x1, z1 + 0.07], 0.14],
  ];
  const positions: Vec3[] = [];
  const normals: Vec3[] = [];
  const uvs: Vec2[] = [];
  const indices: number[] = [];
  for (const [a, b, w] of strips) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = (-dz / len) * (w * 0.5);
    const nz = (dx / len) * (w * 0.5);
    const base = positions.length;
    const pts: Vec3[] = [
      [a[0] - nx, 0.003, a[1] - nz],
      [b[0] - nx, 0.003, b[1] - nz],
      [b[0] + nx, 0.003, b[1] + nz],
      [a[0] + nx, 0.003, a[1] + nz],
    ];
    for (const p of pts) {
      positions.push(p);
      normals.push([0, 1, 0]);
      uvs.push([p[0] / 0.3, p[2] / 0.3]);
    }
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  return { positions, normals, uvs, indices };
}

const HAZARD_MESH = buildHazardGeometry();

function buildReachDashes(): { matrices: number[][] } {
  const matrices: number[][] = [];
  for (let i = 0; i < 48; i += 2) {
    const a0 = (i / 48) * TAU;
    const a1 = ((i + 1) / 48) * TAU;
    const x0 = Math.sin(a0) * 2.05;
    const z0 = Math.cos(a0) * 2.05;
    const x1 = Math.sin(a1) * 2.05;
    const z1 = Math.cos(a1) * 2.05;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const angle = Math.atan2(z1 - z0, x1 - x0);
    matrices.push(
      composeMatrix({
        position: [(x0 + x1) * 0.5, 0.003, (z0 + z1) * 0.5],
        rotation: [-90, -angle * RAD2DEG, 0],
        scale: [len, 0.035, 1],
      }),
    );
  }
  return { matrices };
}

const REACH_DASHES = buildReachDashes();

const TRAY_OUTLINE = {
  matrices: [
    composeMatrix({ position: [0, 0.003, 0.95], rotation: [-90, 0, 0], scale: [3.5, 0.025, 1] }),
    composeMatrix({ position: [0, 0.003, 1.55], rotation: [-90, 0, 0], scale: [3.5, 0.025, 1] }),
    composeMatrix({ position: [-1.75, 0.003, 1.25], rotation: [-90, 90, 0], scale: [0.62, 0.025, 1] }),
    composeMatrix({ position: [1.75, 0.003, 1.25], rotation: [-90, 90, 0], scale: [0.62, 0.025, 1] }),
  ],
};

const WALL_SEAMS = {
  matrices: Array.from({ length: 13 }, (_, idx) =>
    composeMatrix({ position: [(idx - 6) * 2.4, 3.5, -8.84] }),
  ),
};

const SHELF_PLANKS = {
  matrices: [0.3, 0.82, 1.34, 1.86].map((y) => composeMatrix({ position: [-0.6, y, -8.58] })),
};

const SHELF_POSTS = {
  matrices: [-2.85, -0.6, 1.65].map((x) => composeMatrix({ position: [x, 1.0, -8.58] })),
};

function buildShelfBins(): { matrices: number[][]; colors: string[] } {
  const palette = ["#2f6fd0", "#2f6fd0", "#2f6fd0", "#f2bd00", "#d8422b", "#9ea3a8"];
  const rowYs = [0.3, 0.82, 1.34, 1.86];
  const matrices: number[][] = [];
  const colors: string[] = [];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 10; i++) {
      if (hash(row * 31 + i * 7 + 3) <= 0.12) continue;
      const x = -2.6 + i * 0.445 + (i >= 5 ? 0.04 : 0);
      const y = rowYs[row] + 0.015 + 0.13;
      const pick = Math.floor(hash(row * 13 + i * 5 + 1) * palette.length);
      matrices.push(composeMatrix({ position: [x, y, -8.55] }));
      colors.push(palette[pick]);
    }
  }
  return { matrices, colors };
}

const SHELF_BINS = buildShelfBins();

function buildRackPosts(): { matrices: number[][] } {
  const matrices: number[][] = [];
  for (let i = 0; i < 8; i++) {
    const x = -1.82 + i * 0.52;
    for (const z of [RACK_Z - 0.14, RACK_Z + 0.14]) {
      matrices.push(composeMatrix({ position: [x, 0.06, z] }));
    }
  }
  return { matrices };
}

const RACK_POSTS = buildRackPosts();

const BENCH_XS = [-4.5, 3.2];


function makeFloorMesh(): { positions: Vec3[]; normals: Vec3[]; uvs: Vec2[]; indices: number[] } {
  const h = FLOOR_SIZE * 0.5;
  return {
    positions: [[-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h]],
    normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]],
    uvs: [[-h, h], [h, h], [h, -h], [-h, -h]],
    indices: [0, 1, 2, 0, 2, 3],
  };
}

const FLOOR_MESH = makeFloorMesh();

function makeGridMesh(): { positions: Vec3[]; normals: Vec3[]; uvs: Vec2[]; indices: number[] } {
  const x0 = -1.725, x1 = 1.725, z0 = 0.975, z1 = 1.525;
  return {
    positions: [[x0, 0.0025, z1], [x1, 0.0025, z1], [x1, 0.0025, z0], [x0, 0.0025, z0]],
    normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]],
    uvs: [[x0, z1], [x1, z1], [x1, z0], [x0, z0]],
    indices: [0, 1, 2, 0, 2, 3],
  };
}

const GRID_MESH = makeGridMesh();

export function Lab(props: { lightLevel: () => number }) {

  return (
    <Group3D>
      <CustomMesh3D
        positions={FLOOR_MESH.positions}
        normals={FLOOR_MESH.normals}
        uvs={FLOOR_MESH.uvs}
        indices={FLOOR_MESH.indices}
        castShadow={false}
        receiveShadow={true}
        material={FLOOR_MATERIAL}
      />
      <Reflector3D
        width={FLOOR_SIZE}
        depth={FLOOR_SIZE}
        position={[0, 0.0008, 0]}
        reflectivity={0.04}
        fresnel={0}
        roughness={0.38}
      />

      <CustomMesh3D
        positions={HAZARD_MESH.positions}
        normals={HAZARD_MESH.normals}
        uvs={HAZARD_MESH.uvs}
        indices={HAZARD_MESH.indices}
        castShadow={false}
        receiveShadow={true}
        material={HAZARD_MATERIAL}
      />

      <Mesh
        geometry="plane"
        args={[1, 1]}
        instances={REACH_DASHES}
        castShadow={false}
        receiveShadow={true}
        material={PAINT_MATERIAL}
      />

      <Ring3D
        innerRadius={0.62}
        outerRadius={0.66}
        segments={96}
        rotation={[-90, 0, 0]}
        position={[0, 0.003, 0]}
        castShadow={false}
        receiveShadow={true}
        material={PAINT_MATERIAL}
      />

      <Group3D position={[1.15, 0.003, -0.75]} rotation={[0, -30, 0]}>
        {STENCIL_SHAPES["R-07"].map((shape) => (
          <Extrude3D
            contours={shape}
            depth={0.002}
            rotation={[-90, 0, 0]}
            castShadow={false}
            receiveShadow={true}
            material={PAINT_MATERIAL}
          />
        ))}
      </Group3D>

      {([["OUTPUT", 1.95, 1.95], ["PARTS", 2.1, -1.85], ["KEEP CLEAR", 0, 2.6]] as const).map(
        ([text, x, z]) =>
          STENCIL_SHAPES[text].map((shape) => (
            <Extrude3D
              contours={shape}
              depth={0.002}
              position={[x, 0.003, z]}
              rotation={[-90, 0, 0]}
              castShadow={false}
              receiveShadow={true}
              material={PAINT_MATERIAL}
            />
          )),
      )}

      <Mesh
        geometry="plane"
        args={[1, 1]}
        instances={TRAY_OUTLINE}
        castShadow={false}
        receiveShadow={true}
        material={PAINT_MATERIAL}
      />

      <CustomMesh3D
        positions={GRID_MESH.positions}
        normals={GRID_MESH.normals}
        uvs={GRID_MESH.uvs}
        indices={GRID_MESH.indices}
        castShadow={false}
        receiveShadow={true}
        material={GRID_MATERIAL}
      />

      <Mesh
        geometry="box"
        args={[30, 7, 0.3]}
        position={[0, 3.5, -9]}
        castShadow={false}
        receiveShadow={true}
        material={WALL_MATERIAL}
      />
      <Mesh
        geometry="box"
        args={[0.3, 7, 30]}
        position={[-9, 3.5, 0]}
        castShadow={false}
        receiveShadow={true}
        material={WALL_MATERIAL}
      />
      <Mesh
        geometry="box"
        args={[0.03, 7, 0.04]}
        instances={WALL_SEAMS}
        castShadow={false}
        receiveShadow={false}
        material={SEAM_MATERIAL}
      />

      <Mesh
        geometry="roundedBox"
        args={[16, 0.12, 0.05, 0.02]}
        position={[0, 2.6, -8.82]}
        castShadow={false}
        receiveShadow={false}
        material={() => ({
          color: "#ffffff",
          roughness: 0.5,
          emissive: "#fff4e6",
          emissiveIntensity: 2.2 * props.lightLevel(),
        })}
      />
      <Mesh
        geometry="roundedBox"
        args={[0.05, 0.12, 16, 0.02]}
        position={[-8.82, 2.6, 0]}
        castShadow={false}
        receiveShadow={false}
        material={() => ({
          color: "#ffffff",
          roughness: 0.5,
          emissive: "#fff4e6",
          emissiveIntensity: 2.2 * props.lightLevel(),
        })}
      />

      {BENCH_XS.map((bx) => (
        <Group3D>
          <Mesh
            geometry="roundedBox"
            args={[2.6, 0.06, 0.8, 0.02]}
            position={[bx, 0.92, -7.9]}
            material={BENCH_TOP_MATERIAL}
          />
          <Mesh
            geometry="roundedBox"
            args={[2.5, 0.85, 0.7, 0.03]}
            position={[bx, 0.44, -7.95]}
            material={BENCH_BASE_MATERIAL}
          />
          <Mesh
            geometry="roundedBox"
            args={[0.5, 0.35, 0.05, 0.02]}
            position={[bx - 0.6, 1.2, -8.1]}
            material={SCREEN_MATERIAL}
          />
        </Group3D>
      ))}

      <Mesh
        geometry="box"
        args={[4.5, 0.03, 0.5]}
        instances={SHELF_PLANKS}
        castShadow={false}
        receiveShadow={true}
        material={SHELF_MATERIAL}
      />
      <Mesh
        geometry="box"
        args={[0.04, 2.0, 0.5]}
        instances={SHELF_POSTS}
        castShadow={false}
        receiveShadow={true}
        material={SHELF_MATERIAL}
      />
      <Mesh
        geometry="roundedBox"
        args={[0.4, 0.26, 0.42, 0.02]}
        instances={SHELF_BINS}
        castShadow={false}
        receiveShadow={true}
        material={BIN_MATERIAL}
      />

      <Mesh
        geometry="roundedBox"
        args={[4.3, 0.02, 0.36, 0.008]}
        position={[0, 0.01, RACK_Z]}
        material={RACK_BASE_MATERIAL}
      />
      {[RACK_Z - 0.14, RACK_Z + 0.14].map((rz) => (
        <Group3D>
          <Mesh
            geometry="roundedBox"
            args={[4.2, 0.04, 0.04, 0.006]}
            position={[0, 0.12, rz]}
            material={RACK_ALU_MATERIAL}
          />
          <Mesh
            geometry="roundedBox"
            args={[4.2, 0.006, 0.012, 0.002]}
            position={[0, 0.142, rz]}
            material={RACK_CAP_MATERIAL}
          />
        </Group3D>
      ))}
      <Mesh
        geometry="roundedBox"
        args={[0.04, 0.12, 0.04, 0.006]}
        instances={RACK_POSTS}
        material={RACK_ALU_MATERIAL}
      />
    </Group3D>
  );
}
