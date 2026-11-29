# QA baseline: HOTFIX! Nexus Meltdown (web build)

Status: PARTIAL. Stage 1 menus and combat were tested. Stages 2-4 and all four bosses were NOT
finished. The autoplay runs for stages 1-4 were still going when this report was written.
No game files were changed. Nothing was committed or pushed.

Method: headless Chromium via Playwright, real keyboard input, 1000x720 viewport (canvas
scales to 3x). Console errors and page errors were collected on every page.

## 1. What works

- Boot, title, hero select (both heroes), story intro with ESC skip, stage card, stage 1 start.
  No console or page errors in any run.
- Locked stage in Stage Select does not activate on confirm.
- Options screen (music/SFX bars, difficulty toggle) and Controls screen render.
- Stage 1 intro dialog and the Priya NPC dialog (7 lines) both run. They block movement until
  dismissed, which is by design.
- Stage 1 arenas start: the camera locks and waves spawn (screenshot `s1_arena.png`).
- Stage 2 "SERVER FARM" and stage 3 "THE CLOUD" load and start.

Screenshots in `docs/research/qa_shots/`:
- `title.png`: title, logo, cast, menu. The logo and menu overlap the window art a little.
- `options.png`, `options_hard.png`, `controls.png`: options and controls screens.
- `s1_arena.png`: stage 1 arena fight, HUD and combo text.
- `story_1.png`, `story_2.png`: story dialog.
- `s1_dialog_*.png`, `s2_dialog_*.png`, `s3_dialog_*.png`: stage dialog frames.
- `s1_end.png`, `s2_end.png`: stage ends (stage 2 is a game over).
- `s3_arena.png`: stage 3 arena.

Not reliable: `hero_select.png` and `stage_select_locked.png` were not verified. The shot
names did not match their contents during the run, so do not cite them.

## 2. Bugs and rough spots

Confirmed:
- **Attacks do not turn you to face enemies.** Facing changes only from held direction
  (`player.js`, `face = dx`). An enemy behind you can only be hit by holding back with attack.
  Arena waves surround you, so this is a real problem. Repro: stage 1 arena 1, walk right,
  attack a bot that is behind you. The attacks whiff while your HP drops.
- **Console:** no errors or warnings in any run so far.
- **HUD overlap (minor):** the bit counter "000" sits under the score and touches the coin
  icon (`s1_arena.png`).

Not confirmed (my bot could not clear these, so check by hand):
- Stage 2: the bot fell into pits near x 650-700 and lost all lives. The bot does not jump
  gaps, so this may be bot-only. Check whether the gap is jumpable.
- Stage 3: the bot got stuck near x 2395 with one Firewall brute (on a ledge) left. Probably
  the bot, but a Firewall that is unreachable would be a softlock. Check by hand.
- Stage 1: a three-tile pit at x 1712-1760 kills a walker. It should be jumpable with a run.

Test-harness notes (not game bugs): teleporting the player into a solid tile makes them fall
through the floor. This happened when I placed the player at x 2950 on stage 3.

## 3. Feel notes (observed)

- Stage 1, arena 1 with 8 enemies on screen at once: a bot that stands and attacks loses about
  80 HP in roughly 2 seconds. Enemies are fast to reach, and the bot cannot turn quickly.
- Jump: holding Z gives a peak of about 57 px. A tap gives about 26 px. The tap height is
  tuned for short hops.
- Priya's NPC dialog fires as soon as you walk into her zone and blocks movement until all 7
  lines are dismissed. Expect players to skip it with mashing.

## 4. Move set as observed

| Input | Result observed |
|-------|-----------------|
| X, 4 presses, no hit | jab1 each time: the chain does not continue without a hit (as the README says) |
| Up + X | uppercut (`upper`), leaves the ground |
| Down + X | low kick (`cjab`) |
| Down + X, Down + X | sweep (not run as a separate test; the code path is `cjab` then `sweep` on hit) |
| Z tap / hold | tap about 26 px, hold about 57 px peak |
| Shift | dash (state `dash`, inv frames) |
| Attack while sprinting or dashing | dash strike (`dashAtk`) |
| X in air | air kick (`air`) |
| Down + X in air | dive kick (`dive`) |
| C with full meter | HOTFIX special (state `special`, meter drops to 0, about 39 inv frames) |
| C with empty meter | HOTFIX special, costs 10 HP (120 to 110) |
| Walk into enemy | grab (`grab`); X knee, back + X throw (not separately verified) |

## Not done

- Stages 2, 3 and 4, and bosses Chad, RACK-9000, SPAGHETTI.EXE and N.E.X.U.S., need a full
  pass. The bot runs in progress were not finished. The bot has no jump logic, so these runs
  mostly show where it got stuck.
- Pause menu, tally, game over, continue and ending screens were not screenshotted.

## Addendum: late autoplay results (bot, real key input, no jumps unless stuck)

- Stage 1 OPEN OFFICE: game over at x 1759 (pit at x 1712-1760), 9 KOs, max combo 11. Not jump-tested.
- Stage 3 THE CLOUD: game over in the arena at x 3832 (lock on, 1 enemy left), 21 KOs, max combo 10, 9694 frames. Boss not reached. Cause of death not inspected.
- Stage 2 SERVER FARM and stage 4 THE CORE: game over by pit falls near x 650-720.
- No console or page errors in any run.
