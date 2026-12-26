/**
 * Every word spoken in the Hotel Mori.
 *
 * Two voices. Hers, the Weaver's: patient, dry, tired, fond. She believes every
 * word. And the thread's: the plain gold words that tell you what to do (ui.ts).
 * Most of the way up they say the same things and mean different ones. At the top
 * they disagree, and you choose.
 *
 * What is true: you hatched here, one of a brood of silkworms, with some thirty
 * others. A silk moth lives about six days, does not eat, and never comes back
 * from the light. The Weaver has seen that happen to everyone she raised, and
 * decided that nobody else would be let go. She was very small once, and
 * somebody was holding her thread.
 *
 * How she talks goes with her legs. With eight she is dry and never at a loss.
 * With five she shows off. With three she asks you things. With one she has
 * three words to a sentence, and by the end of it one.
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
  /** As she turns round to face you, on the floors where she does. */
  duel?: string;
  /** When the leg is half gone and she stops being patient. */
  half?: string;
  /** As something starts up the shaft after you, on the floors where it does. */
  lift?: string;
  /** As the leg goes. */
  leg?: string;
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
    ledge: ["The luggage goes up by itself. It always has.", "Nobody's come down for it."],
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
    ledge: ["That's rain, on the glass.", "You used to like it. From in here."],
    duel: "I do.",
    half: "You were such a quiet egg.",
    leg: "I carried you all in on that one.",
    door: "A glasshouse with one dead mulberry tree, every twig tied up with silk to keep it standing."
  },
  {
    arrive: ["Little one. Are you there?", "I can't feel my line."],
    ledge: ["They don't mean any harm.", "Somebody let go of them, too."],
    duel: "Don't fuss. I've got it.",
    half: "You were never this heavy.",
    leg: "Two. People manage on two.",
    door: "The boiler, banked and glowing, and in front of it one small chair and a basket of mending."
  },
  {
    arrive: ["Quiet, now. I count them every night.", "They're sleeping."],
    ledge: ["That one's yours. I kept it made up.", "Lights out, now."],
    door: "Twenty-five tiny cradles made of thread. One is turned over, and its blanket trails out of the door."
  },
  {
    arrive: ["You're going clear. I can see the wings in you.", "Would you like to see what I made of them?"],
    ledge: ["Do you like it? It's nearly big enough."],
    duel: "Would you let me finish this row?",
    half: "Do you know how long this takes?",
    leg: "Will you stop? Please?",
    door: "A loom the height of the room, and on it, half finished, a picture of a moth."
  },
  {
    arrive: ["Six days.", "I counted."],
    ledge: ["No wall there."],
    duel: "Too bright.",
    half: "Stay close.",
    lift: "Only the lift.",
    leg: "Oh.",
    door: "The lift's winding wheel, stopped, and past it a crack of real daylight."
  }
];

/** What she says the first time she tries each of her tricks, and the first time you see through it. */
export const TRICKS = {
  slack: ["There. All the line you like.", "Oh. You've rolled yourself up in it."],
  waltz: ["I'll lead.", "You were counting."],
  embrace: ["Come here.", "No. Only me, then."],
  // The first time she catches you, and the first time you get by her.
  caught: ["Got you. Off you go.", "Oh. I was watching the other wall."],
  swallow: ["Hm. I seem to have eaten something.", "He rang."]
} as const;

/** What she says at the turns of the story that are not tied to a floor, the first time each of them happens. */
export const MOMENTS = {
  // You are over her, with your hands on her line.
  above: ["Little one.", "What are you doing?"],
  twang: ["That tickles."],
  saw: ["That's mine."],
  thread: ["Don't."],
  mended: ["There. Good as new."],
  // All the way down she has hold of you, or thinks she has.
  falling: ["I've got you.", "I've got you.", "I've got you."],
  // Holding up the lift.
  notch: ["Gently, please. That's my back."],
  lastNotch: ["Little one. I can't hold this and you."],
  // Lights out.
  stops: ["Who's up?"],
  heard: ["Back to bed."],
  through: ["Thirty-one. Thirty-two.", "I'll count again."],
  // Off the loom, one at a time.
  dropsOne: ["Oh. No. I had them."],
  caughtOne: ["You caught them."],
  lostOne: ["They won't have felt it."],
  // On the roof.
  burns: ["In here. By me."]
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

/** The first time each thing gets you. After that it is one of those above. */
export const LOST_TO: Readonly<Record<string, string>> = {
  snap: "It was never meant to hold two of us.",
  drop: "I'm heavier than I look. I look it, too.",
  yank: "Don't lean, I said. I'm sure I said.",
  reel: "There. In you come.",
  claws: "You ran right into me. Everyone used to.",
  bite: "I bite, too. I don't like to.",
  brood: "They only wanted to play.",
  thorn: "I keep meaning to have that wall seen to.",
  spines: "Not the spiky side, little one.",
  barrier: "Mind your head. Oh.",
  web: "I'd only just hung that.",
  lift: "Going up.",
  shuttle: "You're not supposed to stand there while I'm working.",
  bellhop: "He gets so excited.",
  shears: "She says it was off the shoulder anyway.",
  lodger: "They did ask for a quiet room.",
  maitre: "He'd like you to know you had no reservation.",
  slippers: "A hundred feet. You found all of them.",
  woken: "Now they'll be up all night.",
  steam: "I did say. Tea.",
  chandelier: "It's always the third one.",
  sign: "It's only the vowels that bite.",
  light: "You see? You see what it does?",
  shut: "It does say pull."
};

/** The same things, in places where they come of something else. */
export const LOST_AT: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  truce: { lift: "I had it. I nearly had it." },
  dark: { claws: "You twanged, little one." }
};

/** With one leg left she has no breath for any of that. */
export const LOST_LAST = ["Shh.", "Still here.", "Again.", "Stay down here. With me."] as const;

/** When you have fallen in one place often enough for somebody to tie you on by another strand. The others do it, if any of them are out. */
export const SPARE = ["Here. Have one of mine.", "We tied you on. Try now.", "It's only a short one. It's a good one."] as const;
/** And if they are not, it is her. She does not want you to get up there. She does not want you to fall. */
export const HERS_TO_SPARE = ["I've put another on. That's all. Don't read anything into it.", "Here. One more."] as const;

/** When you stop on a landing and do not take hold of anything. In order, and not hurried. */
export const DAWDLING = [
  "Take your time. I do.",
  "Is it nice, just hanging there? It looks nice.",
  "I could sing something.",
  "No. All right.",
  "This is my favourite part, you know. When nobody's going anywhere."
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

/** The others, as they go, by number: in the order they were found. */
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
  "One, two, three. Then I must have dropped off.",
  // Going down past you.
  "Are we flying? Is this flying?",
  "I was asleep. I may still be.",
  "I always wondered what was under us.",
  // Off the loom.
  "I was most of the left wing.",
  "She let go of me. She's never let go of me.",
  "Good catch. Who taught you?"
] as const;

export const ENDINGS = {
  let: { big: "You had six days.", line: "All of them were morning." },
  /** With nobody left behind. */
  all: { big: "You all had six days.", line: "It was very loud, and nobody was tidy." },
  kept: { big: "You held on.", line: "Nothing was ever lost again." }
} as const;

/** When she has caught you and is tying the line again. */
export const RETIED = ["There. All better.", "You nearly got away from me.", "Look what you’ve done."] as const;
