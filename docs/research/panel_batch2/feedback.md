# Gamer panel, batch 2 (v1.4.0)

Method: 6 contact sheets (stills only) and QA bot JSON, `docs/research/qa_run3/` vs `qa_run2/`. The bot has perfect input and no jump logic, so its numbers are a rough signal. Feel, timing and audio are unjudged. Par times are from `src/scenes.js` (90, 95, 120, 170).

## Casual player

Batch-1 asks:
1. Enemies stand out in stages 3-4: partly. Firewalls and Virus Blobs read better; the rim light is hard to see in stills.
2. Tip for special and OC: yes ("METER FULL! C = HOTFIX", "OC = OVERCLOCK"). The "HOTFIX!" label still does not say the health is owed.
3. Boss bar at the top: yes, directly under my own bar.
4. Heal after N.E.X.U.S. phase 1: partly. Girl's bot minimum rose from 8 to 12, but the fight got longer, and I see no heal in the stills.
5. "!" over windups: partly. The icon exists, but at 320x224 it is a tiny yellow box that reads like an "A".

New: the TIP label clips the top border of its box in several frames, which looks unfinished.

Top 3 asks:
1. A visible N.E.X.U.S. heal (pickup or "RECOVERING" beat).
2. Fix the stage 4 arena 2 death (see Veteran).
3. A larger "!" with a shape cue, and clean TIP boxes.

## Beat 'em up veteran

Batch-1 asks:
1. Arena-changing and desperation move per boss: no (batch 4).
2. Branching chain: no. Jab-jab-hook-kick is unchanged.
3. Two new enemies: yes. Intern Rusher (telegraphed charge) and Cable Tangler (ground cable, reel-in). The cable is a clear line in stills; the Intern's red silhouette is a strong telegraph.
4. Hazard or prop per arena: no.
5. Enemy-into-enemy throws: partly, not verifiable in stills.

Data: Chad still takes 0 damage in the bot (120/120 HP, both runs). N.E.X.U.S. got longer, against the batch-2 plan's "shorter fight": Bro 44.6 s to 50.3 s, Girl 57.4 s to 63.5 s. Girl's minimum is 12 HP. Spaghetti.EXE is unchanged at 16 s.

New regression: in run 3, Bro and Girl both died in stage 4 arena 2 at x about 2700-2800, to a Brute hit, at about 70 s. Run 2 had no such death. Both heroes at the same spot suggests a real spike. Check the Brute turn logic.

Top 3 asks:
1. One arena-changing or desperation move per boss, starting with N.E.X.U.S.
2. Cut N.E.X.U.S. phase 2 to 40 s or less for the bot.
3. Give Chad a real punish window the bot can hit.

## Speedrunner

Batch-1 asks:
1. Stage grade with par: yes. The tally shows S to D and a grade bonus.
2. Time worth 60+ points per second: not verified in code this round.
3. Stomp and dive refresh once per airtime: not verified. I did not re-read `src/player.js`.
4. Grab and throw hits count once per target: not verified, same reason.
5. Special cooldown and no refund on crowds: not verified from data.

Pace: Bro clears stage 1 in 68.5 s (par 90) and stage 2 in 73 s (par 95). Stage 3 is 107 s against par 120, and stage 4 is 139 s against par 170. Pars at stages 3 and 4 are 13 to 31 s looser than the bot, so the grade gives no reason to replay.

Top 3 asks:
1. Tighten stage 3 and 4 par to about bot time plus 10%.
2. Show the grade on stage select so replays have a target.
3. Confirm the refund and stomp fixes in the QA report.

## Newcomer

Batch-1 asks:
1. In-stage tips for low kick, drop-through, special: yes (LOW ENEMY sweep tip, DOWN+JUMP tip). Grab and owed health are still unexplained in game.
2. Larger HUD text: no. Still the 5x7 font.
3. Reduce flash and shake: yes in code (Options). Not visible in stills.
4. Shape cues and contrast: partly. Telegraphs have the "!" icon. I could not judge stage 4 red-on-red text from stills.
5. Difficulty explained on Options: not seen.

Top 3 asks:
1. A short "owed HP" tip when the special first fills, and a grab tip.
2. Fix TIP box clipping and raise its text contrast.
3. Confirm the pause menu lists Controls, not only the title menu.

## Caveats

Stills and bot data only, one seed per run, no jump logic in the bot. Treat the stage 4 death as a regression to check, not as proof of unfairness.

## Panel consensus

1. Fix N.E.X.U.S.: a visible Code Girl heal, and a shorter phase 2 (the bot fight got longer; Girl ended at 12 HP). Casual, veteran, speedrunner.
2. Investigate the stage 4 arena 2 Brute death, which hit both heroes at the same spot and is new since run 2. Casual, newcomer, veteran.
3. One arena-changing or desperation move per boss, and a Chad punish window the bot can damage. Veteran, speedrunner.
4. Tighten stage 3 and 4 par to about bot time plus 10%, and show the grade on stage select. Speedrunner.
5. Make the "!" warning and TIP boxes readable at phone scale, and explain owed HOTFIX health and grab in game. Casual, newcomer.
