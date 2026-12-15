import * as BABYLON from "@babylonjs/core";

/**
 * Generates a self-contained studio-style IBL environment on the CPU.
 *
 * Replaces the remote `environmentSpecular.env` dependency so the game renders
 * identically offline, inside sandboxed iframes, and in headless capture runs.
 * Lighting layout (camera sits at -Z looking +Z):
 *   - cool overhead softbox for crisp top-edge rim highlights
 *   - two key softboxes behind the camera (upper-left / upper-right)
 *   - faint violet floor bounce and a teal horizon band for silhouette separation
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

const KEY_LEFT = normalize([-0.55, 0.45, -0.7]);
const KEY_RIGHT = normalize([0.6, 0.35, -0.72]);
const TOP = normalize([0.0, 1.0, -0.15]);

/** Linear-space radiance for a world direction. Kept <= 1.0 for an LDR texture. */
function radiance(dir: Vec3): Vec3 {
  const y = dir[1];
  const sky = smoothstep(-0.35, 0.75, y);

  let r = 0.018 + sky * 0.075;
  let g = 0.016 + sky * 0.078;
  let b = 0.03 + sky * 0.11;

  // Overhead softbox
  const top = Math.pow(Math.max(0, dot(dir, TOP)), 18.0) * 0.95;
  r += top * 0.86;
  g += top * 0.92;
  b += top * 1.0;

  // Key softboxes behind the camera
  const kl = Math.pow(Math.max(0, dot(dir, KEY_LEFT)), 26.0) * 0.9;
  r += kl * 0.95;
  g += kl * 0.97;
  b += kl * 1.0;

  const kr = Math.pow(Math.max(0, dot(dir, KEY_RIGHT)), 30.0) * 0.75;
  r += kr * 0.82;
  g += kr * 0.78;
  b += kr * 1.0;

  // Teal horizon band and violet floor bounce for figure/ground separation
  const horizon = Math.exp(-y * y * 30.0) * 0.06;
  r += horizon * 0.25;
  g += horizon * 0.85;
  b += horizon * 0.9;

  const floor = smoothstep(0.1, -0.9, y) * 0.035;
  r += floor * 0.7;
  g += floor * 0.2;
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
