// The painted surfaces, cut from the texture sheets by textures/make-maps.py.
// Each square has three maps: -c color, -n normal, -m (red cavity shade, green roughness, blue metalness).
import * as THREE from 'three';

/** `where` says at what address a map is, by its name: 'silk-c'. */
export async function materials(where = n => `textures/maps/${n}.jpg`) {
  const loader = new THREE.TextureLoader();
  const tex = async (n, kind) => {
    const t = await loader.loadAsync(where(`${n}-${kind}`));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const names = ['legs', 'knees', 'hood', 'thimble', 'metal', 'silk', 'matted', 'horn', 'bone', 'pins', 'peg', 'eye'], T = {};
  await Promise.all(names.map(async n => { const [c, nm, m] = await Promise.all(['c', 'n', 'm'].map(k => tex(n, k))); T[n] = { c, n: nm, m }; }));

  const std = (n, o = {}) => {
    const t = T[n], m = new THREE.MeshPhysicalMaterial({ map: t.c, normalMap: t.n, roughnessMap: t.m, metalnessMap: t.m, aoMap: t.m, roughness: 1, metalness: 1, vertexColors: true, ...o });
    if (o.bump) { m.normalScale.setScalar(o.bump); }
    return m;
  };
  // worn: blend to a second square where the model says it is rubbed, high spots first
  // glow: light passing softly through thin edges
  // all: how worn it is everywhere, before that
  const patch = (m, worn, glow = 0, all = 0) => {
    m.onBeforeCompile = s => {
      let f = s.fragmentShader;
      const at = (chunk, code) => { f = f.replace(`#include <${chunk}>`, code(THREE.ShaderChunk[chunk])); };
      if (worn) {
        Object.assign(s.uniforms, { wC: { value: T[worn].c }, wN: { value: T[worn].n }, wM: { value: T[worn].m } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _wear;varying float vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear=_wear;');
        at('common', c => c + '\nvarying float vWear;uniform sampler2D wC,wN,wM;');
        at('map_fragment', c => c + `\nfloat wear=smoothstep(.22,.85,vWear+(texture2D(aoMap,vAoMapUv).r-.9)*1.2);wear=mix(${all.toFixed(2)},1.,wear);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(wC,vMapUv).rgb,wear);`);
        at('roughnessmap_fragment', c => c + '\nroughnessFactor=mix(roughnessFactor,texture2D(wM,vMapUv).g,wear);');
        at('metalnessmap_fragment', c => c + '\nmetalnessFactor=mix(metalnessFactor,texture2D(wM,vMapUv).b,wear);');
        at('normal_fragment_maps', c => c.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz', 'mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(wN,vNormalMapUv).xyz,wear)'));
      }
      if (glow) at('emissivemap_fragment', c => c + `\nfloat edge=1.-abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*(${glow.toFixed(3)}*(.35+edge*edge));`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `${worn}|${glow}|${all}`;
    return m;
  };
  const M = {
    wood: patch(std('legs', { clearcoat: .08, clearcoatRoughness: .5 }), 'knees'),
    hood: patch(std('hood'), 'knees'),
    brow: patch(std('hood', { color: new THREE.Color(1.15, 1.12, 1.08) }), 'knees', 0, .5),   // half rubbed down to the brown, so that they are seen to move
    face: std('hood', { color: '#6d6664' }),
    metal: patch(std('thimble'), 'metal'),
    silk: patch(std('silk', { sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#d8cba9') }), null, .10),
    mat: std('matted'),
    bone: patch(std('bone', { color: '#f2e6cc' }), null, .14),
    horn: patch(std('horn', { color: '#f0dcb4', clearcoat: .35, clearcoatRoughness: .25 }), null, .20),
    pin: patch(std('pins'), 'metal'),
    peg: std('peg', { color: '#e0b48c' }),
    brass: new THREE.MeshStandardMaterial({ color: '#a8803c', roughness: .38, metalness: 1 }),
    thread: new THREE.MeshStandardMaterial({ color: '#0c0b0b', roughness: .5 }),
    fuzz: new THREE.MeshStandardMaterial({ color: '#b5a688', roughness: 1 }),
    eye: patch(std('eye', { color: '#b9bfc2', roughness: 1.6, clearcoat: 1, clearcoatRoughness: .03 }), null, .16),
  };
  // Her eyes: a shadow moves about deep inside the pearl, only just there. Each has its own color, light and width of pupil; the ball itself turns.
  const DEEP = '.60';                                       // how dark that shadow is: 1 would be a black pupil
  M.eye.color.set('#ffffff');
  const eye = M.eye.userData.eye = { tint: { value: Array.from({ length: 8 }, () => new THREE.Color('#b9bfc2')) }, pupil: { value: new Array(8).fill(0) }, glow: { value: new Array(8).fill(0) } }, plain = M.eye.onBeforeCompile;
  M.eye.onBeforeCompile = s => {
    plain(s); Object.assign(s.uniforms, { eyeTint: eye.tint, eyePupil: eye.pupil, eyeGlow: eye.glow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _eye;varying vec4 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye=_eye;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vEye;uniform vec3 eyeTint[8];uniform float eyePupil[8];uniform float eyeGlow[8];')
      .replace('#include <map_fragment>', `#include <map_fragment>\nint eyeN=int(vEye.w+.5);float eyeOff=acos(clamp(normalize(vEye.xyz).z,-1.,1.)),eyeWide=eyePupil[eyeN];float eyeHole=eyeWide<.02?0.:${DEEP}*(1.-smoothstep(eyeWide*.55,eyeWide*1.35,eyeOff));diffuseColor.rgb*=eyeTint[eyeN]*(1.-eyeHole);`)
      .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance+=eyeTint[eyeN]*eyeGlow[eyeN]*(1.-eyeHole);\n#include <lights_physical_fragment>');
  };
  M.eye.customProgramCacheKey = () => 'eye';
  M.bead = patch(std('silk', { vertexColors: false, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#d8cba9') }), null, .10);   // her silk again, on something small
  M.linen = new THREE.MeshStandardMaterial({ color: '#d3c7ab', roughness: .95, side: THREE.DoubleSide });
  for (const [k, m] of Object.entries(M)) m.name = k;
  return M;
}

/** A studio of softboxes for the reflections: a big cool key upper left, tall strips behind for the rim. */
export function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(.16, .16, .17);
  const box = (x, y, z, w, h, k, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(-7, 6, 7, 7, 7, 7, '#e9f0ff'); box(9, 1, 4, 3, 9, 2.2, '#fff1e0'); box(-8, 0, -6, 2.5, 12, 9, '#dfe9ff'); box(8, 2, -6, 2.5, 12, 10, '#dfe9ff'); box(0, 10, 0, 8, 8, 2.5); box(0, -9, 3, 9, 6, .7);
  const p = new THREE.PMREMGenerator(renderer), { texture } = p.fromScene(s, .02); p.dispose(); return texture;
}
