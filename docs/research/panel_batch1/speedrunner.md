# Speedrunner panel, batch 1

Judged from the code (`src/player.js`, `src/world.js`, `src/scenes.js`), the QA bot data in
`docs/research/qa_run2/` (I assume run2 is post-batch-1: it has `attackerHist`, and the cap of 2 matches
`Tokens.MAX`), `qa_harness_run1.md`, and the stage 1 contact sheet. The bot has frame-perfect input,
so its times are a floor, not a target.

## 1) Movement and skill expression
- The real tech is the dash jump: about 200 px for Bro (68 px for a run jump), 216 px for Girl. Dash can
  cancel into a jump and into a dash strike. The dive bounce is the second tech.
- Missing: attacks cannot be cancelled into movement (only chains and the uppercut jump-cancel), so a
  whiff costs the full recovery. No wall jump, no crouch or slide tech, one air dash per air time.
- The ceiling is low: the best play is "fight every enemy in order". Routing choices are few.

## 2) Pace
- Stage 4 arena 1 takes 36-43 s for two waves. The 2-attacker cap and the windups make the fight serial.
- N.E.X.U.S. takes 44-57 s, about 3x SPAGHETTI.EXE (16 s). Code Girl dropped to 8 HP in one seed-1 boss run.
- The bot skips dialog, so the data cannot show what intros and boss outros cost. Time them with a human.
- Camera locks hold you until the wave is dead. Missing one enemy means fighting it at the lock edge.

## 3) Suspected exploits (from code, not yet played)
- Stomp (`player.js` ~line 163) and dive hits both set `airDash` and `airAtk` back to true. A glitch bot
  takes 4 stomps (5 damage each, 16 HP), so a bot you can bounce on is a free air-mobility refresh.
- Grab knees each call `registerHit(4)`, throws call `registerHit(2)`, and a thrown enemy hitting another
  calls `registerHit(8)`. Each one adds combo. A grabbed enemy cannot fight back, and grab is allowed in
  windup, so it frees an attack token too.
- Special: 16 damage to everything within 110 px, +1 combo and about 160 points per enemy, 50 invulnerable
  frames, no cooldown. Its HP cost is "owed" and comes back 1 HP per hit, so spamming it on a crowd is nearly free.
- The juggle cap (8 air hits) forces the enemy down, but the hits still score and still add combo.

## 4) Scoring and ranks
- Max combo is worth 200 per count on the tally (40 combo = 8000). The time bonus is 20 per second, capped at
  6000. One extra combo count is worth 10 seconds of time, so the score rewards milking over moving on.
- The ranks (GOOD, NICE, CLEAN CODE, 10X ENGINEER, LEGENDARY) are only HUD text on combo count. There is no
  stage grade, no par time, and no reason to replay a stage. The hi-score is one number across all stages.
- The 110-frame combo timer is generous and only breaks on damage.

## 5) The five changes I want most, ranked
1. Stage grade (S/A/B) on the tally from time, max combo and damage taken, with a par time per stage
   (bot clears: stage 1 about 70 s, stage 3 about 95 s, stage 4 about 135 s).
2. Make time matter: 60+ points per second under par, not 20.
3. Stomp and dive refresh air dash and air attack once per airtime, not on every hit.
4. Count grab knees, throws and special hits once per target per grab or burst.
5. Special: a short cooldown, or no owed refund on crowds. Then cut N.E.X.U.S.'s long phase and stage 4 arena 1 to under 30 s.
