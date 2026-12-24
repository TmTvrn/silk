// You, nearly ready to change: hard clear amber, lit from within, with two folded wings asleep inside.
import { SHAPE, worm, art, also, beneath, down, moody, surfacesFor as wool, flex as swing } from './silkworm.js';

export const sheet = { file: 'silkworm-4-amber', cx: 443, cy: 810, three: 1177, turn: 30, back: 1916, strips: [835, 1555], sets: ['silkworm'] };
const [WINGS, LINES, RELIEF] = await Promise.all([art('wings'), art('amber-c', true), art('amber-n', true)]);
/** Solid geometry, no blending: each pixel follows the bent ray a little way into the resin and paints what lies there. Costs three texture reads, and never has to be sorted. */
const resin = (m, u, { thin, wings = false, cheeks = false, limb = false }) => also(m, `resin${thin}${wings}${cheeks}${limb}`, s => {
  Object.assign(s.uniforms, u); beneath(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWings,uLines;uniform float uGlow;').replace('#include <lights_physical_fragment>', `
    { vec3 o=normalize(vOut),e=normalize(vRay),v=normalize(vViewPosition); vec2 b=texture2D(normalMap,vNormalMapUv).xy-.5;
      vec3 r=refract(-e,normalize(o+vec3(b,0.)*.35),.68); float face=max(.42,-dot(r,o)); vec3 q=vBind+r*(24./face),deep=vBind+r*(60./face);
      #if NUM_DIR_LIGHTS>0
        vec3 sun=directionalLights[0].direction;
      #else
        vec3 sun=normalize(vec3(-.4,.55,.73));
      #endif
      float fibre=texture2D(map,q.xy/330.+q.z/500.).g/.24,cloud=texture2D(map,deep.xy/900.+.3).g/.24,lost=vColor.g;
      // light goes in on the bright side and gathers on the far one; thin parts let it all through
      float through=smoothstep(.75,-.55,dot(normalize(vNormal),sun)),rim=pow(1.-max(0.,dot(v,normalize(vNormal))),2.5),tip=${limb ? 'smoothstep(120.,335.,abs(vBind.x))' : '0.'},clear=clamp(${thin.toFixed(2)}+.12*tip+.42*through+.1*rim,0.,1.);
      vec3 inside=mix(mix(vec3(.12,.034,.005),vec3(.36,.1,.006),smoothstep(0.,.55,clear)),vec3(.8,.45,.035),smoothstep(.45,1.,clear))*mix(.8,1.2,clamp(fibre*.5,0.,1.))*mix(.85,1.15,clamp(cloud*.5,0.,1.));
      vec2 cell=floor(q.xy/11.),h=fract(sin(vec2(dot(cell,vec2(12.9,78.2)),dot(cell,vec2(39.3,11.1))))*43758.5); float bub=length(fract(q.xy/11.)-.3-.4*h)*11.;
      inside*=1.+step(.955,h.x)*(.9*smoothstep(1.7,1.,bub)-.35*smoothstep(2.4,1.7,bub));
      ${wings ? `vec2 w=texture2D(uWings,vec2((q.x+190.)/380.,(q.y+290.)/440.)).rg; float on=w.r*smoothstep(.02,.4,o.z)*step(-290.,q.y)*step(q.y,150.); inside=mix(inside,vec3(.86,.43,.095)*(.08+w.g*1.1)*mix(.85,1.1,through),on);` : ''}
      inside=mix(inside,vec3(.62,.35,.055)*mix(.6,1.3,clear),.55*tip); float line=smoothstep(.55,.85,texture2D(uLines,vMapUv).r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.33,.17),.7)*(.09+.3*line); ${cheeks ? 'float pink=.6*smoothstep(.02,.32,vWear); inside=mix(inside,vec3(.5,.13,.06),pink); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.13,.09),pink);' : ''} totalEmissiveRadiance+=inside*lost*uGlow; }
    #include <lights_physical_fragment>`);
});
export const surfacesFor = kit => {
  const { make } = kit, u = { uWings: { value: WINGS }, uLines: { value: LINES }, uGlow: { value: 1 } }, o = { roughness: .4, specularIntensity: .7, specularColor: '#ffdcb0', sheen: .15, sheenRoughness: .45, sheenColor: '#ffb870' };
  const part = (thin, bump, wings, more, limb) => { const m = resin(make('silkworm.amber', { ...o, ...more, bump }), u, { thin, wings, cheeks: !!more, limb }); m.normalMap = RELIEF; m.roughnessMap = m.aoMap = null; m.userData.u = u; return m; };
  return moody({ ...wool(kit), head: part(.27, .42, false, { worn: 'silkworm.blush' }), body: part(.22, .45, true), firm: part(.36, .4, false, null, true), tail: part(.6, .3), seam: make('silkworm.thread', { strand: true, bump: .5, vary: .4, color: '#f0b890', glow: .1 }), down: down('#c98a48') });
};
export const shape = { ...SHAPE, name: 'amber', seed: 41, sides: true, fluff: .06, nap: 8, lumps: .8, tile: 560, socket: 1.7, blush: .3, crease: [.95, .9, .85], bind: ['body', 'head', 'firm', 'tail'], hand: { ...SHAPE.hand, pink: [1, 1, 1] } };
/** How brightly it shines from within: root.userData.u.uGlow.value, 1 at rest. */
export const build = (mats, detail = 1, who) => { const r = worm(shape, mats, detail, who === 'supple'); r.userData.u = mats.body.userData?.u; return r; };
export const flex = swing;
