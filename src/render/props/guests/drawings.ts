/** Who is drawn by what, until their puppets are here, or without them. */
import type { GuestKind, GuestOf } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { drawSilverfish } from "./draw/silverfish.ts";
import { drawShears } from "./draw/shears.ts";
import { drawBellhop } from "./draw/bellhop.ts";
import { drawLodger } from "./draw/lodger.ts";
import { drawMaitre } from "./draw/maitre.ts";
import { drawSnail } from "./draw/snail.ts";
import { drawLongGuest } from "./draw/longGuest.ts";
import { drawGrabber } from "./draw/grabber.ts";
import { drawSleeper } from "./draw/sleeper.ts";
import { drawRiser } from "./draw/riser.ts";
import { drawGate } from "./draw/gate.ts";
import { drawSheet } from "./draw/sheet.ts";
import { drawCloth } from "./draw/cloth.ts";
import { drawKettle } from "./draw/kettle.ts";
import { drawChandelier } from "./draw/chandelier.ts";
import { drawCradles } from "./draw/cradles.ts";
import { drawLetter } from "./draw/letter.ts";
import { drawDraught } from "./draw/draught.ts";
import { drawSky } from "./draw/sky.ts";
import type { GuestMind } from "./mind.ts";
import type { Senses } from "../senses.ts";

/** Draws one, where the game has it. `m.left` is above 0 when it is on its way out. */
export type Drawing<K extends GuestKind> = (s: ShapeBatch, g: GuestOf<K>, m: GuestMind, now: Senses) => void;

export const DRAWINGS: { readonly [K in GuestKind]: Drawing<K> } = {
  silverfish: drawSilverfish,
  shears: drawShears,
  bellhop: drawBellhop,
  lodger: drawLodger,
  maitre: drawMaitre,
  snail: drawSnail,
  longGuest: drawLongGuest,
  grabber: drawGrabber,
  sleeper: drawSleeper,
  riser: drawRiser,
  gate: drawGate,
  sheet: drawSheet,
  cloth: drawCloth,
  kettle: drawKettle,
  chandelier: drawChandelier,
  cradles: drawCradles,
  letter: drawLetter,
  draught: drawDraught,
  sky: drawSky
};
