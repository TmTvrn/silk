import * as BABYLON from "@babylonjs/core";

/**
 * Generates a self-contained studio-style IBL environment on the CPU.
 *
 * Replaces the remote `environmentSpecular.env` dependency so the game renders
 * identically offline, inside sandboxed iframes, and in headless capture runs.
 *
 * Most character materials are glossy (metallic / clear-coat), so this map IS
 * their lighting. Layout (camera sits at -Z looking +Z):
 *   - a wide ivory key softbox behind the camera (upper-left): the centre of
 *     every glossy body reflects it, so the pearl larva reads bright and
 *     dark chitin gets a soft form highlight;
 *   - a dim lavender fill on the right so shadow sides keep some shape;
 *   - a cool cyan-white "rim dome" behind the play plane (+Z). Grazing
 *     reflections (silhouette edges, boosted by Fresnel) sample this region,
 *     which gives every glossy character a crisp cool rim against the dark shaft;
 *   - a darker band between them (directions perpendicular to the view) so the
 *     key highlight and the rim read as separate shapes;
 *   - a teal skylight from the shaft opening above and a faint violet floor bounce.
 */

const FACE_SIZE = 64;

type Vec3 = [number, number, number];

interface FaceAxes {
  name: "right" | "left" | "up" | "down" | "front" | "back";
  normal: Vec3;
  fileX: Vec3;
  fileY: Vec3;
}

// Must match CubeMapToSphericalPolynomialTools._FileFaces ordering/orientation.
const FACES: FaceAxes[] = [
  { name: "right", normal: [1, 0, 0], fileX: [0, 0, -1], fileY: [0, -1, 0] },
  { name: "left", normal: [-1, 0, 0], fileX: [0, 0, 1], fileY: [0, -1, 0] },
  { name: "up", normal: [0, 1, 0], fileX: [1, 0, 0], fileY: [0, 0, 1] },
  { name: "down", normal: [0, -1, 0], fileX: [1, 0, 0], fileY: [0, 0, -1] },
  { name: "front", normal: [0, 0, 1], fileX: [1, 0, 0], fileY: [0, -1, 0] },
  { name: "back", normal: [0, 0, -1], fileX: [-1, 0, 0], fileY: [0, -1, 0] }
];

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const KEY = normalize([-0.36, 0.42, -0.83]);
const FILL = normalize([0.7, -0.08, -0.71]);
const RIM_TOP = normalize([0.0, 0.58, 0.81]);
const RIM_LEFT = normalize([-0.62, 0.2, 0.76]);

/** Linear-space radiance for a world direction. Kept <= 1.0 for an LDR texture. */
function radiance(dir: Vec3): Vec3 {
  const y = dir[1];
  const z = dir[2];

  // Deep violet ambient base with a teal skylight from the shaft opening.
  const sky = smoothstep(-0.25, 1.0, y);
  let r = 0.02 + sky * 0.03;
  let g = 0.015 + sky * 0.062;
  let b = 0.042 + sky * 0.078;

  // Wide ivory key softbox behind the camera, plus a tighter hot core.
  const keyDot = Math.max(0, dot(dir, KEY));
  const key = Math.pow(keyDot, 2.6) * 0.78 + Math.pow(keyDot, 36.0) * 0.32;
  r += key * 1.0;
  g += key * 0.94;
  b += key * 0.86;

  // Cool lavender fill from the right.
  const fill = Math.pow(Math.max(0, dot(dir, FILL)), 4.0) * 0.2;
  r += fill * 0.72;
  g += fill * 0.7;
  b += fill * 1.0;

  // Darken the band perpendicular to the view so key and rim stay separate.
  const band = Math.exp(-z * z * 9.0) * (1.0 - sky * 0.6);
  const bandScale = 1.0 - band * 0.55;
  r *= bandScale;
  g *= bandScale;
  b *= bandScale;

  // Rim dome behind the play plane: what silhouette edges reflect.
  const back = smoothstep(0.05, 0.9, z);
  const rimTop = Math.pow(Math.max(0, dot(dir, RIM_TOP)), 3.0);
  const rimLeft = Math.pow(Math.max(0, dot(dir, RIM_LEFT)), 6.0);
  const rim = back * 0.34 + rimTop * 0.46 + rimLeft * 0.22;
  r += rim * 0.5;
  g += rim * 0.84;
  b += rim * 0.98;

  // Faint violet floor bounce.
  const floor = smoothstep(0.1, -0.9, y) * 0.03;
  r += floor * 0.7;
  g += floor * 0.25;
  b += floor * 1.0;

  return [Math.min(1, r), Math.min(1, g), Math.min(1, b)];
}

let cachedFaces: { bytes: Uint8Array[]; floats: Record<FaceAxes["name"], Float32Array> } | null = null;

function buildFaces() {
  if (cachedFaces) return cachedFaces;
  const bytes: Uint8Array[] = [];
  const floats = {} as Record<FaceAxes["name"], Float32Array>;
  const du = 2.0 / FACE_SIZE;
  const minUV = du * 0.5 - 1.0;

  for (const face of FACES) {
    const u8 = new Uint8Array(FACE_SIZE * FACE_SIZE * 4);
    const f32 = new Float32Array(FACE_SIZE * FACE_SIZE * 4);
    for (let y = 0; y < FACE_SIZE; y++) {
      const v = minUV + y * du;
      for (let x = 0; x < FACE_SIZE; x++) {
        const u = minUV + x * du;
        const dir = normalize([
          face.fileX[0] * u + face.fileY[0] * v + face.normal[0],
          face.fileX[1] * u + face.fileY[1] * v + face.normal[1],
          face.fileX[2] * u + face.fileY[2] * v + face.normal[2]
        ]);
        const c = radiance(dir);
        const i = (y * FACE_SIZE + x) * 4;
        f32[i] = c[0];
        f32[i + 1] = c[1];
        f32[i + 2] = c[2];
        f32[i + 3] = 1;
        u8[i] = Math.round(c[0] * 255);
        u8[i + 1] = Math.round(c[1] * 255);
        u8[i + 2] = Math.round(c[2] * 255);
        u8[i + 3] = 255;
      }
    }
    bytes.push(u8);
    floats[face.name] = f32;
  }
  cachedFaces = { bytes, floats };
  return cachedFaces;
}

export function createProceduralEnvironment(scene: BABYLON.Scene): BABYLON.BaseTexture {
  const { bytes, floats } = buildFaces();

  const texture = new BABYLON.RawCubeTexture(
    scene,
    bytes,
    FACE_SIZE,
    BABYLON.Constants.TEXTUREFORMAT_RGBA,
    BABYLON.Constants.TEXTURETYPE_UNSIGNED_BYTE,
    true,
    false,
    BABYLON.Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
  );
  texture.name = "proceduralStudioEnvironment";
  texture.gammaSpace = false;
  texture.lodGenerationScale = 0.8;

  texture.sphericalPolynomial = BABYLON.CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
    size: FACE_SIZE,
    right: floats.right,
    left: floats.left,
    up: floats.up,
    down: floats.down,
    front: floats.front,
    back: floats.back,
    format: BABYLON.Constants.TEXTUREFORMAT_RGBA,
    type: BABYLON.Constants.TEXTURETYPE_FLOAT,
    gammaSpace: false
  });

  return texture;
}
