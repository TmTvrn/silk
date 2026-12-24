// Stand-in surfaces for the mockup, one per square of the texture sheet. The painted sheet replaces them.
import * as THREE from 'three';
const N = 512, { sin, PI, abs, floor, min, max } = Math, clamp = x => min(1, max(0, x));

// Repeating noise: px and py are whole numbers of cells across the tile
function field(px, py, seed) {
  const g = new Float32Array(px * py); let s = seed * 7919 + 1;
  for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
  const f = t => t * t * (3 - 2 * t);
  return (x, y) => {
    x = (x % 1 + 1) % 1 * px; y = (y % 1 + 1) % 1 * py;
    const a = floor(x) % px, b = floor(y) % py, c = (a + 1) % px, d = (b + 1) % py, u = f(x - floor(x)), v = f(y - floor(y));
    return (g[b * px + a] * (1 - u) + g[b * px + c] * u) * (1 - v) + (g[d * px + a] * (1 - u) + g[d * px + c] * u) * v;
  };
}
function paint(dark, light, h, gain = 1) {
  const c = [0, 1].map(() => { const e = document.createElement('canvas'); e.width = e.height = N; return e; });
  const x = c.map(e => e.getContext('2d')), I = x.map(q => q.createImageData(N, N));
  const A = new THREE.Color(dark), B = new THREE.Color(light), a = [A, B].map(q => { q = q.clone().convertLinearToSRGB(); return [q.r * 255, q.g * 255, q.b * 255]; });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [t, b] = h(i / N, j / N), k = (j * N + i) * 4;
    for (let q = 0; q < 3; q++) { I[0].data[k + q] = a[0][q] + (a[1][q] - a[0][q]) * clamp(t); I[1].data[k + q] = clamp(b * gain) * 255; }
    I[0].data[k + 3] = I[1].data[k + 3] = 255;
  }
  return c.map((e, i) => { x[i].putImageData(I[i], 0, 0); const t = new THREE.CanvasTexture(e); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}
const wood = (s, k = 1) => { const a = field(40, 3, s), b = field(110, 5, s + 1), c = field(6, 5, s + 2); return (x, y) => { const w = x + (c(x, y) - .5) * .03, g = a(w, y) * .5 + b(w, y) * .5; return [g * .8 + c(x, y) * .3 - .1, g * k + (b(w, y) < .22 ? -.4 : 0) + .2]; }; };
const metal = s => { const a = field(7, 7, s), b = field(30, 30, s + 1), c = field(170, 150, s + 2), d = field(5, 190, s + 3); return (x, y) => { const g = a(x, y) * .5 + b(x, y) * .3 + c(x, y) * .2; return [g + (d(x, y) > .93 ? .25 : 0), g + (c(x, y) > .9 ? -.4 : 0)]; }; };
const yarn = s => { const a = field(5, 16, s), b = field(60, 60, s + 1); return (x, y) => { const t = .5 + .5 * sin((x * 2 + y * 9) * 2 * PI); return [.22 * t + .4 * a(x, y) + .3 * b(x, y), t * .7 + b(x, y) * .3]; }; };
const matted = s => { const a = field(9, 60, s), b = field(60, 9, s + 1), c = field(6, 6, s + 2); return (x, y) => { const g = max(a(x + c(x, y) * .2, y), b(x, y + c(x, y) * .2)); return [g * .8 + c(x, y) * .3 - .15, g]; }; };
const horn = s => { const a = field(4, 26, s), b = field(50, 8, s + 1); return (x, y) => { const g = a(x, y) * .6 + b(x, y) * .4; return [g, g]; }; };

export function materials() {
  const env = 1, std = (o, h, bump) => { const [map, bumpMap] = paint(...o, h); return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: bump, vertexColors: true, envMapIntensity: env }); };
  // mix in the worn square where _wear is high
  const worn = (m, o, h, rough, metalness) => {
    const [map] = paint(...o, h);
    m.onBeforeCompile = s => {
      s.uniforms.wornMap = { value: map }; s.uniforms.wornPBR = { value: new THREE.Vector2(rough, metalness) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _wear;varying float vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear=_wear;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWear;uniform sampler2D wornMap;uniform vec2 wornPBR;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat wornMix=smoothstep(.12,.95,vWear+(diffuseColor.g-.04)*1.2);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(wornMap,vMapUv).rgb,wornMix);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,wornPBR.x,wornMix);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,wornPBR.y,wornMix);');
    };
    m.customProgramCacheKey = () => 'worn';
    return m;
  };
  const set = (m, roughness, metalness = 0) => Object.assign(m, { roughness, metalness });
  const rubbed = ['#32190e', '#7a4a2c'];
  const M = {
    wood: worn(set(std(['#070606', '#1d1917'], wood(1), .35), .40), rubbed, wood(5), .5, 0),
    hood: worn(set(std(['#08080a', '#25252a'], wood(9, 1.3), .7), .60), ['#4a2817', '#a06c46'], wood(5), .62, 0),
    face: set(std(['#050505', '#141213'], wood(14), .5), .6),
    metal: worn(set(std(['#26282a', '#4a4c4b'], metal(20), .5), .52, .8), ['#66696a', '#a5a59f'], metal(24), .40, .9),
    silk: set(std(['#a08c68', '#f0e4c6'], yarn(30), .5), .8),
    mat: set(std(['#3a3024', '#8d7c5e'], matted(34), 1), .92),
    bone: set(std(['#a98f68', '#eadcbc'], horn(40), .3), .42),
    horn: set(std(['#8a6238', '#e6cfa2'], horn(44), .35), .34),
    pin: worn(set(std(['#5b4632', '#8d7458'], metal(50), .3), .36, .9), ['#a09c94', '#dcd8ce'], metal(52), .26, .95),
    peg: set(std(['#4a2f1b', '#93683f'], wood(60), .5), .68),
    brass: new THREE.MeshStandardMaterial({ color: '#b08a45', roughness: .35, metalness: 1 }),
    thread: new THREE.MeshStandardMaterial({ color: '#0b0a0a', roughness: .5 }),
    fuzz: new THREE.MeshStandardMaterial({ color: '#cdbfa2', roughness: 1 }),
    eye: new THREE.MeshPhysicalMaterial({ color: '#858d92', roughness: .22, clearcoat: 1, clearcoatRoughness: .04, emissive: '#8f9aa3', emissiveIntensity: .10, sheen: .4 }),
  };
  for (const [k, m] of Object.entries(M)) m.name = k;
  return M;
}
