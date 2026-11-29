# Gamer panel, batch 1: beat 'em up veteran

Method: five contact sheets (12 moments each), the bot results in `docs/research/qa_run2/`, the move table in `src/player.js`, and the research notes. I cannot play, so I cannot judge hit feel, timing or input latency. Everything below is from stills and bot data.

## 1) Combat versus the genre's best

Good: the rank text (HITS GOOD / NICE / CLEAN CODE) reads at a glance, the juggle set (uppercut with jump cancel, dive pogo, back throw) is a real toolkit, and the two-attacker cap is the right instinct.

Missing against SoR2/SoR4 and Shredder's Revenge:
- **Grabs are thin.** The only throw is back+attack, and it does not chain into other enemies or hazards, so grabs are not a tool you build a combo around.
- **The chain is one string.** Jab, jab, hook, kick never branches. A veteran learns it once and stops. Give the chain a second ending (e.g. jab, jab, uppercut) or a launcher into a dash.
- **No super-armour.** Heavy attacks are not interruptible, so there is no reason to commit to a heavy move mid-fight.
- **The special is invisible in play.** It costs HP and returns on hits, but no sheet shows it being used.
- **Single plane.** Your research calls this deliberate. The effect on screen is that surround fights look like a queue walking in from the edges. This is the largest gap against the genre.

## 2) Enemy variety and arenas

Six types across stages 1-3, but they repeat in the same suits and silhouettes. Stage 2 is mostly managers and glitchbots. No enemy grabs, runs, jumps or shields anyone else.

Arenas are two locks per stage with 2-3 waves, which is fine in length. But every arena is a flat floor with enemies entering from both edges, and no sheet shows a prop, wall or hazard used during a fight.

The bot data says most time is spent waiting: for Code Bro on stage 1, the attacker histogram is 3794 samples at zero attackers versus 325 at one. The cap prevents swarms, but pressure is light, so fights are long walks.

## 3) Bosses

- **Chad:** reads clearly, but the bot took zero damage (minimum HP 120 of 120). Either his telegraphs are too easy, or the bot is not a fair test. Check it with a human.
- **SPAGHETTI.EXE:** the meatball on legs reads as a joke rather than a threat. Its attack shapes need to be bigger and clearer.
- **N.E.X.U.S.:** the best silhouette in the game. The eye, orbiting projectiles and pink beam all read. But Code Girl ended that fight at 8 of 95 HP, and Code Bro at 68 of 120. Girl's version needs a balance check.
- **All four:** the same phase logic (faster below half HP). No arena change and no desperation move.

## 4) The five changes I would want most, ranked

1. **Give each boss one arena-changing move and a desperation move at about 25% HP**, with at least a 1 s punish window. Chad throws a desk you can kick back; Spaghetti drops lanes you must cross; N.E.X.U.S. shrinks the safe space.
2. **Make the chain branch.** Add a second ending with its own knockdown or launcher, and a dash-into-launcher, so combos are chosen, not memorised.
3. **Add two enemy types with different reach or timing:** a grabber that pulls you in and a charger or jumper. Give each stage one signature enemy that appears in its arenas.
4. **Put one hazard or prop in each arena** (the desks and breakables already exist) so the fight uses the space.
5. **Make enemy-on-enemy throws a real tool.** A thrown enemy should hit and knock down the next enemy, and the back throw should strike the nearest one.
