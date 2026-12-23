/** What is felt through a pad: [strong, weak, milliseconds]. */
import type { EventOf, EventType, SimEvent } from "../sim/events.ts";

type Rumble = readonly [number, number, number];

const RUMBLES: { readonly [T in EventType]?: (e: EventOf<T>) => Rumble | null } = {
  hit: ({ damage }) => (damage > 0 ? [0.35 + damage * 0.12, 0.5, 90 + damage * 25] : null),
  hurt: () => [0.9, 0.7, 240],
  leg: () => [1, 1, 460],
  land: () => [0.8, 0.2, 180],
  full: () => [0, 0.35, 45],
  chew: () => [0.3, 0.6, 60],
  claws: () => [0, 0.6, 140],
  hanging: () => [0.7, 0.3, 300]
};

export const rumbleFor = (event: SimEvent): Rumble | null =>
  (RUMBLES[event.type] as ((e: SimEvent) => Rumble | null) | undefined)?.(event) ?? null;
