# Newcomer panel feedback: batch 1

Judged from README, src/input.js, scenes.js, stage1.js, the contact sheets and the run2 bot JSON. Not played live.

## 1. Could I learn to play from what the game shows me?

Partly. Stage 1 Priya's three lines name Z, X, C and Shift and the Up+X uppercut, and the stage card repeats them. That is a good start.

Not shown in game: Down+X (low kick, sweep), grab and throw, dive kick, Down+Jump drop-through, and what the HOTFIX "owed" health means. Those are only on the Controls screen (title menu) or in the README. Pause does not offer Controls, so I would never find them mid-stage.

Unlabelled: the blue bar under my health, the white "HOTFIX!" bar, the X3 lives counter, and the HITS / NICE / CLEAN CODE ranks. I could guess, but I would not know.

## 2. Readability and accessibility

- HUD and menu text is a 5x7 pixel font at 320x224. On a phone it will be very small. The Controls screen has 16 rows at 11 px spacing and is hard to read at all.
- stage4 "ROOT ACCESS DENIED" is red text on a red-brown background. Stage 4 backdrops and the red telegraph flash are close in colour.
- Telegraphs (red flash plus a sound) are colour-only for the enemy wind-up. Shapes or an icon would help colour-blind players.
- Stage 4 frames show full-screen white flashes and shake. There is no option to reduce flashing.
- The Options difficulty toggle does not say what it changes.

## 3. Where I would get stuck or quit

- Stage 1 pit near x 1712-1760: a bot died there earlier. I could not test the jump by hand, so this is a check item.
- Priya's dialog blocks movement until all three lines are read or skipped.
- Stage 4 Code Girl run (bot): the lowest HP was 8 of 120. That is a spike worth playtesting. The bot has no jump logic, so the clears across all runs say little about human difficulty.
- Stage 4 boss: eye projectile rings plus drones in a dark room. I would not know which hit to dodge.

## 4. Top 5 changes, ranked

1. In-stage tips the first time a move is available or used: Down+X, grab, drop-through, and HOTFIX debt. Add Controls to pause.
2. Larger HUD and menu text, or a text-size option. Label the blue and white meters once.
3. Reduce flash and shake option (off by default for a player who asks, or at least a visible toggle).
4. Contrast and shape cues: red telegraphs need a shape or icon too, and the stage 4 red-on-red text needs an outline.
5. Explain difficulty on the Options screen, and playtest the stage 4 Code Girl HP dip to 8.
