/**
 * What is in the air round the guests, and what shines on them, puppet or not:
 * a tell has to be seen from the other end of the shaft. Only those who have
 * something to show are here.
 */
import type { GuestKind, GuestOf } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { shineGrabber } from "./draw/grabber.ts";
import { shineLodger } from "./draw/lodger.ts";
import { shineLongGuest } from "./draw/longGuest.ts";
import { shineMaitre } from "./draw/maitre.ts";
import { shineShears } from "./draw/shears.ts";
import { shineSilverfish } from "./draw/silverfish.ts";
import { shineGate } from "./draw/gate.ts";
import { shineBellhop } from "./draw/bellhop.ts";
import { shineSheet } from "./draw/sheet.ts";
import { shineSnail } from "./draw/snail.ts";
import { shineKettle } from "./draw/kettle.ts";
import { shineCloth } from "./draw/cloth.ts";
import { shineChandelier } from "./draw/chandelier.ts";
import { shineSleeper } from "./draw/sleeper.ts";
import { shineRiser } from "./draw/riser.ts";
import { shineLetter } from "./draw/letter.ts";
import { shineDraught } from "./draw/draught.ts";
import type { Senses } from "../senses.ts";
import type { Drawing } from "./drawings.ts";
import type { GuestMind } from "./mind.ts";

const SHINES: { readonly [K in GuestKind]?: Drawing<K> } = {
  silverfish: shineSilverfish,
  shears: shineShears,
  lodger: shineLodger,
  maitre: shineMaitre,
  longGuest: shineLongGuest,
  grabber: shineGrabber,
  gate: shineGate,
  bellhop: shineBellhop,
  sheet: shineSheet,
  snail: shineSnail,
  kettle: shineKettle,
  cloth: shineCloth,
  chandelier: shineChandelier,
  sleeper: shineSleeper,
  riser: shineRiser,
  letter: shineLetter,
  draught: shineDraught
};

export function drawGuestShine<K extends GuestKind>(s: ShapeBatch, g: GuestOf<K>, m: GuestMind, now: Senses): void {
  (SHINES[g.kind as K] as Drawing<K> | undefined)?.(s, g, m, now);
}
