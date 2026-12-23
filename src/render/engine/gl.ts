/** Thin WebGL2 helpers. */
import type { Job } from "../../shared/job.ts";

export type GL = WebGL2RenderingContext;

/** A shader pair, and where each of the uniforms it was asked for is. One the compiler dropped is null, which WebGL ignores. */
export interface Program<U extends string = string> {
  handle: WebGLProgram;
  uniforms: Readonly<Record<U, WebGLUniformLocation | null>>;
}

export function createContext(canvas: HTMLCanvasElement): GL {
  const gl = canvas.getContext("webgl2", {
    antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance"
  });
  if (!gl) throw new Error("WebGL2 is not available");
  return gl;
}

export function program<const U extends string>(gl: GL, vs: string, fs: string, names: readonly U[]): Program<U> {
  const compile = (type: number, src: string): WebGLShader => {
    const sh = gl.createShader(type) as WebGLShader;
    gl.shaderSource(sh, "#version 300 es\nprecision highp float;\nprecision highp int;\n" + src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
    }
    return sh;
  };
  const handle = gl.createProgram() as WebGLProgram;
  gl.attachShader(handle, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(handle, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(handle) ?? "link");
  }
  const uniforms = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(handle, n)])) as Program<U>["uniforms"];
  return { handle, uniforms };
}

export interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
}

export function target(gl: GL, w: number, h: number, hdr: boolean): Target {
  const tex = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer() as WebGLFramebuffer;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { texture: tex, framebuffer: fbo, width: w, height: h };
}

export function dispose(gl: GL, t: Target): void {
  gl.deleteTexture(t.texture);
  gl.deleteFramebuffer(t.framebuffer);
}

/** Uploads packed relief data (height, albedo, warmth, coverage), tiling vertically. Yields between bands. */
export function* reliefTexture(gl: GL, data: Uint8Array, w: number, h: number): Job<WebGLTexture> {
  const tex = gl.createTexture() as WebGLTexture;
  const levels = Math.floor(Math.log2(Math.max(w, h))) + 1;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const band = 160;
  for (let y = 0; y < h; y += band) {
    const n = Math.min(band, h - y);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, data, y * w * 4);
    yield;
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}
