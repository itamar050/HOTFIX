# QA harness run 1: all stages and bosses (web build)

Tool: `tools/playtest.js` (usage in `tools/PLAYTEST.md`). Build: the `src/` of this worktree, no
changes to the game. Seed 1, difficulty normal, headless Chromium, 960x672 viewport.
Raw reports: `docs/research/qa_run1/*.json` (`stageN-hero`, `bossN-hero`, `pitsN-hero`).
Screenshots: `docs/research/qa_shots/run1/` (15 images).

This follows `docs/research/qa_baseline.md`, whose bot never jumped and never reached a boss.
The new bot jumps pits and moving platforms, fights with combos and reaches every boss.

## Summary

- All 8 stage runs (4 stages x 2 heroes) and all 8 boss-only runs were cleared. Another 24 runs with
  seeds 2-4 (stages 1-4, both heroes) were also all cleared.
- No console errors, page errors or failed requests in any run.
- No softlock candidate (player stationary more than 10 s without any progress) in any run.
- Frame rate: 59.8-60.3 fps through `requestAnimationFrame`; one logic step plus one draw costs
  0.3-1 ms on average (max 1.8 ms).
- Deaths in the seed 1 runs: 2 of 16 runs, both on stages where the bot is weakest (see below).
- The bot is stronger than a person (frame-perfect input), so boss times and damage taken
  are lower bounds.

## Results, seed 1

Times are simulated game seconds. "Arena" is first spawn to last KO. HP is the lowest player
HP in that fight (CODE BRO has 120 max, CODE GIRL 95).

| Run | Result | Total | Deaths | Arena 1 | Arena 2 | Boss | Lowest boss-fight HP | Max attacking at once |
|-----|--------|-------|--------|---------|---------|------|----------------------|-----------------------|
| Stage 1, bro | clear | 67 s | 0 | 13.9 s | 16.7 s | Chad 13.5 s | 86 | 2 |
| Stage 1, girl | clear | 79 s | 0 | 16.3 s | 21.1 s | Chad 13.3 s | 83 | 2 |
| Stage 2, bro | clear | 76 s | 0 | 11.4 s | 16.6 s | RACK-9000 14.4 s | 78 | 2 |
| Stage 2, girl | clear | 69 s | 0 | 12.4 s | 17.9 s | RACK-9000 13.4 s | 61 | 2 |
| Stage 3, bro | clear | 107 s | 1 (pit, x 1377) | 18.6 s | 33.5 s | SPAGHETTI.EXE 24.3 s | 77 | 2 |
| Stage 3, girl | clear | 110 s | 0 | 21.4 s | 36.9 s | SPAGHETTI.EXE 19.2 s | 76 | 3 |
| Stage 4, bro | clear | 132 s | 0 | 33.8 s | 26.4 s | N.E.X.U.S. 43.5 s | 76 | 3 |
| Stage 4, girl | clear | 155 s | 1 (brute, x 2806) | 40.7 s | 29.4 s | N.E.X.U.S. 58.9 s | 12 | 3 |

Boss-only runs (start 56 px before the boss arena trigger, full HP):

| Run | Result | Fight | Lowest HP | Deaths |
|-----|--------|-------|-----------|--------|
| Chad, bro | clear | 11.6 s | 108 | 0 |
| Chad, girl | clear | 13.5 s | 76 | 0 |
| RACK-9000, bro | clear | 13.4 s | 78 | 0 |
| RACK-9000, girl | clear | 15.0 s | 53 | 0 |
| SPAGHETTI.EXE, bro | clear | 16.2 s | 91 | 0 |
| SPAGHETTI.EXE, girl | clear | 17.1 s | 76 | 0 |
| N.E.X.U.S., bro | clear | 44.6 s | 68 | 0 |
| N.E.X.U.S., girl | clear | 58.3 s | 15 | 0 |

"Max attacking at once" counts regular enemies in windup, attack, bash or throw states. It does
not see most boss attack states, so it says nothing about bosses.

Seeds 2-4 (24 runs): all cleared, 2 deaths in total (Code Girl stage 4: a Beam at x 3568 and a
Firewall brute bash at x 2780), 0 softlock candidates, 0 errors.

## Deaths

| Run | Time | Where | Cause |
|-----|------|-------|-------|
| Stage 3, bro | 8 s | x 1377, y 308 | Fell into the pit at the start of the crumble bridge. The bot stopped on the crumbling tiles to fight a Mini Virus at the entrance and the tile it stood on fell away (a tile falls 26 frames after you step on it). Bot-side, but the virus placed right at the bridge entrance invites it. See `s3_pit_death_crumble_bridge.png` (the player is already below the screen). |
| Stage 4, girl | 63 s | x 2806, y 208 (arena 2) | Firewall brute bash during arena 2, where up to 3 enemies (brute plus two managers) were attacking at once in this run. |

## The specific QA concerns

### Stage 1 pit at x 1712-1760

A single 48 px pit at the foot of a ramp. The probe (`--probe --stage 1`) tries real jumps:

| Jump | Code Bro | Code Girl |
|------|----------|-----------|
| Standing jump, hold Z | crosses | crosses |
| Standing jump, tap Z | falls in | crosses |
| Walk 40 px then jump, hold Z | crosses | crosses |
| Run 100 px / sprint, hold Z | crosses | crosses |
| Run 100 px then jump, tap Z | crosses | crosses |
| Dash then jump | crosses | crosses |

So the pit is fair: Code Bro needs a held jump or any run-up, and a standing tap jump
(about 40 px of travel) falls short. The measured jump distances on flat ground are: Bro
standing hold 50 px, standing tap 40 px, run 68 px, dash jump 201 px; Girl 65, 47, 113 and
216 px. The bot jumped it in every run (screenshots `s1_pit_jump_bro.png`, `s1_pit_jump_girl.png`).
A standing hold jump for Bro (50 px for a 48 px pit) is a tight margin.

### Stage 2 pit (x 592-928, 336 px) and stage 4 pit (x 656-960, 304 px)

Both are only crossable with the two moving platforms: the probe finds no plain jump that
crosses (all 7 modes fall in, both heroes). The bot crossed both in every run, including
the 24 extra runs. Geometry (platforms are 48 px wide, period 260 frames):

| Pit | Hop | Gap between edges over a cycle |
|-----|-----|--------------------------------|
| Stage 2 | ground to platform 1 (H, x 552-680) | -64 to 64 px (overlaps the lip) |
| Stage 2 | platform 1 to platform 2 (H, x 728-856) | 90 to 166 px |
| Stage 2 | platform 2 to far ground | 48 to 176 px |
| Stage 4 | ground to platform 1 (V, rises 0-90 px, x fixed) | -16 px |
| Stage 4 | platform 1 to platform 2 (H, x 760-888) | 48 to 176 px, platform 1 up to 90 px higher |
| Stage 4 | platform 2 to far ground | 48 to 176 px |

Finding: on stage 2 the middle hop never gets closer than 90 px. Code Bro's run jump travels
about 68 px, so Bro needs a dash jump (about 200 px) or sprint there. Code Girl's run jump
(113 px) is enough. The bot used dash jumps here. This is not signposted: Priya's tutorial
mentions dash and dash strike, not dash jumps. Worth a hint, or a smaller gap for Bro.
Screenshots: `s2_platform_hop_bro.png`, `s2_platform_hop_girl.png`, `s4_platform_hop_bro.png`.

In the early baseline the bot fell in these pits. That was the bot: with no jump logic it
could not cross them. The 8 stage 2/4 runs here and 12 more with other seeds all crossed.

### Stage 3 Firewall brute "near x 2395"

Not reproduced. The only Firewall brute placed in the map of stage 3 is at x 3192, y 144,
on the ledge above the slope that follows the checkpoint, and the bot walked up, fought and
killed it (the brute left the ledge by itself and was hit at x 3228). The other brutes in
stage 3 are arena spawns (arena 1 wave 1, arena 2 wave 2), they spawn at the screen edge on the
floor and were killed in all runs. Arena 1 of stage 3 runs from x 1856 to 2176 and the camera
lock keeps the player at x 2168 until the wave is dead, which may be what the baseline saw as
"stuck near 2395". No softlock candidate was recorded in any stage 3 run (4 seeds, both
heroes, plus boss-only runs).

## Other findings

1. **Stage 3 crumble bridge entrance.** A Mini Virus stands at the start of the 20-tile bridge
   (x 1376-1696). Standing still on crumble tiles kills you. Low priority, a design nudge.
2. **Stragglers outside a camera lock.** On stage 1 arena 2, map-placed managers (x 2350-2660)
   were still awake behind the locked camera (lock starts at x 2720). The player cannot reach
   them, they can still throw memos in. They do not block the arena clear, but a first version of
   the bot chased them forever, so a human could waste time the same way. Not fixed, only noted.
3. **Arena 2 of stage 4 is the dangerous spot.** Up to 3 enemies attack at once (brute plus
   managers). Both deaths in the extra seeds and one of the two here happen on stage 4,
   and Code Girl dips to 12-15 HP in the N.E.X.U.S. fight, while Code Bro never goes below 68.
4. **Boss pacing.** Chad, RACK-9000 and SPAGHETTI.EXE die in 11-17 s with the bot taking
   little damage (it also uses the HOTFIX special the moment it can). N.E.X.U.S. takes 44-59 s.
   Treat this as a floor; humans will be slower.
5. **Arena clear times** grow with the stage (14-17 s on stage 1, 26-41 s on stage 4), which is
   the intended ramp.

## Limits of this run

- Seed 1 only for the tables; seeds 2-4 only as pass/fail summaries.
- Pit probe teleports to a run-up point on the ground, so hero-specific behaviour on the
  approach (slopes, momentum from the previous screen) is not covered.
- Boss attack patterns were not checked for fairness, only that the fights end.
- Moving-platform and crumble logic in the bot mirrors `objects.js`. If those change, rerun
  the probe and the stage 2 and 4 runs first.
- Not covered: menus, pause, game over and ending screens, audio, gamepad, resize.

## Screenshots

| File | Shows |
|------|-------|
| `s1_pit_jump_bro.png`, `s1_pit_jump_girl.png` | Jump over the stage 1 pit |
| `s1_arena1_start.png` | Stage 1 arena 1 start |
| `s1_boss_chad_start.png` | Chad fight starts |
| `s2_platform_hop_bro.png`, `s2_platform_hop_girl.png` | Hop to the first moving platform, stage 2 |
| `s2_boss_rack_start.png` | RACK-9000 fight starts |
| `s3_crumble_bridge_jump.png` | Jump onto the crumble bridge |
| `s3_pit_death_crumble_bridge.png` | The stage 3 death (player below the screen) |
| `s3_arena2_start.png` | Stage 3 arena 2 start |
| `s3_boss_spaghetti_start.png` | SPAGHETTI.EXE fight starts |
| `s4_platform_hop_bro.png` | Hop onto the vertical platform, stage 4 |
| `s4_arena2_start.png` | Stage 4 arena 2 start |
| `s4_death_brute_arena2.png` | Code Girl death at the stage 4 arena 2 brute |
| `s4_boss_nexus_start.png` | N.E.X.U.S. fight starts |
