import assert from "node:assert/strict";
import { test } from "node:test";
import { Camera } from "../src/render/camera.ts";
import { Sim } from "../src/sim/sim.ts";
import { ARENA, DT, LARVA, LINE } from "../src/sim/tuning.ts";
import type { Dir } from "../src/sim/types.ts";

test("either wall starts a crawl immediately, even when caught on the way up", () => {
  for (const side of [-1, 1] as const) {
    const sim = new Sim(1, { duel: true });
    const l = sim.larva;
    l.x = side * (ARENA.HALF_WIDTH - LARVA.RADIUS);
    l.vy = 12;
    sim.step(side);
    assert.equal(l.state, "cling");
    assert.ok(l.vy < -sim.scrollV);
    const start = l.y + sim.scroll;
    for (let i = 0; i < 60; i++) sim.step(side);
    assert.ok(Math.abs(start - (l.y + sim.scroll) - LARVA.CRAWL * 0.5) < 1e-6);
    assert.ok(l.tension > 0);
  }
});

test("a low grip stretches real silk and a leap never snaps to the old floor", () => {
  const sim = new Sim(1, { duel: true });
  const l = sim.larva;
  for (let i = 0; i < 180; i++) sim.step(1);
  assert.ok(l.y < ARENA.FLOOR);
  const { y, tension } = l;
  for (let i = 0; i < 48; i++) sim.step(1);
  assert.ok(l.y < y && l.tension > tension);
  assert.equal(l.sunk, 0);
  sim.step(-1);
  const takeoff = l.y;
  sim.step(-1);
  assert.ok(l.y > takeoff && l.y < takeoff + 1);
});

test("a deep pull keeps both ends in view and the camera comes home after the hit", () => {
  for (const [width, height] of [[960, 600], [390, 844]] as const) {
    const sim = new Sim(1, { duel: true });
    const camera = new Camera();
    camera.resize(width, height);
    const advance = (dir: Dir, frames: number): void => {
      for (let i = 0; i < frames; i++) {
        sim.step(dir);
        sim.step(dir);
        camera.update(sim, 0, DT * 2);
        camera.frame(sim.time);
        assert.ok(camera.project(sim.larva.x, sim.larva.y).y < 0.94);
        assert.ok(camera.project(sim.weaver.x, sim.weaver.y).y > 0);
      }
    };
    advance(1, 155);
    assert.ok(sim.larva.tension >= LINE.FULL);
    assert.ok(camera.y < -1);
    advance(0, 60);
    assert.ok(sim.stats.hits > 0);
    assert.ok(Math.abs(camera.y) < 2);
  }
});

test("Up gives up a charged grip and draws in silk without a fling", () => {
  const sim = new Sim(1, { duel: true });
  const l = sim.larva;
  for (let i = 0; i < 310; i++) sim.step(1);
  const low = l.y;
  assert.ok(l.overfill > 0);
  for (let i = 0; i < 90; i++) sim.step(1, true);
  assert.equal(l.state, "air");
  assert.ok(l.y > low + 4);
  assert.equal(l.tension + l.overfill, 0);
  assert.equal(sim.stats.flings + sim.stats.slips, 0);
  assert.equal(sim.reeling, true);
  sim.step(0);
  assert.equal(sim.reeling, false);
});

test("overstretch costs one strand at the catch, then returns control on the same floor", () => {
  for (const phase of ["climb", "duel"] as const) {
    const sim = new Sim(1);
    sim.begin(phase);
    const l = sim.larva;
    const hp = l.hp;
    for (let i = 0; i < 600 && !sim.rescue; i++) sim.step(1);
    assert.ok(sim.rescue);
    const low = l.y;
    const scroll = sim.scroll;
    assert.equal(l.hp, hp);
    for (let i = 0; i < 50; i++) sim.step(0, true);
    assert.ok(l.y < low && l.hp === hp);
    for (let i = 0; i < 210 && sim.rescue; i++) sim.step(-1, true);
    assert.equal(sim.rescue, null);
    assert.equal(sim.stats.hurtBy.snap, 1);
    assert.equal(l.hp, hp - 1);
    assert.equal(sim.phase, phase);
    assert.equal(sim.scroll, scroll);
    assert.equal(l.state, "air");
    assert.equal(l.tension + l.overfill, 0);
    assert.ok(l.y > ARENA.FLOOR);
  }
});

test("clear skin buys more time and a stronger release", () => {
  const sim = new Sim(1, { duel: true });
  sim.larva.instar = 3;
  for (let i = 0; i < 436; i++) sim.step(1);
  assert.equal(sim.rescue, null);
  assert.ok(sim.larva.overfill > LINE.EXTRA_POWER);
  for (let i = 0; i < 6; i++) sim.step(0);
  assert.equal(sim.larva.state, "fling");
  assert.ok(sim.larva.power > 1 + LINE.EXTRA_POWER);
});

test("the last strand ends the run instead of retying a dead grub", () => {
  const sim = new Sim(1, { duel: true, difficulty: "bare" });
  for (let i = 0; i < 1100 && sim.act !== "lost"; i++) sim.step(1);
  assert.equal(sim.stats.hurtBy.snap, 1);
  assert.equal(sim.larva.hp, 0);
  assert.equal(sim.rescue, null);
  assert.equal(sim.act, "lost");
});
