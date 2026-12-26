import { vary } from "../../../shared/math.ts";

/**
 * Her children, and how each of them has turned out:
 *   nosy     leans down to look at you, and feels for you with its front feet
 *   shy      puts its feet over its eyes, and peeps
 *   topsy    has got itself the wrong way up and sees nothing wrong with that
 *   climber  sets off home, thinks better of it, and slides back
 *   mimic    does what she does, as large as it can manage
 *   sleeper  is up long past its bedtime
 *   dancer   keeps time
 *   spinner  works, hand over hand, like its mother
 */
export type Temper = "nosy" | "shy" | "topsy" | "climber" | "mimic" | "sleeper" | "dancer" | "spinner";

/** Who you meet on each floor, from the Lobby up. */
const WHERE: readonly (readonly Temper[])[] = [
  ["nosy", "shy"],
  ["shy", "nosy", "climber", "topsy", "sleeper"],
  ["nosy", "mimic", "climber", "nosy", "topsy"],
  ["dancer", "dancer", "topsy", "dancer", "shy"],
  ["climber", "nosy", "shy", "sleeper"],
  ["shy", "nosy"],
  ["sleeper", "shy", "nosy", "topsy", "sleeper", "climber", "mimic"],
  ["spinner", "mimic", "spinner", "shy", "climber"],
  ["mimic", "shy", "nosy", "topsy", "mimic"]
];

export function temperOf(id: number, floor: number): Temper {
  const here = WHERE[floor] ?? (WHERE[0] as readonly Temper[]);
  return here[Math.floor(vary(id, 3) * here.length)] as Temper;
}
