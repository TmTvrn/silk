/** A piece of cloth that is told where every corner of every stitch of it is. Each stitch has one colour, as if it had been worked in wool. */
import * as THREE from "three";
import type { Rgb } from "../../../engine/colour.ts";

const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];

export class Drape {
  private readonly across: number;
  private readonly rows: readonly number[];
  private readonly points: THREE.Vector3[];
  private readonly normals: THREE.Vector3[];
  private readonly geometry = new THREE.BufferGeometry();

  /** `sample` is a scrap of the stuff, left out of the weld; its place is taken. `rows` go from the top, 0, to the hem, 1. `tile` is how much cloth one square of the picture covers. */
  constructor(sample: THREE.Mesh, across: number, rows: readonly number[], colour: (u: number, v: number) => Rgb, size: readonly [number, number], tile: number) {
    this.across = across;
    this.rows = rows;
    const n = (across + 1) * rows.length;
    this.points = Array.from({ length: n }, () => new THREE.Vector3());
    this.normals = Array.from({ length: n }, () => new THREE.Vector3(0, 0, 1));
    const cells = across * (rows.length - 1);
    const [colours, uvs, index] = [new Float32Array(cells * 12), new Float32Array(cells * 8), new Uint32Array(cells * 6)];
    let c = 0;
    this.eachCell((i, j) => {
      const [u, v] = [(i + 0.5) / across, ((rows[j] as number) + (rows[j + 1] as number)) / 2];
      const tint = colour(u, v);
      for (let k = 0; k < 4; k++) {
        colours.set(tint, c * 12 + k * 3);
        uvs.set([((i + (k & 1)) / across) * (size[0] / tile), -(rows[j + (k >> 1)] as number) * (size[1] / tile)], c * 8 + k * 2);
      }
      index.set([0, 2, 1, 1, 2, 3].map((k) => c * 4 + k), c * 6);
      c++;
    });
    const { geometry: g } = this;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cells * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(cells * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    g.setAttribute("_wear", new THREE.BufferAttribute(new Float32Array(cells * 4), 1));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, sample.material);
    mesh.frustumCulled = false;
    // The rest is built a hundred pixels to a unit, and this in units.
    mesh.scale.setScalar(100 / 117.65);
    sample.parent?.add(mesh);
    sample.visible = false;
  }

  private eachCell(todo: (i: number, j: number) => void): void {
    for (let j = 0; j < this.rows.length - 1; j++) for (let i = 0; i < this.across; i++) todo(i, j);
  }

  /** `place` puts the corner `u` of the way along and `v` of the way down where it belongs. */
  lay(place: (u: number, v: number, out: THREE.Vector3) => void): void {
    const { across, geometry, normals, points, rows } = this;
    const wide = across + 1;
    rows.forEach((v, j) => {
      for (let i = 0; i <= across; i++) place(i / across, v, points[j * wide + i] as THREE.Vector3);
    });
    const last = rows.length - 1;
    for (let j = 0; j <= last; j++) for (let i = 0; i <= across; i++) {
      const at = (x: number, y: number): THREE.Vector3 => points[y * wide + x] as THREE.Vector3;
      a.copy(at(Math.min(across, i + 1), j)).sub(at(Math.max(0, i - 1), j));
      b.copy(at(i, Math.max(0, j - 1))).sub(at(i, Math.min(last, j + 1)));
      const n = (normals[j * wide + i] as THREE.Vector3).crossVectors(a, b);
      if (n.lengthSq() < 1e-9) n.set(0, 0, 1);
      n.normalize();
      // Turned over, it is lit as the back of it: three.js sees to that by itself, so it has to be told the truth here.
      // But never quite edge on, or it would catch the lamps behind the stage and burn white.
      n.z = (n.z < 0 ? -1 : 1) * Math.max(Math.abs(n.z), 0.5);
      n.normalize();
    }
    const [at, way] = [geometry.getAttribute("position"), geometry.getAttribute("normal")];
    let c = 0;
    this.eachCell((i, j) => {
      for (let k = 0; k < 4; k++) {
        const from = (j + (k >> 1)) * wide + i + (k & 1);
        at.setXYZ(c, ...(points[from] as THREE.Vector3).toArray());
        way.setXYZ(c, ...(normals[from] as THREE.Vector3).toArray());
        c++;
      }
    });
    at.needsUpdate = way.needsUpdate = true;
  }
}

/** The scrap of cloth in a model, by the name of what it is made of. */
export function scrapOf(root: THREE.Object3D, name: string): THREE.Mesh {
  const found = root.getObjectByName(`scrap.${name}`);
  if (!(found instanceof THREE.Mesh)) throw new Error(`There is no scrap of ${name}.`);
  return found;
}
