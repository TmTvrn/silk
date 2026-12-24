/** The painted cut-outs that only the ending needs. They are fetched when they are first asked for. */
import * as THREE from "three";

const loader = new THREE.TextureLoader();

export async function picture(url: URL, color = true): Promise<THREE.Texture> {
  const t = await loader.loadAsync(url.href);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
