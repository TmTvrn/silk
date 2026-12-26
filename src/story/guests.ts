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
  chandelier: "I dusted every one of those.",
  maitre: "He'll be impossible about this.",
  snail: "He's early. He's never been early."
};

/** A line in the guest book, which she keeps herself. */
export interface Entry {
  /** Who they are down as, and where they are to be found. */
  name: string;
  room: string;
  /** What she put when they came, and what she added once you had got the better of them. */
  note: string;
  after?: string;
}

/** In the order in which they are met. */
export const GUEST_BOOK: Readonly<Record<keyof typeof INTRODUCTIONS, Entry>> = {
  gate: { name: "The gates", room: "every landing", note: "Brass. They open for anyone who pulls. I have spoken to them about it." },
  silverfish: { name: "Mr. Lepisma", room: "behind the paper", note: "Came with the library. Ate the library.", after: "Asked for something with less thread in it." },
  sheet: { name: "The good sheets", room: "Linen", note: "Four hundred threads. I counted them going in.", after: "Three hundred and ninety-nine." },
  shears: { name: "Miss Forficula", room: "the sewing room", note: "Alterations. She means well, and she means it quickly.", after: "On leave, with her nerves." },
  bellhop: { name: "The boy", room: "the front desk", note: "Rings for himself when nobody else will.", after: "Went off very well." },
  kettle: { name: "The kettle", room: "Kitchens", note: "Two minutes, two walls. One stands in the middle." },
  chandelier: { name: "The big light", room: "Ballroom", note: "Ninety candles. I light them all myself. It takes until morning, and then it is morning." },
  maitre: { name: "Monsieur Mantel", room: "Ballroom, by the door", note: "Nobody has moved in front of him since the opening night.", after: "He blinked. We don't mention it." },
  snail: { name: "The Colonel", room: "nine, in due course", note: "Set out for his room in the spring. I leave the lamp on.", after: "Arrived. Has asked to be shown to a different one." },
  draught: { name: "The draught", room: "wherever it likes", note: "Not registered. Never wipes its feet." },
  lodger: { name: "The lodger", room: "yours", note: "Paid for a room with nobody in it, and has been disappointed every night since.", after: "Left the suitcase. It was full of other people's keys." },
  grabber: { name: "The ones downstairs", room: "Cellar", note: "They only want somebody to pull them up." },
  sleeper: { name: "One of mine", room: "Nursery", note: "Went down at last at twenty to four. Whoever wakes it may sit up with it.", after: "Down again. Nobody breathe." },
  cradles: { name: "The cradles", room: "Nursery", note: "Thirty-three. I had them made to last." },
  longGuest: { name: "The long gentleman", room: "the corridor", note: "Arrived on the Tuesday. Finished arriving on the Thursday." },
  cloth: { name: "The cloth", room: "Loom", note: "Every night of it by hand. Soon it will go over everyone.", after: "I can mend it. I can always mend it." },
  riser: { name: "The one I let go", room: "up", note: "She didn't look back. I have left the window as it was." },
  letter: { name: "The sign", room: "outside", note: "So that people can find us. The M goes out in the wet." },
  sky: { name: "The gap", room: "Roof", note: "There was a wall there. I have written to the builders." }
};
