/** The way down, once her line is through: every floor you climbed, one after another, with its doors standing open. */
import { clamp } from "../../shared/math.ts";
import { FALL } from "../../sim/tuning.ts";
import { placeOf } from "./shaft/dial.ts";

/** What goes by, and how far down each has its sill. The last is as far as there is. */
const FIRST = 45;
const PASSES = [4, 3, 2, 1, 0, 5] as const;
const APART = (FALL.DISTANCE - FIRST) / (PASSES.length - 1);
export const WAY_DOWN = PASSES.map((floor, i) => ({ floor, at: FIRST + i * APART }));

/** You are this much over a sill when it goes by the foot of the picture: from there on, you are on the next floor down. */
const OVER = 12;
/** Which floor you are going past. */
export const passing = (fallen: number): number => WAY_DOWN.find((w) => w.at + OVER > fallen)?.floor ?? 5;
/** Where that is on a dial, and it does not wait for the floors. */
export const placeAt = (fallen: number): number => clamp(placeOf(4) - (fallen - FIRST) / APART, 0, placeOf(4) + 0.4);

/** The floors that will be wanted, in the order they will be. */
export const ahead = (fallen: number): readonly number[] => WAY_DOWN.filter((w) => w.at + 60 > fallen).map((w) => w.floor);
