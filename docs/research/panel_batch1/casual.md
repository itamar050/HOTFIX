# Casual player feedback, batch 1

Persona: casual player, 20 minutes after work. Judged from the contact sheets and bot results only, so I can't feel the timing or the warning sound.

## 1) First impression

Stages 1 and 2 read well at a glance: I can spot my red-jacket hero, the health bar top-left and the bright "HITS" pops. Stages 3 and 4 are harder. In stage 3 the binary rain sits right behind the purple Glitchbots and Firewalls, and they blend in. Stage 4 is dark red with dark enemies, and I can't always tell a foe from the background. The red warning flash doesn't show in still frames, so I can't judge it.

## 2) What looks fun

- The hit counters ("4 HITS GOOD", "16 HITS CLEAN CODE!", "20 HIT COMBO!") are bright and rewarding.
- The speech-bubble jokes ("WORKS ON MY MACHINE.", "UGH. A REGRESSION.") made me smile.
- Boss intros have a portrait, a name and a health bar, so I know my goal.
- Each stage looks different: office, server racks, cloud, then the red core.

## 3) What would confuse or frustrate me

- "OC" and "HOTFIX!" appear with no explanation. I wouldn't know the special costs health, or that I can win it back.
- Boss health bars sit at the bottom edge, far from where I'm looking.
- The bot's Code Girl dropped to 8 of 95 HP in the stage 4 boss fight (`docs/research/qa_run2/s4_girl.json`). I would lose that fight and blame the game. The bot is stronger than a person, so a real player would likely be lower.
- The stage 1 Chad intro dialogue is long and holds up the start.
- Enemies that blend into busy backgrounds feel like unfair hits, even when they aren't.

## 4) The 5 changes I'd want most

1. Give enemies in stages 3 and 4 a bright outline or tint so they stand out from the purple and red backgrounds.
2. Show a one-line tip the first time the HOTFIX special or the OC tag appears, for example "HOTFIX: spend the bar, win health back by landing hits."
3. Move the boss health bar up under the top HUD, next to my own bar.
4. Give the N.E.X.U.S. fight a heal drop or checkpoint after phase 1, so I'm never under 10 HP with no way out.
5. Add a "!" marker above each enemy's head for its attack, not only a screen flash, so the warning reads at a glance.
