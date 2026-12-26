/** Which puppet plays which guest, in the order you meet them. */
import type { Booking } from "./guestPuppets.ts";
import { DraughtPuppet } from "./draughtPuppet.ts";
import { LetterPuppet } from "./letterPuppet.ts";
import { ChandelierPuppet } from "./chandelierPuppet.ts";
import { ClothPuppet } from "./clothPuppet.ts";
import { SheetPuppet } from "./sheetPuppet.ts";
import { GatePuppet } from "./gatePuppet.ts";
import { played } from "./guestPuppets.ts";
import { GrabberPuppet } from "./grabberPuppet.ts";
import { LodgerPuppet } from "./lodgerPuppet.ts";
import { LongGuestPuppet } from "./longGuestPuppet.ts";
import { MaitrePuppet } from "./maitrePuppet.ts";
import { ShearsPuppet } from "./shearsPuppet.ts";
import { SilverfishPuppet } from "./silverfishPuppet.ts";
import { brighten } from "../../puppet/joints.ts";
import { BellhopPuppet } from "./bellhopPuppet.ts";
import { SnailPuppet } from "./snailPuppet.ts";
import { KettlePuppet } from "./kettlePuppet.ts";
import { SleeperPuppet } from "./sleeperPuppet.ts";
import { RiserPuppet } from "./riserPuppet.ts";
import { CradlesPuppet } from "./cradlesPuppet.ts";

export const PARTS: readonly Booking[] = [
  played({ kind: "silverfish", role: "silverfish", detail: 0.1, dress: (m) => { brighten(m, 2.7, undefined, [0.012, 0.014, 0.02]); }, make: (root) => new SilverfishPuppet(root) }),
  played({ kind: "shears", role: "shears", detail: 0.1, dress: (m) => { brighten(m, 1.6, undefined, [0.012, 0.012, 0.016]); }, make: (root) => new ShearsPuppet(root) }),
  played({ kind: "lodger", role: "lodger", detail: 0.08, dress: (m) => { brighten(m, 1.6, undefined, [0.012, 0.012, 0.016]); }, make: (root) => new LodgerPuppet(root) }),
  played({ kind: "maitre", role: "maitre", detail: 0.08, dress: (m) => { brighten(m, 1.6, undefined, [0.014, 0.016, 0.024]); }, make: (root) => new MaitrePuppet(root) }),
  played({ kind: "longGuest", role: "longguest", detail: 0.065, dress: (m) => { brighten(m, 1.5, undefined, [0.012, 0.012, 0.016]); }, make: (root, script) => new LongGuestPuppet(root, script.LENGTHS, script.APART) }),
  played({ kind: "grabber", role: "grabber", detail: 0.04, dress: (m) => { brighten(m, 1.6); brighten(m, 2.6, "legs", [0.04, 0.052, 0.078]); }, make: (root, script) => new GrabberPuppet(root, script.setState) }),
  played({ kind: "gate", role: "gate", detail: 0.1, dress: (m) => { brighten(m, 2.2, undefined, [0.012, 0.013, 0.018]); }, make: (root) => new GatePuppet(root) }),
  played({ kind: "bellhop", role: "bellhop", detail: 0.27, dress: (m) => { brighten(m, 1.15, undefined, [0.02, 0.014, 0.01]); }, make: (root) => new BellhopPuppet(root) }),
  played({ kind: "sheet", role: "sheet", detail: 0.12, loose: (o) => o.name === "scrap.linen", dress: (m) => { brighten(m, 1.1, undefined, [0.012, 0.016, 0.028]); }, make: (root) => new SheetPuppet(root) }),
  played({ kind: "snail", role: "snail", detail: 0.17, dress: (m) => { brighten(m, 1.0, undefined, [0.016, 0.014, 0.012]); }, make: (root) => new SnailPuppet(root) }),
  played({ kind: "kettle", role: "kettle", detail: 0.24, dress: (m) => { brighten(m, 1.0, undefined, [0.012, 0.009, 0.007]); }, make: (root) => new KettlePuppet(root) }),
  played({ kind: "cloth", role: "cloth", detail: 0.12, loose: (o) => o.name === "scrap.stuff", dress: (m) => { brighten(m, 1.6, undefined, [0.012, 0.011, 0.012]); }, make: (root) => new ClothPuppet(root) }),
  played({ kind: "chandelier", role: "chandelier", detail: 0.1, dress: (m) => { brighten(m, 2, undefined, [0.014, 0.011, 0.01]); }, make: (root) => new ChandelierPuppet(root) }),
  played({ kind: "sleeper", role: "sleeper", detail: 0.24, dress: (m) => { brighten(m, 1.0, undefined, [0.016, 0.015, 0.02]); }, make: (root) => new SleeperPuppet(root) }),
  played({ kind: "riser", role: "riser", detail: 0.12, dress: (m) => { brighten(m, 1.0, undefined, [0.02, 0.014, 0.008]); for (const wing of ["foreFront", "hindFront"]) brighten(m, 1.15, wing, [0.17, 0.065, 0.022]); }, make: (root) => new RiserPuppet(root) }),
  played({ kind: "cradles", role: "cradles", detail: 0.12, dress: (m) => { brighten(m, 1.0, undefined, [0.014, 0.012, 0.012]); }, make: (root) => new CradlesPuppet(root) }),
  played({ kind: "letter", role: "letter", detail: 0.12, dress: (m) => { brighten(m, 1.9, undefined, [0.014, 0.014, 0.02]); }, make: (root) => new LetterPuppet(root) }),
  played({ kind: "draught", role: "draught", detail: 0.18, dress: (m) => { brighten(m, 1.7, undefined, [0.014, 0.012, 0.014]); }, make: (root) => new DraughtPuppet(root) })
];
