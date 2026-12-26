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
  /** And on the one after that. Two of them are about to meet, and she knows how it will go. */
  second?: readonly string[];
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
    second: ["Something's been at the sheets.", "Forficula has taken it personally."],
    duel: "You're letting the draught in.",
    half: "You'll tear something.",
    leg: "Six. Six is plenty.",
    door: "Linen shelves, all silk, folded to the ceiling. An ironing board. One small shape tucked into a drawer."
  },
  {
    arrive: ["Look at you. You've outgrown yourself.", "Are you eating? You look thin."],
    ledge: ["Somebody's left the kettles on.", "It was probably me."],
    second: ["That boy answers anything that rings.", "I've asked people not to whistle."],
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
    second: ["They can't sleep with a light on.", "They can't leave one alone, either."],
    duel: "I never learned. Too many feet.",
    half: "One, two, three. One, two, three.",
    leg: "Better. I could dance on four.",
    door: "A ballroom chandelier hung with wrapped shapes instead of glass. Discarded wings swept into a neat pile, and a broom."
  },
  {
    arrive: ["You hatched on that mulberry. I don't suppose you remember.", "It died the year they locked the doors. You've grown since. Slow down."],
    ledge: ["That's rain, on the glass.", "You used to like it. From in here."],
    second: ["The Colonel booked that table in the spring.", "I didn't say which spring."],
    duel: "I do.",
    half: "You were such a quiet egg.",
    leg: "I carried you all in on that one.",
    door: "A glasshouse with one dead mulberry tree, every twig tied up with silk to keep it standing."
  },
  {
    arrive: ["Little one. Are you there?", "I can't feel my line."],
    ledge: ["They don't mean any harm.", "Somebody let go of them, too."],
    second: ["They can't bear a whistle.", "Neither could you."],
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
    second: ["Is that his hem, or mine?", "Would she know?"],
    duel: "Would you let me finish this row?",
    half: "Do you know how long this takes?",
    leg: "Will you stop? Please?",
    door: "A loom the height of the room, and on it, half finished, a picture of a moth."
  },
  {
    arrive: ["Six days.", "I counted."],
    ledge: ["No wall there."],
    second: ["Nobody sleeps there.", "They will try."],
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
  // A foot goes, and she asks; and then the two of you have it.
  tips: ["That foot's gone to sleep. Would you?"],
  righted: ["Oh. That's lighter."],
  // Lights out.
  stops: ["Who's up?"],
  heard: ["Back to bed."],
  through: ["Thirty-one. Thirty-two.", "I'll count again."],
  // Off the loom, one at a time.
  dropsOne: ["I had them."],
  caughtOne: ["You caught them."],
  lostOne: ["They won't have felt it."],
  // On the roof.
  burns: ["In here. By me."],
  dared: ["Brave. Silly."]
} as const;
export type Moment = keyof typeof MOMENTS;

/** On the roof, after she has asked you in under her. The others are up there too, with their wings open. */
export const OUT_HERE = "Or out here. With us.";

/** When you take up a climb you had left off; and the same, with one leg to say it on. */
export const BACK = "There you are. I kept your place.";
export const BACK_LAST = "There you are.";

/**
 * What she says to nobody in particular, once to a climb, when it has been quiet
 * on the line for a while. She is a long way up, and all she has of you is what
 * comes along it.
 */
export const ALONE: readonly (readonly string[])[] = [
  ["I can feel you thinking. It comes up the line.", "Somebody will have to put all this back. It'll be me."],
  ["You pull to the left. I'm not criticising.", "That's a good grip, for somebody with no hands.", "That's one more for the mending."],
  ["I used to do nine of these a night. With trays.", "If you smell burning, that's supper.", "If that's the bell, I'm busy."],
  ["I'm doing this with one hand, you know.", "I'd bow, but I'm holding you.", "Those lamps are only meant to hold candles."],
  ["I'd come and look, but then who'd hold the line?", "It's quicker by the stairs. I never like to say.", "He does tip, you know. Slowly."],
  ["Is that you, or the pipes?", "Are you holding on? Or are they?", "Is that my kettle?"],
  ["Are you still awake? So am I."],
  ["Does it hurt, growing them?", "Do you think it looks like you?", "How many feet was that?"],
  ["Still there? Good.", "Cold, out there.", "Sign's still on."]
];

/** The same, when that has been said and you have fallen there since. In order, and none of it twice. Then the same with three legs or fewer. */
export const AGAIN = [
  "I'm not going anywhere.",
  "It's easier if you don't think about me.",
  "I had one who took a whole winter over this bit.",
  "I could do it for you. I won't.",
  "Somebody fell here the night we opened. Beautiful manners.",
  "Don't mind me. I'm only watching."
] as const;
export const AGAIN_ASKED = ["Is it this bit again?", "Shall I look away?", "Would it help if I sang?"] as const;

/** When a leg is half gone, and it has been half gone before. The same way: in order, once each, then with three legs or fewer, then with one. */
export const HALF_AGAIN = ["This half again.", "I do use that one, you know.", "You might try the other end. I'm not giving advice.", "I could do this all night. I'd rather not."] as const;
export const HALF_AGAIN_ASKED = ["Must we?", "Aren't you tired? I am.", "Would you like a different one?"] as const;
export const HALF_AGAIN_LAST = ["Please."] as const;

/** What she has noticed about how you do it. Each of them once to a climb, however often you do it. */
export const NOTICED = {
  // The first thread you throw yourself.
  thread: "That isn't one of mine.",
  // Her young, across a tight line.
  brood: "I have hundreds. I knew that one.",
  dizzy: "You'll tie yourself in a knot. I've done it.",
  lamp: "That was somebody's lamp.",
  // Held past full, and thrown.
  strained: "I felt that one in my teeth.",
  // Several good ones running.
  knack: "You're getting the hang of this. I don't care for it.",
  // One of the others after another, and not a scratch.
  three: "Three in a row. I do count, you know.",
  // You have hung there and let her do it all, and she has stopped.
  carried: "I'm a landlady. I'm not a lift.",
  // One strand left.
  strand: "One strand. I've hung whole winters on one strand.",
  // The same guest, again.
  twice: "That's twice. People will talk.",
  // The Shears, brought to the good sheets on the end of your line.
  snipped: "She cut the good sheets. She'll never forgive you.",
  // She has eaten him again; she has caught you again.
  swallowed: "I must stop doing that.",
  caught: "That wall again.",
  // On a landing, about the climb you have just made.
  persisted: "There. I knew you would. I had my eyes shut.",
  missed: "You missed one. I shan't say where.",
  clean: "Not a mark on you. I had a plaster ready.",
  quick: "That was quick. Was it something I said?",
  slow: "There you are. I've knitted a sleeve."
} as const;
export type Noticed = keyof typeof NOTICED;
/** The same, with three legs or fewer, when she asks you things. */
export const NOTICED_ASKED: Partial<Readonly<Record<Noticed, string>>> = {
  brood: "Did you know that one? I did.",
  dizzy: "Who taught you to spin?",
  strained: "Was that my tooth, or your line?",
  knack: "When did you get good at this?",
  three: "Three in a row. Where will they all go?",
  carried: "Would you pull? I'm running out of legs.",
  strand: "One strand. Is it enough, one?",
  twice: "Twice? What did you say to them?",
  persisted: "There. Was that so bad?",
  missed: "Didn't you miss one?",
  clean: "Not a mark on you. Were you being careful for me?",
  slow: "Did you stop somewhere nice?"
};
/** One strand and one leg. */
export const ONE_EACH = "One each.";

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
  "You're only tiring yourself.",
  "You land very softly. I'll give you that.",
  "I've seen worse. I've done worse.",
  "Nobody saw. I saw.",
  "That's all right. There's plenty of thread.",
  "I'd stay down there a minute, if I were you."
] as const;
/** When you were nearly at the top of it, or had very nearly had the leg. */
export const LOST_NEARLY = { climb: "You were so nearly up. I can see the mark.", duel: "I'd very nearly said goodbye to that leg." } as const;
/** She is not keeping count. These are just how many. */
export const LOST_COUNT: Readonly<Record<number, string>> = {
  10: "That's ten. I'm not counting. That's just how many.",
  25: "Twenty-five. I've run out of things to say. There, there.",
  50: "Fifty. You would tell me if you were doing it on purpose."
};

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
  dark: { claws: "You twanged, little one." },
  limp: { shut: "Won't you let them help?" }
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

/** When you let one of the others out and she notices: once to a floor, and as she is on that floor. There is nobody to let out of the Cellar. */
export const TAKEN = [
  "Put that back.",
  "I'd only just got the creases out of that one.",
  "Not before supper.",
  "Go on, then. See if I mind.",
  "Leave them. They like it.",
  "",
  "Did you have to? She'd only just settled.",
  "Could you put that back?",
  "They'll be cold."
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

/** The same, after hours, from those you had let out before. They have been outside, and found their way back in. */
export const FREED_AGAIN = [
  "It was morning. I went back to check.",
  "This time I dreamed I was the window.",
  "There's no breakfast, out there. Nobody said.",
  "She did the corners properly, this time.",
  "You told someone, didn't you?",
  "It's colder out there. It's better.",
  "It was me. There was a lamp.",
  "I had a word with the chef. We both cried.",
  "She'd put me down as a special.",
  "You never did save me that dance.",
  "I hummed it to her. She nearly had it.",
  "I'm down to six. Feet, I mean.",
  "I found a leaf. I couldn't eat it. I just held it.",
  "I told them all about you. I said you were loud.",
  "It rained on the third day. I stood in it.",
  "I sang it to somebody. I'd got the words wrong.",
  "You're not so little, are you?",
  "She counts us twice, now.",
  "Nine hundred metres. It doesn't get you very far.",
  "I came undone. It was lovely.",
  "All right. I missed it.",
  "Some of the birds were bad.",
  "I was right behind you. You didn't look.",
  "I let go. Then I wanted to tell you about it.",
  "Same drawer. I'd left it warm.",
  "That was me ringing, this time.",
  "I stayed awake for four. There isn't a four.",
  "Oh. Falling. I did wonder.",
  "I was awake that time. I kept my eyes shut.",
  "Laundry. It was laundry, under us.",
  "I'm the right wing now. They don't match.",
  "She held on a bit longer, this time.",
  "I only came back to see you do that again."
] as const;

export const ENDINGS = {
  let: { big: "You had six days.", line: "All of them were morning." },
  /** With nobody left behind. */
  all: { big: "You all had six days.", line: "It was very loud, and nobody was tidy." },
  kept: { big: "You held on.", line: "Nothing was ever lost again." }
} as const;

/** When she has caught you and is tying the line again. */
export const RETIED = ["There. All better.", "You nearly got away from me.", "Look what you've done."] as const;
