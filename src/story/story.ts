/**
 * Every word spoken in the Hotel Mori.
 *
 * Two voices. Hers, the Weaver's: patient, dry, tired, fond. She believes every
 * word. And the thread's: the plain gold words that tell you what to do (ui.ts).
 * For seven floors they say the same things and mean different ones. At the top
 * they disagree, and you choose.
 *
 * What is true: you hatched here, one of a brood of silkworms, with some thirty
 * others. A silk moth lives about six days, does not eat, and never comes back
 * from the light. The Weaver has seen that happen to everyone she raised, and
 * decided that nobody else would be let go. She was very small once, and
 * somebody was holding her thread.
 *
 * Who else is here: the Hotel Mori was for small creatures. Moths on their six
 * days, beetles on business, a cricket band, a snail who had taken a room for
 * the season. The year the mulberry died the doors were locked, and nobody ever
 * checked out. The guests are in the walls, put to bed in silk, and most of
 * them are asleep. The staff are her young: a few are let down in your way, and
 * hundreds more live in the walls, carrying things, minding the eggs, and
 * seeing to anybody who is restless. They are good children. None of this is
 * ever said; it is there to be seen (render/tenants), behind everything else.
 *
 * And there is a gentleman with a hat and a suitcase, who only wanted a room
 * for one night. He is on every floor, and going the same way as you. He gets
 * as far as the roof, and what becomes of him there is up to you as well
 * (render/finale/lastGuest.ts).
 */

export interface FloorStory {
  /** On the landing, one after another, while you hang there. Any of them can be interrupted. */
  arrive: readonly string[];
  /** On the landing half way up, on the floors that have one. */
  ledge?: readonly string[];
  /** As she turns round to face you. */
  duel: string;
  /** When the leg is half gone and she stops being patient. */
  half: string;
  /** As something starts up the shaft after you, on the floors where it does. */
  lift?: string;
  /** As the leg goes. */
  leg: string;
  /** The same, from somebody you never got your teeth into. */
  unbitten?: string;
  /** What to paint in the doorway behind the landing. */
  door: string;
}

export const WAKE = ["Oh.", "You're awake."] as const;
/** Once it has ended, one way or the other, and here you are at the bottom again. */
export const WAKE_AGAIN = ["Oh.", "You came back."] as const;

export const FLOOR_STORY: readonly FloorStory[] = [
  {
    arrive: ["The others slept the whole way up.", "You'll want to hold on to something."],
    duel: "Stay on the line, little one.",
    half: "That's quite enough.",
    leg: "I had that one the longest.",
    door: "A reception desk with a brass bell, a wall of room keys, one hook empty. A guest book under a web."
  },
  {
    arrive: ["I change the sheets myself.", "Nobody has slept in them for years. That isn't the sheets' fault."],
    ledge: ["These are still damp.", "So are you."],
    duel: "You're letting the draught in.",
    half: "You'll tear something.",
    leg: "Six. Six is plenty.",
    door: "Linen shelves, all silk, folded to the ceiling. An ironing board. One small shape tucked into a drawer."
  },
  {
    arrive: ["Look at you. You've outgrown yourself.", "Are you eating? You look thin."],
    ledge: ["Somebody's left the kettles on.", "It was probably me."],
    duel: "I keep lamps lit for the ones who can't sleep.",
    half: "Finish what's on your plate.",
    lift: "Mind the dumbwaiter.",
    leg: "You bit me.",
    unbitten: "You hurt me.",
    door: "A kitchen laid for one. Mulberry leaves, long dry, under a silver dish cover."
  },
  {
    arrive: ["There was music here once, and dancing.", "They danced until their wings came off. I swept up."],
    ledge: ["They still turn. Nobody's told them it's over."],
    duel: "I never learned. Too many feet.",
    half: "One, two, three. One, two, three.",
    leg: "Better. I could dance on four.",
    door: "A ballroom chandelier hung with wrapped shapes instead of glass. Discarded wings swept into a neat pile, and a broom."
  },
  {
    arrive: ["You hatched on that mulberry. I don't suppose you remember.", "It died the year they locked the doors. You've grown since. Slow down."],
    duel: "I do.",
    half: "You were such a quiet egg.",
    leg: "I carried you all in on that one.",
    door: "A glasshouse with one dead mulberry tree, every twig tied up with silk to keep it standing."
  },
  {
    arrive: ["Quiet, now. I count them every night.", "They're sleeping."],
    duel: "Tonight I'm short.",
    half: "You'll wake them.",
    leg: "Two. People manage on two.",
    door: "Twenty-five tiny cradles made of thread. One is turned over, and its blanket trails out of the door."
  },
  {
    arrive: ["You're going clear. I can see the wings in you.", "This is what I made of them. It never frayed. Not one of them ever frayed."],
    ledge: ["Mind the cloth. It's nearly big enough."],
    duel: "Do you know what's up there? I do. I've swept it up.",
    half: "Do you know how long this takes?",
    leg: "Please stop.",
    door: "A loom the height of the room, and on it, half finished, a picture of a moth."
  },
  {
    arrive: ["Six days. That's how long wings last.", "I've counted that, too."],
    ledge: ["There's no wall on that side.", "I've asked them to see to it."],
    duel: "I could keep you for ever.",
    half: "It's cold out there, little one.",
    lift: "That's only the lift. It misses them.",
    leg: "Oh.",
    door: "The lift's winding wheel, stopped, and past it a crack of real daylight."
  }
];

/** What she says the first time she tries each of her tricks, and the first time you see through it. */
export const TRICKS = {
  slack: ["There. All the line you like.", "Oh. You've rolled yourself up in it."],
  waltz: ["I'll lead.", "You were counting."],
  embrace: ["Come here.", "No. Only me, then."],
  swallow: ["Hm. I seem to have eaten something.", "He rang."]
} as const;

/** After the last leg, hanging from you. The gold word on screen here is "let go". */
export const HANGING = ["Hold on.", "Little one. Hold on."] as const;
/** If you do. */
export const KEPT = ["There.", "There we are."] as const;

/** When you fall. One at a time, never the same twice running. */
export const LOST = [
  "Shh. There you are.",
  "Still warm.",
  "Again, then.",
  "I have all night.",
  "You were nearly comfortable.",
  "I'll just mend this.",
  "Everyone wants to be held.",
  "You're only tiring yourself."
] as const;

/** When you let one of the others out and she notices. Not every time. */
export const TAKEN = [
  "Put that back.",
  "That one was finished.",
  "She had only just settled.",
  "I'll have to start that one again.",
  "You don't know which are friends.",
  "Leave them. They like it.",
  "That was a very good one.",
  "Go on, then. See if I mind."
] as const;

/** What a new skin is for, in the thread's voice. By instar. */
export const MOULT = [
  null,
  { name: "Teeth", how: "Hold on as you hit her. Let go before her claws." },
  { name: "A thread of your own", how: "In the air, tap twice toward a wall." },
  { name: "Clear skin", how: "Your silk holds longer now. Let go before it breaks." }
] as const;

/** The others, as they go, by number: three to a floor from the bottom up, and then those who were found later. */
export const FREED = [
  "Is it morning?",
  "I dreamed I was a curtain.",
  "Did I miss breakfast?",
  "I was very well folded.",
  "Tell no one I snored.",
  "It was warmer in there.",
  "Something smells burnt. Is it me?",
  "I'd like a word with the chef.",
  "I was only on the menu a little.",
  "Save me a dance.",
  "The band never stopped. She just couldn't hear it.",
  "My feet. All sixteen.",
  "Leaves. I remember leaves.",
  "You were the loud one. In the egg.",
  "I was the one who liked the rain.",
  "She sang to us, you know.",
  "Don't wake the little one. Oh. It's you.",
  "I counted her, too.",
  "Nine hundred metres. I was one long thread.",
  "I was the hem.",
  "It was good work. I hated it.",
  "I can hear birds. Is that bad?",
  "Go on. I'll be right behind you.",
  "Let go, when it's time. It's nice.",
  "I was at the back of the drawer.",
  "Somebody kept ringing. I didn't like to say.",
  "One, two, three. Then I must have dropped off."
] as const;

export const ENDINGS = {
  let: { big: "You had six days.", line: "All of them were morning." },
  kept: { big: "You held on.", line: "Nothing was ever lost again." }
} as const;

/** When she has caught you and is tying the line again. */
export const RETIED = ["There. All better.", "You nearly got away from me.", "Look what you’ve done."] as const;
