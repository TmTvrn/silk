# How silk is laid out

The rules for where things go on the screen, how big they are and how much room
they get. They are distilled from six published design systems (Apple, Google
Material, Microsoft Fluent, IBM Carbon, Atlassian and Ant) and kept only where
they help a small, dark game about a thread.

Read this before you move, add or resize anything a player can see. The colours,
the voices and what the game means are in [ARCHITECTURE.txt](ARCHITECTURE.txt).

**The ruler serves the eye.** All six say so in their own way: Fluent asks for
spacers "as a tool for creating consistency, rather than blindly using consistent
spacers"; Atlassian has a whole rule for optical adjustment; Ant ends with
"Inspiration, But Not Limitation". If something measures right and looks wrong,
move it. Move it by a step on the scale, and say why in a comment.

---

## 1. What matters most

> Apple: "Order content by relative importance." · Atlassian: don't "give every
> element the same visual importance."

At any moment a player should be able to say where to look with their eyes half
shut. The order never changes:

1. **You**, and the thread you are on.
2. **Her**: her face first, then the leg that matters.
3. **What is about to happen**: red will hurt you, gold is an opening.
4. **What to do about it**: the gold words beside you.
5. **What she says.**
6. **What you have left**: strands, siblings.
7. **The building**, and everybody who lives in it.
8. **The way to the menu.**

Something lower on the list may never be brighter, warmer, sharper, bigger or
faster than something higher that is on the screen with it. When two things
compete, quiet the lower one; do not shout with the higher one.

There are four ways to raise a thing, and we use them in this order: **room**
around it, **light** on it, **size**, **movement**. Room is the cheapest, and the
only one that makes the rest of the picture calmer.

## 2. Space

> Fluent: a 4 px base. Carbon: multiples of two, four and eight. Atlassian and
> Ant: 8. The first eight of our nine steps are the ones that Fluent, Carbon and
> Atlassian all share, leaving out 40; the ninth is in Carbon and Atlassian.

Every padding, margin and gap is one of these. They are in `base.css`, in `rem`,
so they grow with the window and with the visitor's own text size. A narrow
window has no room for twice the size, and a word off the edge cannot be read at
any size, so there the unit stops at a share of the window.

| step | px | | for |
|---|---|---|---|
| `--s1` | 2 | inside a thing | hairlines, nudges |
| `--s2` | 4 | | between a mark and its word |
| `--s3` | 8 | | between a name and its note; between two buttons |
| `--s4` | 12 | between things | inside a button |
| `--s5` | 16 | | between rows; the edge of a small window |
| `--s6` | 24 | | between two blocks; the edge of any other window |
| `--s7` | 32 | between groups | above a new group |
| `--s8` | 48 | | round a title |
| `--s9` | 64 | | round the one thing on the page |

**Near means related.** Every one of the six says it. The space around a group is
at least twice the space inside it. If that is true, you need no line between
them; Carbon and Fluent both ask for groups "without having to use lines".

**Alike means equal.** Things of one kind have the same size and the same space
between them. Three lamps with three different gaps are three different things.

**Room means important.** Carbon: things "set close to each other can be easily
overlooked". Give the one that matters the space, not the one that is large.

**The dark is our white space.** Carbon: parts may be dense, "but the whole page
should not be crowded". A window full of detail with nothing dark in it has
nowhere to look.

**When there is no room, go down a step, not down a pixel.** Carbon allows a jump
on the scale at a breakpoint. `base.css` does it for you in low and narrow
windows: the large steps shrink and the small ones stay.

What is not on the scale, on purpose: things drawn rather than laid out (the
plate's brass, the thread, a spider's errand along the rim), and the
`letter-spacing` trims that pull a word back to its true middle.

## 3. Letters

> Material: "keep text between 40–60 characters per line." · Apple: "Be prepared
> for text-size changes."

| size | px | for |
|---|---|---|
| `--t1` | 14 | small print and numbers; nothing to be read is smaller |
| `--t2` | 16 | notes, asides |
| `--t3` | 18 | reading |
| `--t4` | 22 | what to do now; what you can press |
| `--t5` | 28 | her voice |
| `--t6` | 36 | a line of hers alone on the page |
| `--t7` | 48 | names |
| `--t8` | 64 | names, where there is room |

- **At most four sizes at once.** Two neighbours in one group are at least one
  whole step apart, or they are the same.
- **Never longer than 60 letters to a line**; words on their own look best under 30.
- **Two hands.** The old italic is for what somebody *says*: hers is large, and the
  ones you free have it small, like a whisper. Everything the game itself tells you
  is in the other. We tried the freed in the plain hand: they sounded like a manual.
- **Four colours of word**: `--pale` for names and what is happening now, `--bone`
  for reading, `--dim` for what can wait, `--gold` for what to do.
- Words laid over the picture always have their own dusk behind them, with no
  edge to it. It is wide and weak, not small and dark.
- Sizes are never written in `vh`, `vw` or `px`. The page's own unit already grows
  with the window, and it respects somebody who has asked for larger text.

## 4. The edge

> Apple: "Respecting the safe area is essential." Backgrounds go under
> everything and fill "the screen completely".

- **The picture has no margin.** It runs under the notch, the corners and the
  bar, and it is never stretched to fit.
- **Everything else has one.** `--edge` (16 in a small window, 24 in any other),
  and that is on top of what the glass takes away: `calc(var(--left) + var(--edge))`,
  never the larger of the two.
- What hangs from the top (strands, the bell-pull) may touch the top, because it
  hangs from it. The end of it that means something is clear of the glass.
- **Nothing of ours is under anything of ours.** Her words are not on your
  strands, the prompt is not on the sign, and no words are on her face.

## 5. Things you can press

> Apple and Fluent: 44 by 44. Material: 48 for a finger, 44 for a pointer, and
> 8 between two of them.

- Every target is at least `--thumb` (44) both ways, however small it is drawn.
  What you use while playing or with a thumb gets 48.
- 8 px between two that are side by side. Rows in a list may touch.
- **The same thing is in the same place on every page.** The way back is always
  last, always there, and never scrolls away.
- What you can press looks different from what you can only read (Apple:
  "Differentiate controls from content"). For us that is the lamp, the switch,
  the thread and the gold; not a box.
- Reachable: at the title, where you hold it like a phone, the buttons are at the
  bottom. In play both thumbs are at the bottom, so the bell-pull is at the top.

## 6. Windows

> Apple: "Determine layout based on size classes, not device type or orientation."
> · Material asks five things of each new size: what to reveal, how to divide the
> screen, what to resize, what to move and what to swap.

We never ask what the device is, only what shape the window is. There are two
questions, asked in the same words in the stylesheets and in `ui/window.ts`:

| question | then |
|---|---|
| **wide**: at least 3 across to 2 down | There is a dark room on either side of the shaft. Words live there and leave the picture alone: hers on the side away from her, the sign on the right, an ending on the left. |
| **low**: under 480 down | A phone on its side. Everything goes down a step on the scale. |

The menu's plate lies on its side in both, unless a wide window is tall enough to
hang it upright with a whole page on it.

Everything else is one column, with the words above and below the picture's
middle.

- **Nothing is lost in a small window.** Apple: "Keep functionality the same as
  size classes change." It may move or fold up; it may not vanish.
- **A larger window is not only the same thing bigger.** First it shows more of
  the hotel, then the words get their own room, and only then do they grow.
- **The shaft is one width.** Like Ant's gutter: it is what stays fixed while the
  rooms either side take up whatever is left.
- Look at the smallest and the largest first. If those two are right, the ones
  between usually are.

The twelve windows we look at are in `scripts/qa/measure.js`, from 320 × 568 to
3440 × 1440. Two of them belong to somebody who has asked for text twice the size.

## 7. The picture

The six systems are about pages, not pictures, but the same few ideas make a
picture readable:

- **Room round what matters.** The middle of the shaft, where you and she are, is
  the quietest part of the wall: large shapes, near in value, nothing small and
  bright. Detail collects at the edges, in corners and in the doorways.
- **Rhythm, then one thing out of step.** Atlassian: even spacing makes a pattern
  to follow, and variation "creates points of attention". A row of windows is even
  so that the one with somebody in it is noticed. One such thing in each room.
- **Space has a mood.** Material: denser feels "serious and focused", roomier
  feels "calm and open". Each floor picks one. The linen floor is close and hung
  with things; the ballroom is large and nearly empty; the loom is packed, because
  she has kept everybody.
- **Alike is equal here too.** Things of a kind in a room share a size, a baseline
  and a gap, unless the story is that something happened to them.
- **Whole at the edge.** A thing there is one of (a bed, a lamp, a person) is never cut
  in half by the edge of a common window. Only what repeats may run off it.
- **One invitation at a time.** One resident doing something on each side, at most.
  If the gentleman is about, everybody else keeps still for him.
- **A doorway matters while you hang in front of it**, and goes dim as you leave it.
- **She is made by another hand.** The hotel is painted relief; the Weaver is a
  puppet of turned wood, brass and dirty silk, and throws a shadow on it. So she
  never belongs to the wall behind her. She takes her light from the floor she is
  on, and the wood stays near black on all of them: the only bright things on her
  are her eyes, her silk, her horn, and the red and gold that tell you something.
- **Her eyes keep the colour rule.** Red only when she means to hurt you, gold only
  when she is open. Anything else she feels is in her lids, her brows and how she
  holds her head. At the end, when there is nothing left to win, they may be blue.
- **The pen stays.** While she loads, and on machines that cannot carry the puppet,
  she is pen, ink and dirty water (after the pen drawings in Amanita Design's
  *Creaks*: the technique, not the creatures).
- **The squint test.** Make it grey and blur it. What is left should be you, her
  and what is about to happen. If a lamp or a window is still there, it is too
  loud.

## 8. What we left out

- **Columns** (12, 16, 24). There is one shaft and two rooms; that is our grid.
- **Cards, boxes, bars, rails and sheets.** The hotel already has brass, enamel,
  thread and paper to put words on.
- **Fluent's 6, 10, 20, 28 and the like.** More steps than a small game can hear
  the difference between.
- **Nothing to press at the foot of a window** (Apple, for the Mac, where a window
  can hang off the screen). Our title is held in two thumbs more often than it is dragged off a desktop.

## 9. Checking

```bash
npm run build && npm run preview
```

```bash
npm run qa:measure
```

It opens the real game in ten windows at thirteen moments and lists targets that
are too small or too close, words at the edge or under the glass, things on top
of each other, lines that are too long, and spaces that are not on the scale.
Zero is the aim. When this was written it found 67 things in the game as it was,
28 of them on a phone on its side. Then do what it cannot: look at the pictures (`--shots <folder>`),
squint, and ask whether you would like to be there.

## 10. Where it comes from

Read on 23 December 2026. Anything in quotation marks is theirs; the rest is ours.

| | what we took |
|---|---|
| [Apple, Human Interface Guidelines: Layout](https://developer.apple.com/design/human-interface-guidelines/layout) | order by importance, safe areas, pictures to the edge, shape and not device, same function at every size, text that can grow |
| [Google, Material 3: Canonical layouts](https://m3.material.io/foundations/layout/canonical-examples/overview), with [Spacing](https://m3.material.io/foundations/layout/understanding-layout/spacing), [Breakpoints](https://m3.material.io/foundations/layout/applying-layout/window-size-classes) and [Structure](https://m3.material.io/foundations/designing/structure) | a picture with a supporting room beside it, the five questions, 40–60 letters, 48 and 8, spacing as mood |
| [Microsoft, Fluent 2: Layout](https://fluent2.microsoft.design/layout) | the 4 px base, groups without lines, targets, tools and not rules |
| [IBM, Carbon: Spacing](https://carbondesignsystem.com/building-blocks/foundations/spacing/overview) | the shape of the scale, stepping down it, room as importance, white space |
| [Atlassian: Spacing](https://atlassian.design/foundations/spacing/) | small, medium and large steps and what each is for, rhythm, optical adjustment |
| [Ant Design: Layout](https://ant.design/docs/spec/layout/) | one part fixed while the rest stretches, inspiration and not limitation |
