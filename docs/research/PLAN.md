# HOTFIX web game: polish plan

Sources: `mechanics.md`, `levels_enemies_bosses.md`, `qa_baseline.md` (all in this folder).
Reference: the "Top 30 greatest beat 'em ups" canon. We copy principles, never content.
The game stays a single-plane platformer/brawler hybrid (no depth lane).

## Batch 1: fair, readable, punchy combat (now)
- **Auto-face on attack** toward an enemy right behind you (QA bug).
- **Attack tokens:** max 2 enemies winding up/attacking at once, all types; max 5 alive per wave.
- **Uniform telegraphs:** every enemy attack has a windup flash + warn sound; hits of 12+ damage
  need a 30-40 frame windup; short spawn grace (no attacking for ~40 frames after spawning).
- **Hit feel:** hitstop scaled by hit weight (light/heavy/finisher), attacker and target both
  freeze, 2-frame white flash, shake only on heavy hits and kills, one freeze per multi-hit special.
- **Juggle budget:** per combo max 1 OTG lift, 3 bounces, ~8 air hits; resets when the enemy lands/gets up.
- **Recoverable special:** the HOTFIX special's health cost becomes "owed" health that returns as
  you land hits and is lost if you get hit.
- **Small fixes:** HUD bit counter overlap; shorter/skippable stage 1 NPC dialog; check the
  pits and the stage 3 ledge flagged by QA.
- **Playtest harness** (tools/playtest.js): a bot that walks, jumps, fights; stage/boss skip;
  console error capture; screenshots and GIFs; used by testers and the gamer panel every batch.

## Batch 1 result (v1.3.0)
All 8 stage runs and 4 boss runs cleared by the QA bot, max 2 attackers, no errors. Gamer panel
feedback: `panel_batch1/` (casual, veteran, speedrunner, newcomer).

## Batch 2: readability, exploits and scoring, first new enemies (from the panel)
- **Readability/onboarding** (casual + newcomer): a "!" icon over an enemy's head during its
  windup (shape, not only colour); first-time tips (low kick/sweep, grab, drop-through, the
  owed-health special); Controls in the pause menu; boss HP bar at the top next to the
  player's; outlines on red-on-red text; enemies stand out on the stage 3-4 backgrounds;
  options: reduce flash/shake, explain difficulty.
- **Exploits and scoring** (speedrunner): stomp/dive refresh air moves once per airtime only;
  grab knees/throws/enemy-into-enemy count combo once per target; the special's owed refund
  only from hits after the special (not from the special's own burst) plus a short cooldown;
  stage grade S/A/B/C on the tally from time vs par, max combo and damage taken; time bonus
  rebalanced so moving fast beats milking.
- **Enemies** (veteran + research): Intern Rusher (charger) and Cable Tangler (grabber);
  thrown enemies knock down the enemies they hit.
- **Balance:** Code Girl on stage 4 (bot ended at 8 HP), a heal/checkpoint between N.E.X.U.S.
  phases.

## Batch 2b: weapons
Weapons from breakables (cable whip, keyboard club, thrown USB stick), tier-2 enemy variants,
throwing enemies into hazards, remaining new enemies.

## Batch 2 result (v1.4.0)
QA run 3: all stage and boss runs clear, no errors, max 2 attackers; stage 4 costs the bot a life
to a Brute (interrupted Brutes attack again after a bug fix). Panel round 2: `panel_batch2/feedback.md`.
Its consensus moved bosses ahead of stage set pieces.

## Batch 3 (done = v1.5.0): bosses + panel fixes
Result: QA run 4, all 8 stage runs clear, 0 errors; boss fights for the bot: Chad ~9-10 s,
RACK ~12 s, SPAGHETTI ~16-19 s, N.E.X.U.S. ~39-42 s (was 50-63 s). Fixed a telegraph flag that
stayed stuck on SPAGHETTI/N.E.X.U.S.; floating texts no longer print on top of each other.
Open: stage 4 arena 2 still costs the bot a life to a Brute bash.

- **Bosses** (bosses.js, one developer): per boss one arena-changing move + a desperation move
  at ~25% HP with a >= 1 s punish window; Chad gets a punish window a careful bot can use and a
  reason to fear him; N.E.X.U.S.: shorter (bot fight grew to 50-63 s in v1.4.0; aim 35-45 s),
  fairer for Code Girl (min HP 12), visible heal between phases.
- **Panel fixes** (scenes.js/world.js HUD/enemies.js drawing, another developer): par times
  for stages 3-4 tightened toward bot time +10-25%; best grade per stage on stage select;
  "!" icon and TIP banner readable at small window sizes; in-game explanation of grab.

## Batch 4: stages (moved after bosses)
One set piece per stage (stage 2 elevator fight, stage 3 Packet Rush auto-scroll, stage 4
Rollback gauntlet), mid-bosses in stages 2-4, a Bug Bash bonus stage, varied arena beats,
wave composition that escalates by mix rather than count.

## Batch 4b: boss notes (now in batch 3)
Veteran panel: an arena-changing move per boss + desperation move, Chad too easy.
One gimmick each, punish window >= 1 s, phases that change behaviour, a desperation move at ~25%
HP; per-boss changes from `levels_enemies_bosses.md`; N.E.X.U.S. third "root access" beat.

## Batch 5: scoring and wrap-up
Stage rank and tally bonuses (no damage, max combo), difficulty/assist, release build.

## Team process (every batch)
Developers (agents) own separate files and work in isolated git worktrees; I merge and
review. Testers run the playtest harness (errors, softlocks, every stage/boss reachable).
A gamer panel (casual player, genre veteran, speedrunner, newcomer) reviews recordings and
gives feedback that feeds the next batch. A release build ships after each batch.
