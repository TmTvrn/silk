// What the puppets are made of. Each surface is one square of a painted sheet (assets/requests/silk-texture-batch-1.zip).
// Until a sheet has come back, its squares are stood in for by the Weaver's, tinted.
import * as THREE from 'three';

// Kept apart, or a bundler would pack every full-size sheet into the game, which brings its own small ones.
const HERE = import.meta.url;

/** Sheets that are painted, cut and in textures/NAME/. */
export const READY = ['gentleman', 'grub', 'helpers', 'silkworm', 'guests', 'minions'];

/** Squares in reading order. `as` is the Weaver square that stands in, `tint` its color meanwhile. */
export const SHEETS = {
  gentleman: { lacquer: ['legs', '#0a1c26'], lacquerWorn: ['knees', '#4a3a2a'], head: ['legs', '#22140c'], limbs: ['legs', '#2c1b11'], linen: ['matted', '#bfa277'], hat: ['matted', '#17171a'], hatWorn: ['matted', '#2b2826'], band: ['matted', '#8d8072'], brass: ['pins', '#8c6a38'], leather: ['thimble', '#6b3218'], leatherWorn: ['thimble', '#94603a'], label: ['bone', '#b99a68'] },
  silkworm: { felt: ['matted', '#dcc29c'], feltOld: ['matted', '#ad906a'], blush: ['matted', '#d8806a'], feltFirm: ['matted', '#dabd96'], thread: ['silk', '#d6ba92'], threadOld: ['silk', '#b2966f'], floss: ['matted', '#dfc7a3'], ring: ['silk', '#3d2b20'], inside: ['matted', '#1c1413'], amber: ['matted', '#93652a'], cord: ['silk', '#d6ba92'], polished: ['matted', '#c99f7c'] },
  grub: { paper: ['bone', '#b8722c'], patch: ['bone', '#cdb692'], scorched: ['bone', '#8f5a2a'], bamboo: ['peg', '#7d5a34'], cloth: ['matted', '#d0b290'], clothDyed: ['matted', '#8a6a48'], ruff: ['matted', '#4b423a'], mahogany: ['legs', '#4a2a17'], mahoganyWorn: ['peg', '#6a3c20'], tassel: ['silk', '#8f6c4a'], limbs: ['legs', '#1f1613'], wound: ['silk', '#2e2019'] },
  helpers: { felt: ['matted', '#0b0b0c'], feltWorn: ['matted', '#1a1715'], waxed: ['silk', '#131212'], waxedWorn: ['silk', '#2f1f15'], glove: ['thimble', '#1d1612'], gloveWorn: ['knees', '#4b3626'], stitch: ['silk', '#151416'], claw: ['horn', '#5a3a22'], lacquer: ['legs', '#0b0a0a'], cage: ['thimble', '#1b1c1c'], plate: ['thimble', '#6f716c'], copper: ['pins', '#67493a'] },
  guests: { bandage: ['matted', '#cdb794'], bandageOld: ['matted', '#a48a64'], gauze: ['matted', '#d8c6a6'], crimson: ['matted', '#5c1620'], patent: ['legs', '#120d0d'], brassOld: ['pins', '#7a5a2c'], iron: ['thimble', '#1c1c1e'], ironWorn: ['thimble', '#4a4038'], horn: ['horn', '#2a1a12'], tweed: ['matted', '#4a4038'], leaf: ['bone', '#4f6a2c'], spoon: ['peg', '#6b4023'] },
  minions: { armour: ['thimble', '#1a1a1c'], armourWorn: ['thimble', '#5a5048'], thorn: ['legs', '#0d0b0c'], ember: ['horn', '#e0401a'], egg: ['bone', '#d8c0a4'], web: ['silk', '#e0d2b8'], fuzz: ['matted', '#101012'], mothFur: ['matted', '#e2d3b8'], mothWing: ['bone', '#dccbae'], wingBrown: ['bone', '#8a6a48'], beetleWing: ['bone', '#cdb48a'], knit: ['silk', '#7f95ac'] },
};
/** Three strands twisted together: the light and dark of any thread thick enough to be a tube of its own. One round of the tube is one repeat. */
let plied; function ply() {
  if (plied) return plied; const N = 128, H = new Float32Array(N * N), make = (f, srgb) => { const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = f(i, j), k = (j * N + i) * 4; d[k] = p[0] * 255; d[k + 1] = p[1] * 255; d[k + 2] = p[2] * 255; d[k + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = 3 * i / N + 3 * j / N, a = Math.abs(Math.sin(Math.PI * s)); H[j * N + i] = a ** .6 + .05 * Math.sin(2 * Math.PI * (21 * i / N - 6 * j / N)) + .04 * Math.sin(2 * Math.PI * (34 * i / N + 5 * j / N)); }
  const h = (i, j) => H[((j + N) % N) * N + (i + N) % N];
  return plied = { n: make((i, j) => { const x = (h(i - 1, j) - h(i + 1, j)) * 2.6, y = (h(i, j - 1) - h(i, j + 1)) * 2.6, l = Math.hypot(x, y, 1); return [x / l / 2 + .5, y / l / 2 + .5, 1 / l / 2 + .5]; }), c: make((i, j) => { const v = Math.min(1, .66 + .34 * h(i, j)); return [v, v * (.94 + .06 * v), v * (.86 + .14 * v)]; }, true), m: make((i, j) => [Math.min(1, .45 + .55 * h(i, j)), .85, 0]) };
}
const METAL = { brass: 1, cage: .55, plate: .9, copper: 1, brassOld: 1, iron: .7, ironWorn: .7, armour: .5, armourWorn: .7 };

/** `where(set, square, kind)` says at what address a map is, or fetches it (a promise of a texture); set 'weaver' is hers. */
export async function surfaces(sheets, where = (set, n, k) => set === 'weaver' ? new URL(`../weaver-puppet/textures/maps/${n}-${k}.jpg`, HERE).href : new URL(`textures/${set}/${n}-${k}.jpg`, HERE).href) {
  const loader = new THREE.TextureLoader(), had = {};
  const load = (set, n) => had[`${set}/${n}`] ??= Promise.all(['c', 'n', 'm'].map(async k => {
    const at = where(set, n, k), t = typeof at === 'string' ? await loader.loadAsync(at) : await at; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; return t;
  })).then(([c, nm, m]) => ({ c, n: nm, m }));
  const T = {};
  await Promise.all(sheets.flatMap(s => Object.entries(SHEETS[s]).map(async ([n, [as, tint]]) => { T[`${s}.${n}`] = READY.includes(s) ? { ...await load(s, n) } : { ...await load('weaver', as), tint, as }; })));

  /** One surface. worn: the square it wears down to. o: anything a MeshPhysicalMaterial takes, and bump, vary (how much of the stand-in's pattern shows). */
  const make = (key, { worn, bump = 1, vary = .55, glow = 0, lit = 0, all = 0, coat = 0, strand = false, ...o } = {}) => {
    const t = strand ? { ...ply(), tint: SHEETS[key.split('.')[0]][key.split('.')[1]][1] } : T[key], w = worn && T[worn], n = key.split('.')[1], stand = !!t.tint;
    const m = new THREE.MeshPhysicalMaterial({ map: t.c, normalMap: t.n, roughnessMap: t.m, aoMap: t.m, roughness: 1, metalness: METAL[n] && stand ? METAL[n] : 0, vertexColors: true, ...o });
    if (!stand) { m.metalness = 1; m.metalnessMap = t.m; }
    m.normalScale.setScalar(bump);
    if (coat) { m.clearcoatNormalMap = t.n; m.clearcoatNormalScale.setScalar(coat); }
    m.onBeforeCompile = s => {
      let f = s.fragmentShader; const after = (chunk, code) => { f = f.replace(`#include <${chunk}>`, THREE.ShaderChunk[chunk] + '\n' + code); };
      // a stand-in keeps the pattern of light and dark, evened out, in its own color
      const paint = (x, tint) => { if (!tint) return `${x}.rgb`; const c = new THREE.Color(tint); return `(vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})*mix(1.,clamp(dot(${x}.rgb,vec3(.333))/max(dot(textureLod(${x === 'sampledDiffuseColor' ? 'map' : 'wC'},vMapUv,8.).rgb,vec3(.333)),.004),.2,2.2),${vary.toFixed(2)}))`; };
      if (stand) f = f.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', `diffuseColor.rgb*=${paint('sampledDiffuseColor', t.tint)};`));
      if (w) {
        Object.assign(s.uniforms, { wC: { value: w.c }, wN: { value: w.n }, wM: { value: w.m } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _wear;varying float vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear=_wear;');
        f = f.replace('#include <common>', '#include <common>\nvarying float vWear;uniform sampler2D wC,wN,wM;');
        const spot = `vec4 wornC=texture2D(wC,vMapUv);float wear=smoothstep(.38,.95,vWear+(texture2D(wM,vMapUv).g-.5)*.5+(dot(wornC.rgb,vec3(.333))-.1)*.6);wear=mix(${all.toFixed(2)},1.,wear);`;
        const at = f.includes('#include <map_fragment>') ? '#include <map_fragment>' : '#include <color_fragment>', base = at === '#include <map_fragment>' ? THREE.ShaderChunk.map_fragment + '\n' : '';
        f = f.replace(at, `${base}${spot}diffuseColor.rgb=mix(diffuseColor.rgb,${paint('wornC', w.tint)}*diffuse,wear);${base ? '' : '\n#include <color_fragment>'}`);
        after('roughnessmap_fragment', 'roughnessFactor=mix(roughnessFactor,texture2D(wM,vMapUv).g,wear);');
      }
      if (glow) after('emissivemap_fragment', `float rim=1.-abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*(${glow.toFixed(3)}*(.35+rim*rim));`);
      // paper with a flame behind it: hottest where you look straight through
      if (lit) after('emissivemap_fragment', `float through=abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.42)*${lit.toFixed(3)}*(.18+pow(through,5.));`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => [stand, t.tint, w?.tint, !!w, glow, lit, all, vary].join();
    m.name = key; return m;
  };
  const eyes = {
    glass: new THREE.MeshPhysicalMaterial({ color: '#a9aaa5', roughness: .12, clearcoat: 1, clearcoatRoughness: .03, vertexColors: true }),
    pupil: new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: .4, specularIntensity: .5, clearcoat: .12, clearcoatRoughness: .1 }),
    jet: new THREE.MeshPhysicalMaterial({ color: '#030303', roughness: .1, specularIntensity: .75 }),
    red: new THREE.MeshPhysicalMaterial({ color: '#c22408', emissive: '#ff4206', emissiveIntensity: .75, roughness: .08, clearcoat: 1, clearcoatRoughness: .03, vertexColors: true }),
    dark: new THREE.MeshStandardMaterial({ color: '#070606', roughness: .9 }),
    black: new THREE.MeshStandardMaterial({ color: '#141315', roughness: .6, vertexColors: true }),
  };
  eyes.red.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb*vColor.rgb;'); };      // the glow gathers at the bottom of the glass
  for (const [k, m] of Object.entries(eyes)) m.name = k;
  return { make, eyes };
}
