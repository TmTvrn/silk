/**
 * What she says about the other guests, over her shoulder, the first time you
 * come to each. She is proud of them, and a little ashamed. None of it is help,
 * though all of it is true: what your hands should do is the thread's to say.
 * They are written for the legs she has left where you first come to them.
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
  longGuest: "Would you let him by? He's lost a slipper.",
  snail: "He's been on the way to his room since the spring.",
  draught: "Shut that, please.",
  sleeper: "I've only just got that one down.",
  cradles: "Softly past those. Softly.",
  cloth: "Can't you wait until it's finished?",
  riser: "I let go. She never looked.",
  letter: "Somebody might come. Nobody has.",
  sky: "I leaned there.",
  grabber: "They only want what you've got. They haven't any of their own."
} as const;

/** The same, to somebody she has introduced to all of them before. They have had time to talk about you. */
export const LATE_INTRODUCTIONS: Readonly<Record<keyof typeof INTRODUCTIONS, string>> = {
  gate: "I've oiled the gates. It hasn't changed them.",
  silverfish: "He's still in the library. There's less of it.",
  sheet: "The other good sheets.",
  shears: "She's back at work. We don't mention last time.",
  bellhop: "He heard you were coming. He's been ringing since noon.",
  kettle: "Tea? I'd made it anyway.",
  maitre: "He's kept your table. Don't sit at it.",
  lodger: "They've asked to change rooms. To yours.",
  chandelier: "It's still the third one. I've had a man in.",
  longGuest: "Has he found that slipper yet?",
  snail: "He got there. He'd left his key at the desk.",
  draught: "Leave it. I've got used to the company.",
  sleeper: "Did you know it dreams about you?",
  cradles: "I turned yours the right way up.",
  cloth: "Would this one fit you, do you think?",
  riser: "Another. Let her.",
  letter: "The M's mended.",
  sky: "I still lean.",
  grabber: "They remember you. Would it hurt to wave?"
};

/** What she says about it when you get the better of one, now and then. */
export const REMARKS: Readonly<Record<string, string>> = {
  sheet: "That was the good sheet.",
  shears: "Those were my best shears.",
  lodger: "They'll want their deposit back.",
  sleeper: "Well, now you can put it back to bed.",
  cloth: "Was that the wing? That was the wing.",
  silverfish: "Good. No. That was very unkind.",
  chandelier: "I dusted every one of those.",
  maitre: "He'll be impossible about this.",
  snail: "He's early. He's never been early.",
  longGuest: "He'll be picking himself up until Thursday.",
  cradles: "I had those made to last."
};
/** And the second time you come through. */
export const LATE_REMARKS: Readonly<Record<string, string>> = {
  sheet: "And that was the other one.",
  shears: "She'd only just stopped shaking.",
  lodger: "They've given up asking for the deposit.",
  sleeper: "It's all right. It was pretending.",
  cloth: "Did you look at it first, at least?",
  silverfish: "Good. No. It's still unkind.",
  chandelier: "I'd dusted that one twice.",
  maitre: "He'd been practising for you.",
  snail: "Early again. People will expect it.",
  longGuest: "He'd only just got himself together.",
  cradles: "I had those made to last longer."
};

/** What they do to each other, when you have had a hand in it: once each. Who it was done to, and who did it. */
export const BETWEEN: Readonly<Record<string, readonly [first: string, late: string]>> = {
  "silverfish by kettle": ["Well, that's him clean.", "He'd only just dried."],
  "silverfish by draught": ["There. I said to shut that.", "It's the fresh air he can't abide."],
  "maitre by chandelier": ["Everybody looks up. I've told them not to.", "He still looks up. Every time."],
  "maitre by snail": ["He always bows to the Colonel. He never looks at the luggage.", "Down as luggage again? All right."],
  "lodger by gate": ["They never look up. I did put a sign.", "I've stopped replacing the sign."],
  "silverfish by shears": ["She's waited years to do that.", "Every night, those two."],
  "sheet by silverfish": ["That was one of the good ones.", "He's eaten the good one again."],
  "kettle by bellhop": ["Well. Tea's off.", "Tea's off again."],
  "chandelier by lodger": ["Somebody's swinging on my lamps.", "It's never hung straight since."],
  "snail by maitre": ["He's got his table.", "Table for one. And luggage."],
  "grabber by kettle": ["Was that all of them?", "Did they let go? They do, for that."],
  "longGuest by shears": ["Was that him, or my hem?", "Is he shorter? He looks shorter."],
  "sheet by bellhop": ["He's gone through the good sheets. He'll be so pleased.", "That's another set. He did ring first."]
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
  chandelier: { name: "The big light", room: "Ballroom", note: "Ninety candles. I light them all myself. It takes until morning, and then it is morning.", after: "Eighty-nine." },
  maitre: { name: "Monsieur Mantel", room: "Ballroom, by the door", note: "Nobody has moved in front of him since the opening night.", after: "He blinked. We don't mention it." },
  snail: { name: "The Colonel", room: "nine, in due course", note: "Set out for his room in the spring. I leave the lamp on.", after: "Arrived. Has asked to be shown to a different one." },
  draught: { name: "The draught", room: "wherever it likes", note: "Not registered. Never wipes its feet." },
  lodger: { name: "The lodger", room: "yours", note: "Paid for a room with nobody in it, and has been disappointed every night since.", after: "Left the suitcase. It was full of other people's keys." },
  grabber: { name: "The ones downstairs", room: "Cellar", note: "They only want somebody to pull them up." },
  sleeper: { name: "One of mine", room: "Nursery", note: "Went down at last at twenty to four. Whoever wakes it may sit up with it.", after: "Down again. Nobody breathe." },
  cradles: { name: "The cradles", room: "Nursery", note: "Thirty-three. I had them made to last.", after: "They did not last." },
  longGuest: { name: "The long gentleman", room: "the corridor", note: "Arrived on the Tuesday. Finished arriving on the Thursday.", after: "Left from the middle." },
  cloth: { name: "The cloth", room: "Loom", note: "Every night of it by hand. Soon it will go over everyone.", after: "I can mend it. I can always mend it." },
  riser: { name: "The one I let go", room: "up", note: "She didn't look back. I have left the window as it was." },
  letter: { name: "The sign", room: "outside", note: "So that people can find us. The M goes out in the wet." },
  sky: { name: "The gap", room: "Roof", note: "There was a wall there. I have written to the builders." }
};

/** The last line in it. He signed first, and has been waiting for his key ever since. She only gets round to it once you have both been up to the roof; and what she adds is what became of him there. */
export const GENTLEMAN: Entry & { gone: string; stayed: string } = {
  name: "A gentleman", room: "one night", note: "A room for one night, he said. That was some time ago. I do mean to see to it.",
  gone: "Out, by way of the roof. He'd had wings the whole time.",
  stayed: "Has asked, very politely, about a second night."
};
