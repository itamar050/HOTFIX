# Gamer panel, batch 1: beat 'em up veteran

Method: five contact sheets (12 moments each), bot results in `docs/research/qa_run2/`, the move table in `src/player.js`. I cannot play, so hit feel, timing and input latency are unjudged. Everything below is from stills and bot data.

## 1) Combat versus the genre's best

Good: the rank text (HITS GOOD / NICE / CLEAN CODE) reads at a glance, the juggle set (uppercut with jump cancel, dive pogo, back throw) is a real toolkit, and the two-attacker cap is the right instinct.

Missing against SoR2/SoR4 and Shredder's Revenge:
- **Grabs are thin.** The only throw is back+attack, and it does not chain into other enemies or hazards.
- **The chain is one string.** Jab, jab, hook, kick never branches, so a veteran learns it once and stops.
- **No super-armour.** Heavy moves cannot be pushed through, so committing to them has little risk.
- **The special is invisible.** It costs HP that returns on hits, but no sheet shows it being used.
- **Single plane.** Your research calls this deliberate. On screen, surround fights look like a queue walking in from both edges. This is the largest genre gap.

## 2) Enemy variety and arenas

Six types across stages 1-3, but they repeat in the same suits and silhouettes. Stage 2 is mostly managers and glitchbots. No enemy grabs, runs, jumps or shields anyone else.

Arenas are flat floors with enemies entering from both edges. No sheet shows a prop, wall or hazard used during a fight. The bot data says most time is waiting: Code Bro on stage 1 spent 3794 samples with zero attackers and 325 with one. The cap stops swarms, but pressure is light.

## 3) Bosses

- **Chad:** reads clearly, but the bot took zero damage (120 of 120 HP). Either the telegraphs are too easy or the bot is not a fair test.
- **SPAGHETTI.EXE:** a meatball on legs reads as a joke, not a threat. Attack shapes need to be bigger.
- **N.E.X.U.S.:** the best silhouette in the game. But Code Girl ended that fight at 8 of 95 HP, against 68 of 120 for Code Bro. Girl needs a balance check.
- **All four** use the same phase logic (faster below half HP), with no arena change and no desperation move.

## 4) Five changes, ranked

1. **Give each boss one arena-changing move and a desperation move at about 25% HP**, with at least a 1 s punish window. Chad throws a desk you can kick back; Spaghetti drops lanes you must cross; N.E.X.U.S. shrinks the safe space.
2. **Make the chain branch.** Add a second ending with its own launcher, and a dash-into-launcher, so combos are chosen.
3. **Add two enemy types with different reach or timing:** a grabber that pulls you in, and a charger or jumper. Give each stage one signature enemy.
4. **Put one hazard or prop in each arena** (desks and breakables already exist) so the fight uses the space.
5. **Make enemy-on-enemy throws a real tool.** A thrown enemy should knock down the next one, and the back throw should hit the nearest enemy.
