/**
 * What she says after hours, to somebody who has been to the top and come back.
 *
 * She remembers all of it. She would sooner die than say she is pleased. Her
 * legs have grown back, thinner, and she counts them out loud again as they go.
 * Nothing here is a threat. She has thought about what she would do differently,
 * and she has done it, and it is the same.
 */
import type { FloorStory, Moment, Noticed, TRICKS } from "./story.ts";

export interface LateStory extends Omit<FloorStory, "door"> {
  /** There is a climb more on most floors, and so a landing more. */
  second?: readonly string[];
}

export const LATE_STORY: readonly LateStory[] = [
  {
    arrive: ["We're closed.", "I left the light on, though."],
    ledge: ["I've moved everybody round.", "You'd got used to it."],
    second: ["There's an extra landing, now.", "I thought you might want one."],
    duel: "They grow back. It takes all night, and I don't sleep.",
    half: "You've been practising.",
    lift: "The lift can't sleep either.",
    leg: "That one was new."
  },
  {
    arrive: ["I ironed everything after you left.", "I don't know who for."],
    ledge: ["I ought never to have put those two on the same floor."],
    second: ["You can sit on the clean ones.", "Nobody's going to say anything."],
    duel: "You'll catch your death.",
    half: "I do have others, you know. Not many.",
    lift: "Mind your feet, little one.",
    leg: "Six again. I remember six."
  },
  {
    arrive: ["I kept you some supper.", "It's the same supper."],
    ledge: ["He's in the kettle. No. He's near the kettle."],
    second: ["I laid two places.", "It's easier to dust two."],
    duel: "Did they feed you, out there?",
    half: "Smaller bites.",
    lift: "That'll be the washing up.",
    leg: "You might have asked."
  },
  {
    arrive: ["I've been learning, while you were out.", "Watch. No. Watch from over there."],
    ledge: ["He doesn't dance either. We sit together."],
    second: ["I can do a spin. You missed it."],
    duel: "And a one. And a two.",
    half: "I had that step this morning.",
    lift: "Somebody's early.",
    leg: "And a three. Oh, well."
  },
  {
    arrive: ["I've watered it.", "I know. I like to."],
    ledge: ["You left a window open.", "I left it open."],
    second: ["I told the tree you were coming.", "It didn't say anything. It never does."],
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
    ledge: ["I did yours again this morning.", "I do them all. I do yours last."],
    second: ["Is it the humming that keeps them up?"]
  },
  {
    arrive: ["I started another.", "It's a different moth."],
    ledge: ["Would you tell me if it wasn't good?"],
    second: ["What colour is it, out there? Really?"],
    duel: "Shall we both pretend I'll finish it?",
    half: "Is this the part you liked?",
    lift: "Did you call that?",
    leg: "Do you come back for me? Or for the stairs?"
  },
  {
    arrive: ["Seven, this time.", "I counted twice."],
    ledge: ["Look. Birds."],
    second: ["Mind the step."],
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

/** To herself, on the way up. She has said most of it before, and so had you. */
export const LATE_ALONE: readonly (readonly string[])[] = [
  ["I kept your line. It was only in the drawer.", "I can hear you being careful."],
  ["You still pull to the left.", "Still no hands. I've never understood it."],
  ["I can manage a tray again. You can't see. I'm managing it.", "It isn't burning, this time. I checked."],
  ["Look. No hands.", "I'm bowing. You'll have to take my word for it."],
  ["It was very slack, the line. While you were out.", "It's still quicker by the stairs."],
  ["Is it the pipes again?", "Are they heavier? Or am I?"],
  ["Did you sleep, out there?", "Would you like the lamp left on?"],
  ["Do they still hurt?", "Is this one more like you?"],
  ["Still there. Good.", "I felt that."]
];

export const LATE_TAKEN = [
  "You did that last time.",
  "I hadn't done that one up very tightly.",
  "Supper's off, then.",
  "And off they go. Nobody stays for the last dance.",
  "That one asked for you.",
  "",
  "Couldn't that one stay?",
  "Did they ask you to?",
  "I'll wave."
] as const;

export const LATE_TRICKS: Readonly<Record<keyof typeof TRICKS, readonly [string, string]>> = {
  slack: ["All the line you like. You know what I'm like.", "Rolled up already. Well, it's cold out."],
  waltz: ["Shall we?", "You've been counting at home."],
  embrace: ["Come here. I'm better at it now.", "No. Only me, again."],
  caught: ["Off you go. I've been wanting to do that.", "I looked away. I always look away."],
  swallow: ["Not him again.", "He rang. He always rings."]
};

export const LATE_MOMENTS: Readonly<Record<Moment, readonly string[]>> = {
  above: ["Little one.", "Mind that line. I've only just mended it."],
  twang: ["Still tickles."],
  saw: ["That's new line."],
  thread: ["Go on, then."],
  mended: ["Good as new. Newer."],
  falling: ["I've got you.", "Mind the chandelier.", "Nearly there."],
  notch: ["Gently. It's the same back."],
  lastNotch: ["Little one. I really can't, this time."],
  tips: ["That foot again. You know the one."],
  righted: ["You remembered."],
  stops: ["Who's up? Is it you?"],
  heard: ["I knew it was you. Back to bed."],
  through: ["Thirty-two.", "I know where the other one is."],
  dropsOne: ["Not that one."],
  caughtOne: ["You always catch them."],
  lostOne: ["I'll find them. Don't look down."],
  burns: ["You know where."],
  dared: ["Still silly."]
};

/** Some of what she notices is different, now that she knows how you go about it. */
export const LATE_NOTICED: Partial<Readonly<Record<Noticed, string>>> = {
  thread: "You kept the thread, then.",
  brood: "That one had just learned to wave.",
  lamp: "I'd put a spare one out, too.",
  strained: "I'd forgotten my teeth could do that.",
  knack: "You haven't lost it. I'd hoped you might have.",
  carried: "Still not a lift.",
  strand: "One strand. You know what I'm going to say.",
  persisted: "There. I looked, that time.",
  missed: "You missed one. You know where.",
  clean: "Not a mark on you. I've still got the plaster.",
  quick: "That was quick. Is somebody waiting?",
  slow: "There you are. I've knitted the other sleeve."
};

export const LATE_BACK = "There you are. I hadn't put the light out.";

/** On a landing, when you do not take hold of anything. */
export const LATE_DAWDLING = [
  "Take your time. You did last time.",
  "I learned a song while you were out. It isn't about you.",
  "All right. It's a little about you.",
  "You could stay. Not for ever. For a bit.",
  "I never mind it when you stop here."
] as const;

/** Over you. */
export const LATE_LOST = [
  "You used to be better at that.",
  "It was nice out, was it?",
  "You didn't have to come back to do that.",
  "I'd left the light on so that you wouldn't.",
  "There you are. That's where I left you.",
  "I've missed that. No, I haven't."
] as const;
