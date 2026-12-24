// The painted surfaces, cut from the texture sheets by textures/make-maps.py.
// Each square has three maps: -c color, -n normal, -m (red cavity shade, green roughness, blue metalness).
import * as THREE from 'three';

export async function materials(base = 'textures/maps/') {
  const loader = new THREE.TextureLoader();
  const tex = async (n, kind) => {
    const t = await loader.loadAsync(`${base}${n}-${kind}.jpg`);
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
  const patch = (m, worn, glow = 0) => {
    m.onBeforeCompile = s => {
      let f = s.fragmentShader;
      const at = (chunk, code) => { f = f.replace(`#include <${chunk}>`, code(THREE.ShaderChunk[chunk])); };
      if (worn) {
        Object.assign(s.uniforms, { wC: { value: T[worn].c }, wN: { value: T[worn].n }, wM: { value: T[worn].m } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _wear;varying float vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear=_wear;');
        at('common', c => c + '\nvarying float vWear;uniform sampler2D wC,wN,wM;');
        at('map_fragment', c => c + '\nfloat wear=smoothstep(.22,.85,vWear+(texture2D(aoMap,vAoMapUv).r-.9)*1.2);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(wC,vMapUv).rgb,wear);');
        at('roughnessmap_fragment', c => c + '\nroughnessFactor=mix(roughnessFactor,texture2D(wM,vMapUv).g,wear);');
        at('metalnessmap_fragment', c => c + '\nmetalnessFactor=mix(metalnessFactor,texture2D(wM,vMapUv).b,wear);');
        at('normal_fragment_maps', c => c.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz', 'mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(wN,vNormalMapUv).xyz,wear)'));
      }
      if (glow) at('emissivemap_fragment', c => c + `\nfloat edge=1.-abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*(${glow.toFixed(3)}*(.35+edge*edge));`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `${worn}|${glow}`;
    return m;
  };
  const M = {
    wood: patch(std('legs', { clearcoat: .08, clearcoatRoughness: .5 }), 'knees'),
    hood: patch(std('hood'), 'knees'),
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
  M.bead = new THREE.MeshPhysicalMaterial({ color: '#efe9da', roughness: .22, clearcoat: 1, clearcoatRoughness: .08 });
  M.linen = new THREE.MeshStandardMaterial({ color: '#d3c7ab', roughness: .95, side: THREE.DoubleSide });
  for (const [k, m] of Object.entries(M)) m.name = k;
  return M;
}
