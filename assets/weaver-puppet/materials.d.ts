import type { Material, Texture, WebGLRenderer } from "three";

export type Surfaces = Record<string, Material>;
/** `where` says at what address a map is, by its name: "silk-c". */
export function materials(where?: (name: string) => string): Promise<Surfaces>;
export function studio(renderer: WebGLRenderer): Texture;
