
This is a submission to Token Game Jam 1

https://itch.io/jam/token-jam-1/rate/4632624

---

She holds your thread and climbs.

![Twelve moments from the fight, from title to dawn](docs/screens/fight.jpg)

You are a silkworm on the end of a giant spider's line, being hauled up an abandoned lift shaft.
Hold on to a wall and her own climb stretches the thread. Let go, and it takes you to her.

---

Controls:

◀ ▶ - or A / D, or either half of the screen, or a gamepad

  - Hold a direction to swing out and cling to that wall. The thread tightens as she climbs.
  - Let go to fling yourself at her. The tighter the thread, the harder you hit.
  - Press away from the wall to leap across.

P - Pause, M - Sound

---

How the fight works:

One line, one verb: *let go*. Each of her attacks asks whether this is the moment.

  - She takes aim: let go first. Hit her mid-aim and she staggers.
  - The stone turns red: get out from under her, then punish her at the bottom.
  - Red runs down your thread: hold on. Her own pull unbalances her.

What lives in the shaft:

  - Brood hang on threads. A tight line cuts them down.
  - Thorns crawl down the walls. Red quills mean leave: leap across, or let go.
  - Lanterns are something to hold in mid-air. They sink under you, so the thread fills fast. Kick off hard and one
    bursts and mends a strand. Mind the armoured side.
  - Slime holds you. If a shot wraps you, wriggle left and right before she reels you in. If a wall has you, the thread
    stretches further than your grip ever could, so tearing loose hits hardest of all. Spikes will take the slime
    instead of you.

There is no health bar: she has eight legs,
braced against the shaft, and you can see how many are left.

---

My Stack:
  - Language: TypeScript, with no runtime dependencies
  - Rendering: hand-written WebGL 2 (signed-distance creatures over relief-lit painted walls)
  - Audio: Web Audio (synthesised score and strings) with recorded effects
  - Simulation: deterministic, 120 steps a second, playable without a browser
  - Dev Server & Bundler: Vite
  - Code Quality & Formatting: ESLint & Prettier
  - Runtime Environment: Node.js
  - Typeface: Josefin Sans, by Santiago Orozco (SIL Open Font License)

---

Custom Tooling:

  - `npm test` checks the rules of the fight (Node 22.18 or newer).

  - `npm run balance` has bots of five skill levels play hundreds of fights and reports how they went.

  - `npm run qa:capture` photographs the running game at set moments.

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
