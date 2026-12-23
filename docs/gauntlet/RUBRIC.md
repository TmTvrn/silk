# SILK Gauntlet Rubric (100 points)

The blind critic scores **only what is visible in the round's screenshots and what the
round's `telemetry.json` proves**. Code that exists but does not visibly render (or that
telemetry contradicts) earns nothing.

## Reference benchmarks

| Benchmark | What makes it extraordinary (observable traits) |
|---|---|
| **Hollow Knight** (boss fights) | Hero and boss silhouettes pop off dark, atmospheric backdrops via value contrast and rim light. Every attack has an unmistakable wind-up pose or colour cue before it lands. Hits are sold with white hit-flash, hit-stop, particle bursts and short shake. Bosses escalate visibly across phases. |
| **Celeste** | Game feel: squash & stretch, motion trails on dashes, the player is never lost on screen. The HUD is minimal and never collides with play. Each state change (grab, dash, death) has a distinct, readable visual signature. |
| **Ori and the Will of the Wisps** | Luminous, rim-lit characters against layered depth. Glow/bloom VFX that energise without washing out the play space. Climaxes are spectacular set-pieces, with shatter, light bursts and colour shifts that feel earned. |

## Scoring dimensions

### 1. Silhouette & Colour Readability (/20)
- Player avatar is instantly findable in every gameplay frame (size, value contrast, colour identity).
- Weaver boss reads as a distinct, detailed silhouette (not a muddy dark blob) and is separated from the background.
- Hazards (web shots, wall bugs, spike bugs) and pickups (health bugs) have distinct shape/colour language. No camouflaged entities, and pickups don't visually overpower the hero or boss.
- Background has depth and value range but sits behind gameplay layers.

### 2. Telegraph Clarity & Input Fairness (/15)
- Weaver attacks (web volleys, strikes, shockwaves) are visibly telegraphed before they land: wind-up, aim line, colour shift or glow.
- Tether tension and charge stage are legible in-world (rope colour/thickness/glow) and on the HUD.
- Web-trap / "break free" state is obvious and the escape action is clear.
- Danger states (low HP, berserk) are communicated.

### 3. Juice, VFX & Kinetic Energy (/20)
- Fling launch and impact feel violent: hit-flash, sparks, shake, trails, light burst. The impact frame must read as an impact, not a blown-out white smear.
- Projectiles have motion trails/energy, and impacts leave splats.
- Weaver death is a spectacle (shatter, debris, light).
- Bloom and glow energise without washing out readable detail.

### 4. World / UI Cohesion & HUD (/15)
- HUD (player HP, boss HP, tension meter, prompts) is legible, aligned and framed, with zero clipping or overflow at both portrait (720x1280) and desktop (1280x800) viewports (see `layout.overflow` in telemetry).
- End screens (victory/defeat) are polished and the game world remains present behind them, not a black void.
- Title/boot screen sets the tone and has a clear call to action.
- Visual language (cabinet frame, typography, colour) is cohesive.

### 5. Pacing, Escalation & Climax Spectacle (/15)
- Visible progression from opening → mid-fight hazards → berserk escalation → climax.
- Berserk phase looks and feels different from the opening (colour, aggression, effects).
- Climax (weaver shatter) and victory moment feel like a payoff.

### 6. Technical Stability & Polish (/15)
- `telemetry.totals.consoleErrors == 0`, `pageErrors == 0`, `failedRequests == 0`, no external origins.
- No HUD overflow/truncation flags; no broken images.
- Clean typography, no rendering artefacts, z-fighting or stray geometry.
- Telemetry is internally consistent with what's on screen (e.g. the HUD boss HP matches `weaver.hp`).

## Pass bar
- **Total ≥ 85 / 100**, AND
- **every dimension ≥ 70%** of its maximum (≥14/20, ≥10.5/15), AND
- **0 console errors and 0 page errors** in telemetry.

## Capture protocol & fixture disclosure
Shots 01–07 are ONE continuous match driven by real keyboard input: every point of Weaver
damage comes from a real stage-3 fling, and altitude/hazards evolve naturally. The per-cycle
log is in `telemetry.fight`. Labelled fixtures, all reported in telemetry:
- `match.qaHoldFireFixture`: available but **no longer used** by the capture (always false).
- `match.qaPrimedTensionFixture` / `fight[].primedFixture`: stored tension set to 0.95 at release,
  used **only if** a real charge fell short of stage 3.
- `match.qaPlayerHpFloorFixture`: during the continuous fight (02–07) the scripted player, which
  cannot dodge, has its HP floored at 2. Damage still lands (pips drop, hit flashes play) but
  can't kill it. Hazards and volleys are fully live; Weaver damage is real.
- `telemetry.fight[]`: one entry per release, with `stage3` = "real" | "primed-fixture" | "none" |
  "not-on-wall", the tension before and at release, and every Weaver damage event (with its source)
  that happened during the cycle. `snapshot.weaverDamageLog` lists every Weaver damage event in the match.
- Shots 08–10 are a second match (no immunity): QA chip damage to 1 HP (08), then lethal damage (09).
- Any fallback (harness player died before the climax) is stated in the shot description.
