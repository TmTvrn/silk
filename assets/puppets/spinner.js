// You, full of silk: longer and paler, the jaws small again, and two cords of golden silk shining through the skin.
import { SHAPE, worm, art, also, beneath, surfacesFor as wool, flex as swing } from './silkworm.js';
import { mix, step } from './workshop.js';

export const sheet = { file: 'silkworm-3-spinner', cx: 436, cy: 810, three: 1176, turn: 30, back: 1920, strips: [835, 1555], sets: ['silkworm'] };
const GLANDS = await art('glands');
export const surfacesFor = kit => {
  const m = wool(kit), u = { uGlands: { value: GLANDS }, uTime: { value: 0 }, uGlow: { value: 1 } };
  const shine = (mat, key, much) => { also(mat, key, s => {
    Object.assign(s.uniforms, u); beneath(s);
    // the cords lie a little under the skin, so they slide against it as it turns; its fibres show dark across them
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGlands;uniform float uTime,uGlow;').replace('#include <lights_physical_fragment>', `
      { vec3 o=normalize(vOut),q=vBind-normalize(vRay)*7.; vec2 g=texture2D(uGlands,vec2((q.x+120.)/240.,(q.y+430.)/720.)).rg*smoothstep(.0,.45,o.z)*step(-430.,q.y)*step(q.y,290.);
        float felt=clamp(1.+(texture2D(map,vMapUv).g-.62)*1.6,.45,1.4),run=uGlow*(1.+.16*sin(uTime*1.7)*sin(q.y*.022+uTime*2.6));
        ${key === 'glands' ? 'diffuseColor.rgb*=1.-.5*g.r;' : ''}
        totalEmissiveRadiance+=run*${much.toFixed(2)}*(vec3(1.75,.74,.13)*pow(g.r,1.7)*felt*(.85+.3*sin(q.y*.043+q.x*.02))+vec3(.75,.24,.022)*pow(g.g,1.25)*felt); }
      #include <lights_physical_fragment>`); }); mat.userData.u = u; };
  shine(m.body, 'glands', 1); shine(m.firm, 'glandlight', .07); return m;
};
const JAWS = {
  x: 53, y: 648, curve: [[51, 656, 180], [44, 663, 183], [33, 669, 180]], r: [[0, 9], [.3, 9], [.46, 7.4], [.5, 6.7], [.75, 4.9], [1, 2.1]],
  color: (t, n) => { const k = step(.44, .56, t), ring = t < .5 ? .6 + .4 * Math.abs(Math.sin(t * 26)) : 1; return [mix(.026, .08, k) * ring + .012 * n, mix(.013, .03, k) * ring + .004 * n, mix(.009, .018, k) * ring]; },
};
export const shape = {
  ...SHAPE, name: 'spinner', cx: 436, seed: 37, head: [205, .855], off: -2, tile: 440, foot: 30, jaws: JAWS, sides: true, bind: ['body', 'firm'], holes: { rings: [0, 2, 3, 4, 5], r: 7.5, h: -.05 },
  seams: [[514, -32, 15, 154], [626, -24, 26, 170, .2], [784, -34, 30, 172, .07], [906, -42, 32, 172, .07], [1034, -56, 37, 160, .05], [1152, -90, 46, 138, .02], [1260, -165, 50, 108], [1334, -252, 54, 92], [1355, -320, 68, 64]],
  feet: [[83, 797], [80, 930], [69, 1063], [56, 1199]],
  tail: [[1335, -352], [1318, -422], [1290, -474], [1262, -510]],
  arm: { shoulder: [168, 684, 6], elbow: [226, 748, 4], wrist: [291, 812, 6], r: [44, 40, 27] },
  hand: { palm: [311, 832, 8], thumb: [[303, 838, 24], [303, 862, 34]], tips: [[348, 876, 24], [357, 877, 7], [357, 871, -11]] },
  feeler: { root: [146, 353, 70], joint: [226, 391, 90], tip: [311, 466, 90], r: [33, 30, 25, 19.5] },
};
export const build = (mats, detail = 1, who) => { const r = worm(shape, mats, detail, who === 'supple'); r.userData.u = mats.body.userData?.u; return r; };
/** Lets the light run down the cords. To light them up or put them out: root.userData.u.uGlow.value, 1 at rest. */
export const live = (root, t) => { if (root.userData.u) root.userData.u.uTime.value = t; };
export const flex = [...swing, ['jawL', 'z', .18, 3], ['jawR', 'z', -.18, 3]];
