import { FLOORS } from "../sim/floors.ts";

/** Numbers and names, as they are written. */
export const clock = (s: number): string => {
  // Rounded once, so that 59.96 does not read as 0:60.0.
  const t = Math.round(s * 10);
  return `${Math.floor(t / 600)}:${((t % 600) / 10).toFixed(1).padStart(4, "0")}`;
};
export const floorName = (floor: number): string => (FLOORS[floor] as { name: string }).name;
