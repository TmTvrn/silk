// Moves the 3D Weaver with the game's own animation (moves/game.js).
// The game says where her body, joints and feet are, on a flat plane; this turns that into 3D on her own proportions.
import * as THREE from 'three';
import { FLOORS, Sim, WEAVER, WeaverRig, createLarva, gapeOf, setWeaverMode, stepWeaver } from './game.js';
import { G, embody } from './body.js';
import { MOVES as ATTACKS } from './acts/attacks.js';
import { MOVES as MANNERS } from './acts/manners.js';
import { MOVES as FINALE } from './acts/finale.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const { sin, max, min, exp } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));

export const MOVES = { ...ATTACKS, ...MANNERS, ...FINALE };

const HOME = WEAVER.HOME_Y;

// ---------------------------------------------------------------- her

export function animate(root, mats) {
  const { bones } = root.userData, body = embody(root, mats, { WEAVER, gapeOf, home: HOME }), { C, legs, stage, props, still, eye } = body;

  let sim, rig, state, name = null, tour = null, follow = V(0, 0), drop = 0, tick = 0, cut = 0;
  const listeners = [], m1 = new THREE.Matrix4();

  function reset() {
    sim = new Sim(7, { awake: true });
    sim.phase = 'duel'; sim.landing = -200;
    const calm = { ...FLOORS[0], rest: [1e8, 1e9] };       // she never picks a fight on her own
    Object.defineProperty(sim, 'plan', { get: () => calm });
    sim.weaver.y = HOME; setWeaverMode(sim, 'prowl', 1e9);
    rig = new WeaverRig(); rig.light({ low: [0, 0, 0], warm: [0, 0, 0], lamps: 0 }, false);
    follow.set(0, 0, 0); drop = 0; body.forget();
    fresh();
  }
  function fresh() {
    state = {
      sim, rig, stage, mats, time: 0, dt: 0, speed: 1,        // `speed` is how fast the game runs under a performance: slow it to hold a pose
      line: true,                                          // the silk she hangs from
      props: null,                                         // a function to move props of your own, called last of all with where her feet, her mouth and the end of her thread are
       larva: 'cling', reel: 0, bite: false,
      cut(i) { sim.weaver.legHp[i] = 0; rig.sever(i, legs[i].side); body.sever(i); },
      lose(i) { sim.weaver.legHp[i] = 0; legs[i].cut = { gone: true }; },     // it went before we came in: only the socket is left
      /** It comes off as it is, and goes where the move takes it by this matrix. */
      leave(i) { sim.weaver.legHp[i] = 0; const go = new THREE.Matrix4(); legs[i].cut = { go, was: ['thigh', 'shin', 'needle'].map(p => bones[`leg${i}.${p}`].matrix.clone()) }; return go; },
      at: (bone, place) => V(...place).applyMatrix4(bones[bone].matrix),        // where a place on one of her parts is on the stage, and back again
      into: (bone, place) => V(...place).applyMatrix4(m1.copy(bones[bone].matrix).invert()),
      grow(i) { sim.weaver.legHp[i] = FLOORS[1].legHp; legs[i].cut = null; },
    };
    Object.assign(sim.larva, createLarva(0, 'true'), { invulnerable: 1e9 });
    sim.mind.chain = 0; sim.mind.post = 0;
  }
  function begin(n) {
    if (state) MOVES[name]?.end?.(state);
    cut = MOVES[name]?.straight || MOVES[n].straight ? 3 : 0;
    stage.clear(); name = n; fresh();
    const w = sim.weaver;
    if (w.mode !== 'prowl') setWeaverMode(sim, 'prowl', 1e9);
    drop = .55;                                            // a breath before each one
    if (MOVES[n].straight) { drop = 0; state.time = -.55; MOVES[n].start(state); }   // or straight in, as a cut, and the breath is hers to act
    for (const f of listeners) f(name);
  }

  function step(dt) {
    if (drop > 0) { drop -= dt; if (drop <= 0) { state.time = 0; MOVES[name].start(state); } }
    const w = sim.weaver, l = sim.larva, m = MOVES[name];
    state.dt = dt; state.time += dt;
    dt *= state.speed; sim.time += dt;
    if (drop <= 0 && m.run) { m.run(state, dt); rig.update(sim, dt); rig.footfalls.length = 0; if (m.over(state)) next(); return; }
    // her climb
    const goes = ['perch', 'sleep', 'wake', 'drop', 'dropped', 'stagger', 'bitten'].includes(w.mode) ? 0 : sim.plan.climbSpeed;
    const k = (goes > sim.scrollV ? 18 : 40) * dt; sim.scrollV += clamp(goes - sim.scrollV, -k, k); sim.shaft.pace = sim.scrollV;
    sim.scroll += sim.scrollV * dt; sim.landing -= sim.scrollV * dt;
    // whoever is on the other end of the thread
    l.state = state.larva; l.vx = l.vy = 0; l.invulnerable = 1e9; l.stateTime += dt;
    if (state.bite) { l.x = w.x + .4; l.y = w.y - 1.2; } else { l.x = 4 * sin(sim.time * .7); l.y = min(w.y - 4, w.y - 34 + state.reel); }
    if (state.larva === 'air' && w.mode === 'reel') l.slime = 3;
    stepWeaver(sim, dt);
    if (w.mode === 'perch') { w.y += (HOME + 1 - w.y) * (1 - exp(-3 * dt)); w.vy = 0; }
    if (w.mode === 'prowl') w.modeLength = 1e9;
    if (drop <= 0) { m.tick?.(state); }
    for (const b of sim.bolts) { b.x += b.vx * dt; b.y += b.vy * dt; b.age += dt; } sim.bolts = sim.bolts.filter(b => b.age < .7);
    sim.drain(); sim.freeze = sim.slowTime = 0;
    rig.update(sim, dt); rig.footfalls.length = 0;
    if (drop <= 0 && state.time > .3 && m.over(state)) next();
  }
  const next = () => begin(tour ? tour[(tour.indexOf(name) + 1) % tour.length] : name);

  function pose() {
    const m = drop <= 0 ? MOVES[name] : null;
    body.pose(sim, rig, { dt: tick, line: state.line, thread: true, bite: state.bite, cut: cut > 0, props: state.props, act: a => m?.act?.(a, state), dress: () => m?.dress?.(state) });
    cut--;
  }

  function rest() {
    for (const b of Object.values(bones)) b.matrix.identity();
    eye.pupil.value.fill(0); eye.glow.value.fill(0); for (const c of eye.tint.value) c.set('#b9bfc2');
    stage.clear(); props.visible = false; still.visible = true; root.position.set(0, 0, 0); tour = null; name = null; state = null;
  }

  return {
    names: Object.keys(MOVES),
    get name() { return name; },
    get moving() { return name !== null; },
    /** Where the performance wants the camera: { at (on the page), tall, wide, yaw, pitch, cut }. */
    get shot() { const { shot } = C, m = shot.on === 'head' ? body.head : shot.on === 'body' ? body.body : null, at = V(...shot.at); if (m) at.applyMatrix4(m).add(root.position); return { ...shot, at, cut: C.cut }; },
    onchange: f => listeners.push(f),
    /** One move over and over, or 'All' for each in turn, or null for the pose she was modelled in. */
    play(n) {
      if (!n) { rest(); return; }
      if (!state) { reset(); for (let i = 0; i < 90; i++) { name = 'Climb'; drop = 1; step(1 / 60); } }
      if (n !== 'All' && sim.weaver.legHp[1] <= 0) MOVES['Lose a leg'].end(state);
      tour = n === 'All' ? Object.keys(MOVES) : null;
      props.visible = true; still.visible = false; begin(n === 'All' ? tour[0] : n);
    },
    update(dt) {
      if (!name) return;
      for (let left = min(dt, .05); left > 1e-4; left -= 1 / 60) step(min(left, 1 / 60));
      tick = min(dt, .05); pose();
      // the camera goes after her, a little late
      const k = 1 - exp(-5 * dt); follow.x += (G * rig.posture.x * .8 - follow.x) * k; follow.y += (G * (rig.posture.y - HOME) - follow.y) * k; if (body.want.hang) follow.set(0, 0, 0);
      root.position.set(-follow.x, -follow.y, 0);
    },
  };
}
