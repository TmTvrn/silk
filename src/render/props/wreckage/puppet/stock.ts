/** Pieces of wreckage, as many of each as are wanted this frame: they are put out afresh every time, and every kind is drawn at once. */
import * as THREE from "three";
import type { Piece } from "../../../../../assets/puppets/wreckage.js";

/** What is not as it comes: how large, rolled about its own length, seen from behind, and how far along on its sheet. */
export interface Fit {
  sx?: number;
  sy?: number;
  sz?: number;
  roll?: number;
  turned?: boolean;
  u?: number;
  v?: number;
}
const AS_IT_COMES: Fit = {};

class Pile {
  readonly meshes: THREE.InstancedMesh[];
  private readonly piece: Piece;
  private readonly ground: THREE.Object3D;
  private room: number;
  private used = 0;
  private shifts: THREE.InstancedBufferAttribute;

  constructor(piece: Piece, ground: THREE.Object3D) {
    this.piece = piece;
    this.ground = ground;
    this.room = piece.room;
    this.shifts = shifts(this.room);
    this.meshes = this.lay();
  }

  add(at: THREE.Matrix4, u: number, v: number): void {
    if (this.used === this.room) this.grow();
    for (const mesh of this.meshes) mesh.setMatrixAt(this.used, at);
    this.shifts.setXY(this.used++, u, v);
  }
  settle(): void {
    for (const mesh of this.meshes) {
      mesh.visible = this.used > 0;
      mesh.count = this.used;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.shifts.needsUpdate = true;
    this.used = 0;
  }
  dispose(): void {
    for (const mesh of this.meshes) mesh.dispose();
    for (const shape of this.piece.shapes) shape.dispose();
  }

  private lay(): THREE.InstancedMesh[] {
    return this.piece.shapes.map((shape) => {
      shape.setAttribute("shift", this.shifts);
      const mesh = new THREE.InstancedMesh(shape, this.piece.material, this.room);
      mesh.frustumCulled = false;
      this.ground.add(mesh);
      return mesh;
    });
  }
  /** There is always room for one more. */
  private grow(): void {
    const old = this.meshes.splice(0);
    const had = this.shifts;
    this.room *= 2;
    this.shifts = shifts(this.room);
    (this.shifts.array as Float32Array).set(had.array);
    for (const shape of this.piece.shapes) shape.dispose();
    this.lay().forEach((mesh, i) => {
      const from = old[i] as THREE.InstancedMesh;
      (mesh.instanceMatrix.array as Float32Array).set(from.instanceMatrix.array);
      from.removeFromParent();
      from.dispose();
      this.meshes.push(mesh);
    });
  }
}
const shifts = (n: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);

const about = new THREE.Matrix4();
const turn = new THREE.Matrix4();

export class Stock {
  readonly root = new THREE.Group();
  private readonly piles = new Map<string, Pile>();
  private readonly paints = new Set<THREE.Material>();
  private any = false;

  constructor(pieces: readonly Piece[]) {
    for (const piece of pieces) {
      this.piles.set(piece.name, new Pile(piece, this.root));
      this.paints.add(piece.material);
    }
  }

  /** One of these, there, turned by `a`. */
  put(name: string, x: number, y: number, z: number, a = 0, { roll = 0, sx = 1, sy = 1, sz = 1, turned = false, u = 0, v = 0 }: Fit = AS_IT_COMES): void {
    const pile = this.piles.get(name);
    if (!pile) throw new Error(`There is no piece called ${name}.`);
    about.makeRotationZ(a);
    if (roll) about.multiply(turn.makeRotationX(roll));
    if (turned) about.multiply(turn.makeRotationY(Math.PI));
    about.multiply(turn.makeScale(sx, sy, sz)).setPosition(x, y, z);
    pile.add(about, u, v);
    this.any = true;
  }
  /** One of something 1 long, from here to there, and `r` thick. */
  span(name: string, x0: number, y0: number, x1: number, y1: number, z: number, r: number): void {
    this.put(name, x0, y0, z, Math.atan2(y1 - y0, x1 - x0), { sx: Math.hypot(x1 - x0, y1 - y0), sy: r, sz: r });
  }

  settle(): void {
    for (const pile of this.piles.values()) pile.settle();
    this.root.visible = this.any;
    this.any = false;
  }
  dispose(): void {
    this.root.removeFromParent();
    for (const pile of this.piles.values()) pile.dispose();
    for (const paint of this.paints) paint.dispose();
  }
}
