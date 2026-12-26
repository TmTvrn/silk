
This is a submission to Token Game Jam 1

https://itch.io/jam/token-jam-1/rate/4632624

---

She holds your thread and climbs.

![Twelve moments on the way up, from title to dawn](docs/screens/fight.jpg)

You are a silkworm on the end of a giant spider's line, being hauled up the lift shaft of the Hotel Mori.
Hold on to a wall and her own climb stretches the thread. Let go, and it takes you with it.

Nine floors. Eight legs. Thirty-three others who never woke up. She says it is for your own good, and she means it.

---

Controls:

◀ ▶ - or A / D, or either half of the screen, or a gamepad (stick, d-pad or shoulders)

  - Hold a direction to swing out and crawl down that wall. You pull the thread tight as she climbs.
  - Let go to be carried along it. The tighter the thread, the further you go and the harder you hit.
  - Press away from the wall to leap across.
  - Hold ↑ or W, push up on the gamepad, or swipe up and hold to reel yourself in. This gives up your charge. To pull out more silk, find a wall or a lantern.
  - Gold means you can hit hard. A fraying line hits harder still. Hold too long and it snaps. She comes down to catch you, takes one strand and ties you back on.

If holding a button down is hard, turn on *tap to hold* in the options.

The rest you grow into, one skin at a time. The game tells you when.

Esc - Menu, M - Sound

---

How it works:

One line, one verb: *let go*.

Most floors have three parts.

  - A landing. She hangs above you and talks. Nothing starts until you take hold of a wall.
  - Two or three climbs. On the last of them the guests meet. She is out of sight, so letting go carries you up the shaft along your own thread. She goes through the gaps
    in the wreckage, so your line shows you the way. Wait until it is clear. Some of it moves.
  - A duel. She turns round. Take the leg off, and she runs for the next floor.

Each of her attacks asks whether this is the moment to let go.

  - She takes aim: let go first. Hit her mid-aim and she staggers.
  - The stone turns red: get out from under her, then punish her at the bottom.
  - Red runs down your thread: hold on. Her own pull unbalances her.
  - Higher up, she weaves. Hit her while her back legs are busy, or find the gap she left.

What lives in the shaft asks, too.

  - Brood hang on threads. A tight line cuts them down.
  - Thorns crawl down the walls. Red quills mean leave: leap across, or let go.
  - Lanterns are something to hold in mid-air. They sink under you, so the thread fills fast. Kick off hard and one
    bursts and mends a strand. Mind the armoured side.
  - Slime holds you. If a shot wraps you, wriggle left and right before she reels you in. If a wall has you, the thread
    stretches further than your grip ever could, so tearing loose hits hardest of all.
  - The wrapped are the ones who came before you. Touch one to free it. It leaves you its thread, which mends a strand,
    and it will be waiting outside.
  - The hotel never stopped taking guests. There are nineteen kinds, and each has one odd habit: a bellhop who comes when
    your line rings, a silverfish who eats it, a mantis who strikes at whatever moves, a snail who can be hurried. They do
    not get on with each other, which is the best thing about them. She keeps a book.
  - Gates open as far as your line is tight. Go through one and it mends a strand.

Half way up she runs out of legs she can spare, and it stops being that kind of game.

If you fall you go on from the same landing, or from the duel if she beat you there. There is a gentler way to climb for
anyone who wants one, and two for afterwards: one on a single strand,
and one after hours, when everybody has changed rooms. Fall often enough in one place and somebody will tie you on by
another strand. There is more than one way it can end.

---

My Stack:
  - Language: TypeScript
  - Rendering: hand-written WebGL 2 (relief-lit painted walls, spun silk and effects), with three.js for the puppets
  - Audio: Web Audio (a synthesised score, strings and voices) with recorded effects
  - Simulation: deterministic, 120 steps a second, playable without a browser
  - Dev Server & Bundler: Vite
  - Code Quality & Formatting: ESLint & Prettier
  - Runtime Environment: Node.js
  - Typefaces: Josefin Sans, by Santiago Orozco, and IM Fell English, by Igino Marini (SIL Open Font License)

---

Custom Tooling:

  - `npm test` proves that every climb can be done without a scratch, that both endings can be reached, and that no record is
    lost (Node 22.18 or newer).

  - `npm run balance` has bots of five skill levels play every floor and reports how it went.

  - `npm run routes` searches for the best way up each floor.

  - Climbs are drawn as text in `src/sim/climbs/`, a file to a floor. What you see there is what you climb.

  - `docs/ARCHITECTURE.txt` is the map: what each folder is for, and what it may know about. ESLint holds it to that.
  - `docs/DESIGN.md` is the ruler: where things go on the screen, how large, and with how much room. `npm run qa:measure` holds the page up against it.

  - `npm run qa:capture` photographs the running game at set moments, and `npm run qa:strip` makes a film strip of one. Both need Playwright.

  - create_source_context.js script to programmatically bundle code into a single .txt file for LLM chat interfaces.

---

Deployment & CI/CD Pipeline

  - GitHub Actions (deploy.yml)

---

AI: [All free except for ElevenLabs]
  
  - Gemini 3.5 Flash [https://aistudio.google.com/]
  
       99% of architecture and refactoring
  
  - Claude Sonnet 4.6 [https://claude.ai/]
  
       Game idea and design theory brainstorming
  
  - Qwen3.7-Max [https://chat.qwen.ai/]
  
       refactoring and bug fixes
  
  - SWE-1.6 [https://windsurf.com/]
  
       refactoring and bug fixes
  
  - Gemini 3.1 Pro [https://aistudio.google.com/]
  
       refactoring and bug fixes
  
  - DeepSeek V4 Flash [https://opencode.ai/]
  
       refactoring and bug fixes
  
  - Claude Opus 4.6 [https://antigravity.google/]
  
       refine procedural 3D elements
  
  - ChatGPT 5.5 [https://chatgpt.com/codex/]
  
       refine procedural 3D elements

  - ElevenLabs [https://elevenlabs.io/]

       sfx

---

Personal Website:

https://www.stevencasteel.com/
