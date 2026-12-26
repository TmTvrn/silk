/** Everything that touches the line, and where on it: her end is 0 and yours is 1. */
import type { EventHandlers } from "../../sim/events.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Thread } from "./thread.ts";

export const PLUCKS: EventHandlers<[thread: Thread, sim: Sim]> = {
  /** Her weight, every time she heaves. */
  haul({ set }, thread, { larva: l }) {
    thread.pluck(0.04, (set ? 1 : -1) * (0.035 + 0.045 * l.tension));
  },
  cling({ side }, thread) {
    thread.pluck(0.96, side * 0.16);
  },
  latch({ side }, thread) {
    thread.pluck(0.96, side * 0.14);
  },
  taut(_e, thread) {
    thread.step(1);
    thread.pluck(0.9, 0.13);
  },
  full(_e, thread) {
    thread.step(2);
    thread.pluck(0.5, 0.15);
  },
  over(_e, thread) {
    thread.step(3);
    thread.pluck(0.7, 0.18);
  },
  slip(_e, thread) {
    thread.snap();
  },
  leap({ side }, thread) {
    thread.pluck(0.95, side * 0.2);
  },
  fling({ side, power }, thread) {
    thread.pluck(0.95, side * (0.16 + 0.26 * power));
  },
  soar({ side, power }, thread) {
    thread.pluck(0.95, side * (0.14 + 0.2 * power));
  },
  zip({ side }, thread) {
    thread.pluck(0.95, side * 0.2);
  },
  cut({ x, y, byLine }, thread) {
    if (byLine) thread.pluckAt(x, y, 0.3);
  },
  hurt(_e, thread) {
    thread.pluck(0.96, 0.3);
  },
  hit(_e, thread) {
    thread.pluck(0.3, 0.16);
  },
  spit(_e, thread) {
    thread.pluck(0.05, 0.16);
  },
  land(_e, thread) {
    thread.pluck(0.05, 0.3);
  },
  yank({ held }, thread) {
    thread.pluck(0.92, held ? 0.3 : 0.12);
  },
  wriggle({ left }, thread) {
    thread.pluck(0.95, left % 2 ? 0.14 : -0.14);
  },
  twang(_e, thread) {
    thread.pluck(0.5, 0.4);
  },
  saw(_e, thread) {
    thread.pluck(0.6, 0.34);
  },
  notch(_e, thread) {
    thread.pluck(0.1, 0.3);
  },
  loom({ y, long }, thread, { larva: l }) {
    thread.pluckAt(l.x, y, long ? 0.2 : 0.1);
  },
  heard(_e, thread) {
    thread.pluck(0.9, 0.35);
  },
  hanging(_e, thread) {
    thread.pluck(0.1, 0.24);
  }
};
