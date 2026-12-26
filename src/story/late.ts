/**
 * What she says after hours, to somebody who has been to the top and come back.
 *
 * She remembers all of it. She would sooner die than say she is pleased. Her
 * legs have grown back, thinner, and she counts them out loud again as they go.
 * Nothing here is a threat. She has thought about what she would do differently,
 * and she has done it, and it is the same.
 */
import type { FloorStory } from "./story.ts";

export const LATE_STORY: readonly Omit<FloorStory, "door">[] = [
  {
    arrive: ["We're closed.", "I left the light on, though."],
    ledge: ["I've moved everybody round.", "You'd got used to it."],
    duel: "They grow back. It takes all night, and I don't sleep.",
    half: "You've been practising.",
    lift: "The lift can't sleep either.",
    leg: "That one was new."
  },
  {
    arrive: ["I ironed everything after you left.", "I don't know who for."],
    ledge: ["I ought never to have put those two on the same floor."],
    duel: "You'll catch your death.",
    half: "I do have others, you know. Not many.",
    lift: "Mind your feet, little one.",
    leg: "Six again. I remember six."
  },
  {
    arrive: ["I kept you some supper.", "It's the same supper."],
    ledge: ["He's in the kettle. No. He's near the kettle."],
    duel: "Did they feed you, out there?",
    half: "Smaller bites.",
    lift: "That'll be the washing up.",
    leg: "You might have asked."
  },
  {
    arrive: ["I've been learning, while you were out.", "Watch. No. Watch from over there."],
    ledge: ["He doesn't dance either. We sit together."],
    duel: "And a one. And a two.",
    half: "I had that step this morning.",
    lift: "Somebody's early.",
    leg: "And a three. Oh, well."
  },
  {
    arrive: ["I've watered it.", "I know. I like to."],
    ledge: ["You left a window open.", "I left it open."],
    duel: "Did you see any others? Out there?",
    half: "Never mind. Don't tell me.",
    leg: "I'd only just got the feeling back."
  },
  {
    arrive: ["Careful down there. You know what's down there."],
    ledge: ["They ask after you."],
    duel: "Here we are again.",
    half: "I've got it. I had it last time.",
    leg: "Thank you. You were quicker."
  },
  {
    arrive: ["You know which ones creak."],
    ledge: ["I did yours again this morning.", "I do them all. I do yours last."]
  },
  {
    arrive: ["I started another.", "It's a different moth."],
    ledge: ["Would you tell me if it wasn't good?"],
    duel: "Shall we both pretend I'll finish it?",
    half: "Is this the part you liked?",
    lift: "Did you call that?",
    leg: "Do you come back for me? Or for the stairs?"
  },
  {
    arrive: ["Seven, this time.", "I counted twice."],
    ledge: ["Look. Birds."],
    duel: "Same place, then.",
    half: "Warm today.",
    lift: "Only the lift.",
    leg: "There."
  }
];

/** Each of these has been said to you before, so she says something else. */
export const LATE_WAKE = ["Oh.", "It's you.", "I'd just swept."] as const;
/** Hanging from you, at the end. The gold word on screen is still "let go". */
export const LATE_HANGING = ["You know how this goes.", "Hold on anyway."] as const;
export const LATE_ENDINGS = {
  let: { big: "Seven days.", line: "You spent one of them here." },
  all: { big: "Nobody stayed.", line: "She counted the empty beds, and made them." },
  kept: { big: "You came back.", line: "She had left the light on." }
} as const;
