// Moves the 3D Weaver with the game's own animation (moves/game.js).
// The game says where her body, joints and feet are, on a flat plane; this turns that into 3D on her own proportions.
import * as THREE from 'three';
import { FLOORS, Sim, WEAVER, WeaverRig, createLarva, gapeOf, setWeaverMode, stepWeaver } from './game.js';
import { actor, color } from './acting.js';
import { MOVES as ATTACKS } from './acts/attacks.js';
import { MOVES as MANNERS } from './acts/manners.js';
import { MOVES as FINALE } from './acts/finale.js';
import { solidLegs } from './solid.js';
import { strayEnd } from './stray.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const { PI, sin, cos, abs, max, min, exp, hypot, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

export const MOVES = { ...ATTACKS, ...MANNERS, ...FINALE };

/** Puppet units to one of the game's. Her legs match at this; her head and spool are bigger than the drawing's. */
const G = .42;
const HOME = WEAVER.HOME_Y;
const NECK = V(0, -.55, .30), WAIST = V(0, .85, 0), TIP = V(0, 4.08, 0), MOUTH = V(0, -2.04, .95);
/** Where silk leaves her: behind the whiskers, over the crossed needles that guide it. */
const LIPS = V(0, -1.66, .985);
/** Her round silk is in the way of a high reach: she holds her line this much lower, and it runs past her as much slower, so no hand slips. */
const HOLD = .5;
/** The middle of her head, how far it is from the middle of her thimble, and how much farther when her body is under it: her jaws need the room. */
const HEAD = V(0, -1.2, .3), SHORT = 1.2, LONG = 1.27;
/** Her line repeats in this length: ten turns of the twist, seven of the texture. */
const LAY = 5.6, TURNS = 10, TILES = 7;

// ---------------------------------------------------------------- her

export function animate(root, mats) {
  const { bones, legs: REST, eyes } = root.userData;
  const rope = ropeOf(mats.silk), thread = stick(.009, mats.fuzz), spun = stick(.012, mats.fuzz), sheet = sheetOf(mats.linen);
  const beads = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mats.bead); m.castShadow = true; return m; });
  const props = new THREE.Group(); props.add(rope, thread, spun, sheet, ...beads); props.visible = false; root.add(props);
  const still = root.children.find(m => m.isMesh && m.name === 'rope');
  const eye = mats.eye.userData.eye, cast = actor(), C = cast.now, stage = new THREE.Group(); props.add(stage);
  let want = cast.blank();

  // each leg's own measurements, and the plane it bends in
  const legs = Array.from({ length: 8 }, (_, i) => {
    const { hip, knee, ankle, foot } = REST[`leg${i}`], pole = bend(hip, knee, ankle), d1 = knee.clone().sub(hip), d2 = ankle.clone().sub(knee), d3 = foot.clone().sub(ankle), n = ankle.clone().sub(hip).cross(pole).normalize();
    return { i, side: i < 4 ? -1 : 1, pair: i % 4, hip, knee, ankle, foot, n, f: d1.length(), t: d2.length(), s: d3.length(), b1: basis(d1, n).invert(), b2: basis(d2, n).invert(), b3: basis(d3, n).invert(), fz: foot.z, bow: V(0, 0), bowed: V([.14, .12, .08, .10][i % 4] * (i < 4 ? -1 : 1), 0, .02), goal: null, cut: null };
  });

  // what the legs must keep out of (see solid.js); `from` lets off the part of an upper leg that is joined on there
  const solid = (part, middle, reach, from, touch) => ({ part, middle, reach, from, touch, into: null, out: null, m: new THREE.Matrix4(), w: new THREE.Matrix4() });
  const solids = [solid('spool', V(0, 1.96), [1.29, 1.29, 1.29], .1), solid('body', V(0, 0), [.86, .68, .80], .45), solid('head', V(0, -1.12, .46), [.88, .72, .92], .3, true), solid('head', V(0, -1.72, .96), [.78, .36, .24], .3, true)];
  const pins = [[V(.42, .20, .56), V(.86, .52, .92)], [V(.55, .06, .52), V(1.10, .20, .90)], [V(.52, -.10, .54), V(1.08, -.20, .92)]], rods = [...pins.map(() => ({ a: V(0, 0), b: V(0, 0), r: .05 })), { a: V(0, 0), b: V(0, 0), r: .11, held: true }];
  const crowd = solidLegs(8);
  // and what the loose end of her silk brushes over: the wood itself, with no room to spare
  const loose = strayEnd(root.userData.stray, root.userData.stray.map((_, i) => bones[`stray${i}`])), limbs = legs.map(() => [.12, .105, .055, .065].map(r => ({ a: V(0, 0), b: V(0, 0), r })));
  const collar = { a: V(0, 0), b: V(0, 0), r: .33 }, sticks = [...limbs.flat(), ...rods.slice(0, 3), collar], balls = [{ ...solids[0], reach: [1.25, 1.28, 1.24] }, { ...solids[1], reach: [.82, .66, .78] }, solids[2]];

  let sim, rig, state, name = null, tour = null, follow = V(0, 0), drop = 0, tick = 0, cut = 0;
  const listeners = [];

  function reset() {
    sim = new Sim(7, { awake: true });
    sim.phase = 'duel'; sim.landing = -200;
    const calm = { ...FLOORS[0], rest: [1e8, 1e9] };       // she never picks a fight on her own
    Object.defineProperty(sim, 'plan', { get: () => calm });
    sim.weaver.y = HOME; setWeaverMode(sim, 'prowl', 1e9);
    rig = new WeaverRig(); rig.light({ low: [0, 0, 0], warm: [0, 0, 0], lamps: 0 }, false);
    follow.set(0, 0, 0); drop = 0; crowd.forget(); loose.forget(); for (const l of legs) l.cut = null;
    fresh();
  }
  function fresh() {
    state = {
      sim, rig, stage, mats, time: 0, dt: 0, speed: 1,        // `speed` is how fast the game runs under a performance: slow it to hold a pose
      line: true,                                          // the silk she hangs from
      props: null,                                         // a function to move props of your own, called last of all with where her feet, her mouth and the end of her thread are
       larva: 'cling', reel: 0, bite: false,
      cut(i) { sim.weaver.legHp[i] = 0; const l = legs[i]; rig.sever(i, l.side); l.cut = { from: l.now.hip.clone(), at: [...rig.legs[i].hip], gone: false }; },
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

  const D = { stage: new THREE.Matrix4(), hang: new THREE.Matrix4(), body: new THREE.Matrix4(), head: new THREE.Matrix4(), spool: new THREE.Matrix4(), tip: new THREE.Matrix4(), thread: new THREE.Matrix4() };
  const heart = V(0, 0), hood = V(0, 0);
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  const about = (p, q, s, move) => { const o = p.clone(); if (move) o.add(move); return new THREE.Matrix4().compose(o, q, s ?? V(1, 1, 1)).multiply(m2.makeTranslation(-p.x, -p.y, -p.z)); };
  const turnZ = a => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
  const put = (n, m) => bones[n].matrix.copy(m);

  function pose() {
    const { posture, temper, spool, line, palps } = rig, w = sim.weaver, t = rig.t;
    // what the game has on her face, and then the performance on top of it
    want = cast.blank();
    const { menace } = temper, turned = posture.roll + posture.head.at, on = rig.attention.on, gx = on.x - posture.x, gy = on.y - posture.y, far = max(6, hypot(gx, gy));
    want.look = [(gx * cos(turned) + gy * sin(turned)) / far * .6, (gy * cos(turned) - gx * sin(turned)) / far * .6];
    want.mood = ['calm', 'anger', menace]; want.glow = .16 * menace;
    want.browTilt = [menace * .24, menace * .24]; want.browY = [.02 * menace, .02 * menace]; want.browIn = menace * .5;
    const heavy = w.mode === 'sleep' ? .97 : temper.dim * .55; want.lid = [heavy, heavy];
    if (drop <= 0) MOVES[name]?.act?.(want, state);
    want.cut ||= cut > 0; cast.follow(want, cut > 0 ? 1 : tick); cut--;   // nothing is carried over a cut
    const hung = want.hang;
    // body: the game's, and turned about the waist by the performance
    const turns = c => new THREE.Quaternion().setFromEuler(new THREE.Euler(-c.pitch, c.yaw, -c.roll, 'ZYX'));
    D.stage.compose(V(G * posture.x, G * (posture.y - HOME)), turnZ(posture.roll), V(1, 1, 1)); D.hang.copy(D.stage).multiply(about(NECK, turnZ(posture.head.at), null, V(0, 0)));
    D.body.copy(D.stage).multiply(about(WAIST, turns(C.body), null, V(C.body.x, C.body.y, C.body.z))); put('body', D.body);
    D.head.copy(D.body).multiply(about(NECK, turnZ(posture.head.at).multiply(turns(C.head)), null, V(posture.nodX.at * .5, posture.nodY.at * .5, 0).applyQuaternion(turnZ(-posture.roll)).add(V(C.head.x, C.head.y, C.head.z)))); put('head', D.head);
    if (hung) place(hung, turns);
    // face
    const gape = gapeOf(sim, temper, t), X = V(1, 0, 0);
    [-1, 1].forEach((s, i) => {
      put(`brow${s}`, m1.copy(D.head).multiply(about(V(.80 * s, -1.05, .95), turnZ(s * C.browTilt[i]), null, V(-.045 * s * C.browIn, C.browY[i], .03 * max(0, C.browY[i]) * 6))));
      const open = gape * .95 + C.jaw[i]; put(`jaw${s}`, m1.copy(D.head).multiply(about(V(.31 * s, -1.52, .95), turnZ(s * open), null, V(s * open * .10, 0, 0))));
    });
    put('whiskers', m1.copy(D.head).multiply(about(V(0, -1.57, 1.02), new THREE.Quaternion().setFromAxisAngle(X, -.45 * C.whisk), V(1 + .12 * abs(C.whisk), 1 + .1 * C.whisk, 1))));
    eyes.forEach((e, i) => {
      const side = i < 4 ? 0 : 1, small = i % 4 > 0, [ax, ay] = small ? C.lookSmall : C.look, lx = ax + C.strayX[i], ly = ay + C.strayY[i], lean = turnZ((side ? 1 : -1) * C.lidTilt[side]);
      put(`eye${i}`, m1.copy(D.head).multiply(about(e, new THREE.Quaternion().setFromEuler(new THREE.Euler(-clamp(ly, -.8, .8), clamp(lx, -.9, .9), 0, 'YXZ')))));
      const shut = clamp(max(C.lid[side] + (small ? C.small : 0) + C.each[i], C.blink ? temper.lid(side ? (i - 4) * 2 + 1 : i * 2) : 0)), up = clamp(min(C.low[side] + (small ? C.small * .4 : 0), 1 - shut));
      put(`lid${i}`, m1.copy(D.head).multiply(about(e, lean.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, PI * shut)))));
      put(`low${i}`, m1.copy(D.head).multiply(about(e, new THREE.Quaternion().setFromAxisAngle(X, -PI * up))));
      eye.tint.value[i].fromArray(C.tint[i]); eye.pupil.value[i] = C.pupil * (small ? 1.15 : 1); eye.glow.value[i] = C.glow;
    });
    // the two little arms by her mouth, from where the game holds the thread
    const a = -(posture.roll + posture.head.at), [mx, my] = posture.onHead(0, WEAVER.MOUTH / 1.16);
    [-1, 1].forEach((s, i) => {
      const h = palps.hands[i], x = h.x - mx, y = h.y - my, dx = x * cos(a) - y * sin(a), dy = x * sin(a) + y * cos(a) + .3;
      const from = V(.70 * s, -1.68, 1), rest = V(-.14 * s, -2.12, .945), to = rest.clone().add(V(dx * .75, dy * .75, .12 * abs(dx))); to.lerp(V(...C.palps[i].at), C.palps[i].w);
      const q = new THREE.Quaternion().setFromUnitVectors(rest.clone().sub(from).normalize(), to.clone().sub(from).normalize());
      put(`palp${s}`, m1.copy(D.head).multiply(about(from, q, null, to.clone().sub(from).setLength(to.distanceTo(from) - rest.distanceTo(from)).multiplyScalar(.25))));
      if (hung) {                                          // she hangs from these: the points are where they are put, and the needles as long as that takes
        const along = basis(rest.clone().sub(from), X), k = clamp(to.distanceTo(from) / rest.distanceTo(from), .7, 1.7);
        bones[`palp${s}`].matrix.copy(D.head).multiply(m1.makeTranslation(from.x, from.y, from.z)).multiply(m1.makeRotationFromQuaternion(q)).multiply(along).multiply(m1.makeScale(1, k, 1)).multiply(along.clone().invert()).multiply(m1.makeTranslation(-from.x, -from.y, -from.z));
      }
    });
    // spool: it hangs from the line, turns as it winds, and is squeezed
    const waist = WAIST.clone().applyMatrix4(D.body), breath = 1 + sin(t * (w.mode === 'sleep' ? 1.3 : 2.6)) * .015, squash = spool.squash + C.squash, long = 1 - squash * .4, wide = (1 + squash * .18) * breath;
    const lean = hung ? new THREE.Quaternion().setFromRotationMatrix(D.body).multiply(turnZ(hung.loll ?? 0)) : turnZ(spool.angle), axis = V(0, 1).applyQuaternion(lean);
    D.spool.compose(waist, lean, V(wide, long, wide)).multiply(m2.makeRotationY(spool.spin + C.spin)).multiply(m2.makeTranslation(-WAIST.x, -WAIST.y, 0)); put('spool', D.spool);
    const tip = waist.clone().addScaledVector(axis, (TIP.y - WAIST.y) * long);
    D.tip.compose(tip, lean, V(1, 1, 1)).multiply(m2.makeTranslation(-TIP.x, -TIP.y, 0)); put('tip', D.tip);
    for (let i = 0; i < 5; i++) {                          // fingers, kneading the line in
      const b = spool.spin * 1.5 + i * 2.3;
      put(`finger${i}`, m1.copy(D.tip).multiply(about(V(0, 3.9), new THREE.Quaternion().setFromEuler(new THREE.Euler(.05 * cos(b), 0, .05 * sin(b))), null, V(0, .05 * sin(b), 0))));
    }
    put('rope', D.tip);
    rope.visible = state.line; if (rope.visible) drawRope(rope, h => (line.at(h / G).x - line.at(0).x) * G, tip, sim.scroll * G * HOLD);

    // the thread she holds you by, as something a hand can be put to
    const mouth = LIPS.clone().applyMatrix4(D.head), held = MOUTH.clone().applyMatrix4(D.head), L = sim.larva, end = V(held.x + G * (L.x - mx), held.y + G * (L.y - my), held.z);
    D.thread.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, -1), end.clone().sub(mouth).normalize())).setPosition(mouth);

    const [bx, by] = posture.onBody(0, -.9), game = { waist: [bx, by], tip: spool.tip(posture), roll: posture.roll, line };
    heart.set(0, 0, 0).applyMatrix4(D.body); hood.set(0, -1.35, .55).applyMatrix4(D.head);
    for (const l of legs) aim(l, game, tip, axis);
    for (const o of solids) { o.m.copy(D[o.part]).multiply(m2.makeTranslation(o.middle.x, o.middle.y, o.middle.z)); o.out = o.m.elements; o.into = o.w.copy(o.m).invert().elements; }
    pins.forEach(([p, q], i) => { rods[i].a.copy(p).applyMatrix4(D.body); rods[i].b.copy(q).applyMatrix4(D.body); });
    rods[3].a.copy(tip); rods[3].b.set(tip.x + (line.at(4 / G).x - line.at(0).x) * G, tip.y + 4, tip.z);
    crowd.solve(legs, D.body, solids, rods);
    for (const l of legs) if (!l.cut?.gone && !l.cut?.go) draw(l);

    // the loose end of her silk goes last, round wherever everything else has come to
    legs.forEach((l, i) => {
      const [up, low, wrist, claw] = limbs[i], n = l.now;
      if (l.cut) { for (const s of limbs[i]) { s.a.set(0, 99, 0); s.b.set(0, 98, 0); } return; }
      const mid = n.ankle.clone().lerp(n.foot, .52).add(l.bow);
      up.a.copy(n.hip); up.b.copy(n.knee); low.a.copy(n.knee); low.b.copy(n.ankle); wrist.a.copy(n.ankle); wrist.b.copy(mid); claw.a.copy(mid); claw.b.copy(n.foot).lerp(mid, -.14);
    });
    collar.a.set(0, .55, 0).applyMatrix4(D.body); collar.b.set(0, .98, 0).applyMatrix4(D.body);
    balls.forEach((b, i) => { b.into = solids[i].into; b.out = solids[i].out; });
    if (C.cut) loose.forget(); loose.update(tick, D.spool, sticks, balls);

    // that thread, a bead of spit, web, a sheet
    thread.visible = C.thread && !state.bite && w.mode !== 'sleep' && w.mode !== 'wake' && L.y < w.y - 5;
    if (thread.visible) between(thread, mouth, end);
    const wind = w.mode === 'spitWindup' ? w.modeTime / w.modeLength : 0;
    beads.forEach((b, i) => {
      const s = i ? sim.bolts[i - 1] : null; b.visible = i ? !!s : wind > 0;
      if (i && s) { s.start ??= { m: mouth.clone(), x: s.x, y: s.y }; b.position.set(s.start.m.x + G * (s.x - s.start.x), s.start.m.y + G * (s.y - s.start.y), s.start.m.z); b.scale.set(.17, .26, .17); b.quaternion.copy(turnZ(Math.atan2(-s.vx, s.vy))); }
      else if (wind) { b.position.copy(mouth); b.position.y -= .12; b.scale.setScalar(.05 + .16 * wind + sin(t * 40) * .008 * wind); b.quaternion.identity(); }
    });
    spun.visible = w.mode === 'weaveWindup';
    if (spun.visible) between(spun, tip, legs[sim.mind.weaveFrom > 0 ? 7 : 3].now.foot);
    const cloth = temper.manner?.cloth?.(temper.mannerTime) ?? 0;
    sheet.visible = cloth > .03; if (sheet.visible) hang(sheet, legs[0].now.foot, legs[4].now.foot, cloth, t);
    // and whatever the performance has brought, now that her feet are where they will be
    state.props?.({ feet: legs.map(l => l.now?.foot), mouth, end: V(held.x + G * (L.x - mx), held.y + G * (L.y - my), held.z) }, tick);
    if (drop <= 0) MOVES[name]?.dress?.(state);
  }

  /** Where a performance has hung her: her head there, and her body swung round it (see `hang` in acting.js). */
  function place({ at, roll = 0, yaw = 0, under = 0 }, turns) {
    const way = V(-sin(under), cos(under)), low = ease(abs(under) / PI), neck = HEAD.clone().addScaledVector(way, .65), whole = new THREE.Matrix4().compose(V(...at), turns({ yaw, pitch: 0, roll: -roll }), V(1, 1, 1));
    const { head: h, body: b } = C; D.stage.identity(); D.hang.identity();
    D.head.copy(whole).multiply(m2.makeTranslation(-HEAD.x, -HEAD.y, -HEAD.z)).multiply(about(neck, turns(h), null, V(h.x, h.y, h.z))); put('head', D.head);
    D.body.copy(whole).multiply(m2.makeTranslation(-HEAD.x, -HEAD.y, -HEAD.z)).multiply(about(neck, turns(b), null, V(b.x, b.y, b.z)))
      .multiply(m2.makeTranslation(way.x * (SHORT + (LONG - SHORT) * low), HEAD.y + way.y * (SHORT + (LONG - SHORT) * low), 0)).multiply(m2.makeRotationZ(under)); put('body', D.body);
  }

  /** Where the game would have this leg, on her own proportions. */
  function aim(l, game, tip3, axis3) {
    let g = rig.legs[l.i];
    const key = `leg${l.i}`, { side: s, pair } = l;
    const hip = l.hip.clone().applyMatrix4(D.body), foot = V(0, 0);
    if (l.cut?.go) { put(`${key}.socket`, D.body); ['thigh', 'shin', 'needle'].forEach((p, i) => put(`${key}.${p}`, m1.multiplyMatrices(l.cut.go, l.cut.was[i]))); return; }
    if (l.cut) {                                           // off her, and on its way down
      const it = rig.severed.items.find(x => x.index === l.i);
      l.cut.gone ||= !it;
      put(`${key}.socket`, D.body);
      if (l.cut.gone) { for (const p of ['thigh', 'shin', 'needle']) bones[`${key}.${p}`].matrix.makeScale(0, 0, 0); return; }
      const [a, b, c, d] = it.joints; g = { hip: [a.x, a.y], knee: [b.x, b.y], ankle: [c.x, c.y], x: d.x, y: d.y, state: 'free', step: 1 };
      hip.copy(l.cut.from).add(V(G * (a.x - l.cut.at[0]), G * (a.y - l.cut.at[1]), 0));
    }
    const [hx, hy] = g.hip;
    const planted = l.hip.clone().applyMatrix4(D.stage);   // the feet stay put when she only leans
    if (l.cut) foot.set(hip.x + G * (g.x - hx), hip.y + G * (g.y - hy), 0);
    else if (pair === 1 || pair === 2) foot.set(planted.x + G * (g.x - hx), planted.y + G * (g.y - hy), 0);
    else {
      // Her spool and head are longer than the drawing's. Between hip and tip (or mouth) heights are stretched to suit.
      const up = pair === 3, a2 = up ? Math.atan2(game.tip[1] - game.waist[1], game.tip[0] - game.waist[0]) : game.roll - PI / 2;
      const ux = cos(a2), uy = sin(a2), o2 = up ? game.tip : rig.posture.onHead(0, WEAVER.MOUTH / 1.16), o3 = up ? tip3 : MOUTH.clone().applyMatrix4(D.hang), u3 = up ? axis3 : V(ux, uy);
      const along = (x, y, o) => (x - o[0]) * ux + (y - o[1]) * uy, across = (x, y, o) => (x - o[0]) * uy - (y - o[1]) * ux;
      const far2 = -along(hx, hy, o2), v = far2 + along(g.x, g.y, o2), q2 = across(g.x, g.y, o2), qh2 = across(hx, hy, o2);
      const dx = planted.x - o3.x, dy = planted.y - o3.y, far3 = -(dx * u3.x + dy * u3.y), qh3 = dx * u3.y - dy * u3.x;
      const top = ease(v / far2), v3 = v < 0 ? v * G : v < far2 ? v * far3 / far2 : far3 + G * (up ? HOLD : 1) * (v - far2) + (up ? .22 * min(1, v - far2) : 0);
      const q3 = G * q2 + (qh3 - G * qh2) * (1 - top);
      foot.set(o3.x + u3.x * (v3 - far3) + u3.y * q3, o3.y + u3.y * (v3 - far3) - u3.x * q3, 0);
      if (up && g.rope) foot.x += s * .17 * top;
    }
    // depth: braced feet reach back as she was modelled, hands come forward round her face, a stepping foot lifts toward you
    const local = foot.clone().applyMatrix4(m1.copy(D.body).invert()), near = pair === 0 ? ease((1.9 - abs(local.x)) / .8) * ease((local.y + 4.4) / 1.2) * ease((.6 - local.y) / .8) : 0;
    l.near = (l.near ?? 0) + (near - (l.near ?? 0)) * .25;
    foot.z = l.fz + (1.45 - l.fz) * l.near + (g.state === 'swing' ? sin(PI * g.step) * .35 : 0);
    if (pair === 3) foot.z += (.06 - foot.z) * (g.rope ? 1 : .5);

    // or wherever the performance wants it
    const h = C.hands[l.i], hw = l.cut ? 0 : h.w.x, by3 = h.on === 'head' ? D.head : h.on === 'body' ? D.body : h.on === 'thread' ? D.thread : D.stage;
    if (hw) foot.lerp(V(h.at[0].x, h.at[1].x, h.at[2].x).applyMatrix4(by3), hw);
    // the last joint comes in at the angle the game gives it
    const tz = clamp((l.foot.z - l.ankle.z) / l.s, -.6, .2) * (1 - l.near), tx = g.x - g.ankle[0], ty = g.y - g.ankle[1], tl = hypot(tx, ty) || 1, flat = sqrt(1 - tz * tz);
    const T = V(tx / tl * flat, ty / tl * flat, tz);
    if (hw) { const way = h.point ? V(...h.point).transformDirection(by3) : foot.clone().sub(hip).normalize().add(V(0, -.25, .15)).normalize(); T.lerp(way, hw).normalize(); }
    const ankle = foot.clone().addScaledVector(T, -l.s);
    const A = ankle.clone().sub(hip);
    if (l.reach && !l.cut) {                               // no quicker than wood can be swung: so far round, and so far in or out
      const from = l.reach.length(), to = A.length(), u = l.reach.clone().divideScalar(from), v = A.clone().divideScalar(to), turn = u.angleTo(v), most = 13 * tick;
      if (turn > most) { const pin = u.clone().cross(v); if (pin.lengthSq() < 1e-6) pin.set(0, 0, 1); v.copy(u).applyAxisAngle(pin.normalize(), most); }
      A.copy(v).multiplyScalar(from + clamp(to - from, -26 * tick, 26 * tick));
    }
    (l.reach ??= V(0, 0)).copy(A);
    const most = (l.f + l.t) * .995, d = clamp(A.length(), .55, most); A.setLength(d); ankle.copy(hip).add(A);
    // the knee is thrown the way the drawing throws it, and the rest of the bend comes toward you
    const e = A.clone().divideScalar(d), gx = g.ankle[0] - hx, gy = g.ankle[1] - hy, gd = hypot(gx, gy) || 1, kx = g.knee[0] - hx, ky = g.knee[1] - hy, r = clamp((kx * gx + ky * gy) / gd / gd, -.2, 1.2);
    const cosA = clamp((l.f * l.f + d * d - l.t * l.t) / (2 * l.f * d), -1, 1), off = l.f * sqrt(1 - cosA * cosA), ox = (kx - gx * r) * G, oy = (ky - gy * r) * G, seen = hypot(ox, oy);
    const pole = V(ox, oy, sqrt(max(0, max(off, .3) ** 2 - seen * seen)) + .38 * max(off, .3)); pole.addScaledVector(e, -pole.dot(e)).normalize();
    // and round the outside of her: never through the silk, the thimble or the hood, nor over to the other side
    if (!l.cut) {
      const silk = V(0, 1.96).applyMatrix4(D.spool), side3 = e.clone().cross(pole), k = V(0, 0), thigh = V(0, 0);
      const room = a => {
        k.copy(hip).addScaledVector(e, l.f * cosA).addScaledVector(pole, off * cos(a)).addScaledVector(side3, off * sin(a)); thigh.copy(hip).lerp(k, .35);
        const tight = pair > 1 ? min(apart(silk, thigh, k), apart(silk, k, ankle), 1.36) - 1.36 : 0;
        const body = min(apart(heart, k, ankle), .98) - .98, head = pair === 0 ? min(apart(hood, thigh, k), apart(hood, k, ankle), .95) - .95 : 0;
        return tight + body + head - max(0, .9 - s * (k.x - heart.x)) * .8 - max(0, k.z - 1.5) * .5 - abs(a) * .03;
      };
      const was = l.pole && l.pole.clone().addScaledVector(e, -l.pole.dot(e)).normalize(), at = was ? Math.atan2(was.dot(side3), was.dot(pole)) : 0;
      let best = 0, most3 = -9;
      for (let j = 0; j <= 16; j++) { const a = (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .25, c = room(a) - (was ? abs(Math.atan2(sin(a - at), cos(a - at))) * .06 : 0); if (c > most3) { most3 = c; best = a; } }
      // a knee swings round, and is never seen to jump
      if (was) { const go = Math.atan2(sin(best - at), cos(best - at)); best = at + clamp(go * (1 - exp(-16 * tick)), -9 * tick, 9 * tick); }
      pole.multiplyScalar(cos(best)).addScaledVector(side3, sin(best));
      (l.pole ??= V(0, 0)).copy(pole);
    }
    const knee = hip.clone().addScaledVector(e, l.f * cosA).addScaledVector(pole, off);
    foot.copy(ankle).addScaledVector(T, l.s);
    l.at = hip; l.goal = [knee, ankle, foot]; l.grip = pair === 3 && g.rope && hw < .5;
  }

  /** And where it ends up. */
  function draw(l) {
    const { at: hip, goal: [knee, ankle, foot], side: s, i } = l, key = `leg${i}`;
    const n = ankle.clone().sub(hip).cross(knee.clone().sub(hip)).normalize();
    l.now = { hip, knee, ankle, foot };
    const set = (part, at, from, to, inv) => put(`${key}.${part}`, m1.copy(basis(to.clone().sub(from), n)).setPosition(from).multiply(inv).multiply(m2.makeTranslation(-at.x, -at.y, -at.z)));
    set('thigh', l.hip, hip, knee, l.b1); set('shin', l.knee, knee, ankle, l.b2); set('needle', l.ankle, ankle, foot, l.b3);
    l.bow.copy(l.bowed).transformDirection(bones[`${key}.needle`].matrix).multiplyScalar(l.bowed.length());
    if (l.cut) return;
    // the socket gives a little toward the thigh
    const q = new THREE.Quaternion().setFromRotationMatrix(bones[`${key}.thigh`].matrix), b = new THREE.Quaternion().setFromRotationMatrix(D.body).slerp(q, .3);
    put(`${key}.socket`, m1.compose(hip, b, V(1, 1, 1)).multiply(m2.makeTranslation(-l.hip.x, -l.hip.y, -l.hip.z)));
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
    get shot() { const { shot } = C, m = shot.on === 'head' ? D.head : shot.on === 'body' ? D.body : null, at = V(...shot.at); if (m) at.applyMatrix4(m).add(root.position); return { ...shot, at, cut: C.cut }; },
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
      const k = 1 - exp(-5 * dt); follow.x += (G * rig.posture.x * .8 - follow.x) * k; follow.y += (G * (rig.posture.y - HOME) - follow.y) * k; if (want.hang) follow.set(0, 0, 0);
      root.position.set(-follow.x, -follow.y, 0);
    },
  };
}

// ---------------------------------------------------------------- small makings

/** Which way a knee points, square to the line from hip to ankle. */
function bend(hip, knee, ankle) { const e = ankle.clone().sub(hip).normalize(), k = knee.clone().sub(hip); return k.addScaledVector(e, -k.dot(e)).normalize(); }
/** A turn that lays y along a bone and z along the pin through its joint. */
function basis(along, n) { const y = along.clone().normalize(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z); }

/** How near a point is to the stretch between two others. */
function apart(p, a, b) { const d = b.clone().sub(a), k = clamp(p.clone().sub(a).dot(d) / d.lengthSq()); return d.multiplyScalar(k).add(a).distanceTo(p); }

function stick(r, mat) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true).translate(0, .5, 0), mat); m.castShadow = true; m.frustumCulled = false; paint(m.geometry); return m; }
function between(m, a, b) { const d = b.clone().sub(a), l = d.length(); m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(V(0, 1), d.divideScalar(l)); }
function paint(g, shade = 1) { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(shade), 3)); return g; }

/** Two plies laid round each other, long enough to run out of sight. */
function ropeOf(mat) {
  const SEG = 900, SIDES = 10, TALL = LAY * 4, pos = [], nor = [], uv = [], col = [], idx = [], rows = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i <= SEG; i++) {
    const h = i / SEG * TALL, a = h / LAY * TURNS * 2 * PI + k * PI, c = V(cos(a) * .046, 0, sin(a) * .046), turn = TURNS * 2 * PI / LAY * .046, T = V(-sin(a) * turn, 1, cos(a) * turn).normalize(), N = V(cos(a), 0, sin(a)), B = T.clone().cross(N);
    const u = h / LAY * 2 * PI, dirt = .80 + .10 * sin(u * 3 + k) + .07 * sin(u * 11 + 2 * k);
    for (let j = 0; j <= SIDES; j++) {
      const b = j / SIDES * 2 * PI, n = N.clone().multiplyScalar(cos(b)).addScaledVector(B, sin(b)), p = c.clone().addScaledVector(n, .056);
      pos.push(p.x, p.y + h, p.z); rows.push(p.x, h, p.y); nor.push(n.x, n.y, n.z); uv.push(h / LAY * TILES, (k * 6 + j / SIDES * 2) / 57); col.push(dirt, dirt * .95, dirt * .86);
      if (i < SEG && j < SIDES) { const q = k * (SEG + 1) * (SIDES + 1) + i * (SIDES + 1) + j, m = q + SIDES + 1; idx.push(q, q + 1, m, q + 1, m + 1, m); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData = { rows, across: SIDES + 1 }; return m;
}
/** It runs down on to her spool as she climbs: `gone` is how much has. `aside(h)` is how far it is pulled at that height. */
function drawRope(m, aside, tip, gone) {
  const { rows, across } = m.userData, p = m.geometry.attributes.position, shift = ((gone % LAY) + LAY) % LAY;
  for (let i = 0; i < p.count; i += across) {
    const h = max(0, rows[i * 3 + 1] - shift), x = tip.x + aside(h);
    for (let j = i; j < i + across; j++) p.setXYZ(j, x + rows[j * 3], tip.y + h + rows[j * 3 + 2], tip.z + (m.geometry.attributes.normal.getZ(j) * .056 + sin(rows[i * 3 + 1] / LAY * TURNS * 2 * PI + (j >= p.count / 2 ? PI : 0)) * .046));
  }
  p.needsUpdate = true;
}

/** A handkerchief, held by two corners. */
function sheetOf(mat) {
  const g = new THREE.PlaneGeometry(1, 1, 24, 16), m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
function hang(m, a, b, there, t) {
  const p = m.geometry.attributes.position, far = a.distanceTo(b), slack = max(0, 1 - far / 2.3), drop = (1.5 - slack * .5) * there;
  for (let j = 0; j <= 16; j++) for (let i = 0; i <= 24; i++) {
    const u = i / 24, v = j / 16, sag = sin(u * PI) * slack * .7;
    p.setXYZ(j * 25 + i, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - sag * (1 - v * .3) - v * drop, a.z + (b.z - a.z) * u + sin(u * PI * (3 + slack * 4) + t * 3) * (.05 + slack * .16) * (.3 + v) + sin(v * 5 + t * 6) * .05 * v);
  }
  p.needsUpdate = true; m.geometry.computeVertexNormals();
}
