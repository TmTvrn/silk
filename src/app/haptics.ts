/** What is felt through a pad: [strong, weak, milliseconds]. */
import type { EventOf, EventType, SimEvent } from "../sim/events.ts";

type Rumble = readonly [number, number, number];

const HITS: readonly Rumble[] = [[0, 0.25, 50], [0.3, 0.45, 80], [0.6, 0.65, 140], [0.95, 0.9, 240]];

const RUMBLES: { readonly [T in EventType]?: (e: EventOf<T>) => Rumble | null } = {
  // In steps, as her stitches go: a tap, a knock, a thud, the lot.
  hit: ({ damage }) => HITS[Math.min(3, damage)] ?? null,
  hurt: () => [0.9, 0.7, 240],
  leg: () => [1, 1, 460],
  land: () => [0.8, 0.2, 180],
  taut: () => [0, 0.2, 35],
  full: () => [0, 0.4, 45],
  over: () => [0.45, 0.7, 110],
  chew: () => [0.3, 0.6, 60],
  guard: () => [0, 0.3, 40],
  caught: () => [0.5, 0.6, 120],
  soar: ({ power }) => (power < 0.55 ? null : [0.5 * power, 0.5, 60 + 90 * power]),
  claws: () => [0, 0.6, 140],
  slack: () => [0.4, 0.1, 160],
  whip: ({ taken }) => (taken ? [0.6, 0.8, 160] : [0.8, 0.6, 200]),
  beat: ({ n }) => (n === 2 ? [0.2, 0.7, 90] : [0.35, 0, 60]),
  embrace: () => [0.7, 0.5, 130],
  swallow: () => [0.2, 0.3, 90],
  boom: () => [1, 1, 420],
  hanging: () => [0.7, 0.3, 300]
};

export const rumbleFor = (event: SimEvent): Rumble | null =>
  (RUMBLES[event.type] as ((e: SimEvent) => Rumble | null) | undefined)?.(event) ?? null;
