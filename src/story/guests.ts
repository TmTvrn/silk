/**
 * What she says about the other guests, over her shoulder, the first time you
 * come to each. She is proud of them, and a little ashamed. None of it is help,
 * though all of it is true: what your hands should do is the thread's to say.
 */
export const INTRODUCTIONS = {
  gate: "Mind the gates. They only open for people who pull.",
  silverfish: "That one eats the bindings out of things. Don't let it start on you.",
  sheet: "Not the good sheets.",
  shears: "She does my alterations. She can't leave a tight thread alone.",
  bellhop: "Oh, he does love to be rung for.",
  kettle: "One moment, little one. Tea.",
  maitre: "He hasn't seated anybody in years. Don't fidget.",
  lodger: "They asked for a room with nobody in it. I keep telling them which.",
  chandelier: "One, two. One, two. There's a third, but I never trusted it.",
  longGuest: "Do let them by. It's a hundred slippers, and they lost one.",
  snail: "He's been on the way to his room since the spring.",
  draught: "Shut that, would you?",
  sleeper: "I've only just got that one down.",
  cradles: "Softly past those. Softly.",
  cloth: "It isn't finished. Nothing goes through it until it's finished.",
  riser: "I let one go, once. You see how it is. They don't look back.",
  letter: "We keep the sign lit, so that people can find us. Nobody's looking.",
  sky: "There was a wall there. I used to lean on it.",
  grabber: "They only want what you've got. They haven't any of their own."
} as const;

/** What she says about it when you get the better of one, now and then. */
export const REMARKS: Readonly<Record<string, string>> = {
  sheet: "That was the good sheet.",
  shears: "Those were my best shears.",
  lodger: "They'll want their deposit back.",
  sleeper: "Well, now you can put it back to bed.",
  cloth: "Do you know how long that takes?",
  silverfish: "Good. No. That was very unkind.",
  chandelier: "I dusted every one of those."
};
