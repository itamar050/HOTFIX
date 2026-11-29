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

## Batch 2: enemies and weapons
New original enemies (Intern Rusher, Cable Tangler, Phishing Mail, Rival Engineer first; later
Patch Panel Bruiser, Ping Pong, Load Balancer, Shredder Cart), tier-2 variants, weapons from
breakables (cable whip, keyboard club, thrown USB stick), throwing enemies into hazards.

## Batch 3: stages
One set piece per stage (stage 2 elevator fight, stage 3 Packet Rush auto-scroll, stage 4
Rollback gauntlet), mid-bosses in stages 2-4, a Bug Bash bonus stage, varied arena beats,
wave composition that escalates by mix rather than count.

## Batch 4: bosses
One gimmick each, punish window >= 1 s, phases that change behaviour, a desperation move at ~25%
HP; per-boss changes from `levels_enemies_bosses.md`; N.E.X.U.S. third "root access" beat.

## Batch 5: scoring and wrap-up
Stage rank and tally bonuses (no damage, max combo), difficulty/assist, release build.

## Team process (every batch)
Developers (agents) own separate files and work in isolated git worktrees; I merge and
review. Testers run the playtest harness (errors, softlocks, every stage/boss reachable).
A gamer panel (casual player, genre veteran, speedrunner, newcomer) reviews recordings and
gives feedback that feeds the next batch. A release build ships after each batch.
