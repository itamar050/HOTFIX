# Beat 'em up combat mechanics: research for HOTFIX! Nexus Meltdown

Scope: mechanics and design principles only. Nothing here proposes copying any game's
characters, names, art, music or levels.

## How reliable is this report

Research was done with web search on 2026-11-29. Page fetching was blocked for most hosts
(segaretro.org, fandom, speeddemosarchive, gamedeveloper.com and others did not resolve), so
everything below rests on search-result excerpts. Rules of thumb:

- **[S]** = stated in a search result I read (source in the list at the end).
- **[G]** = general genre knowledge (widely known, not verified by a source in this session).
- **[T]** = a tuning suggestion from a blog or from me, to be playtested, not a canonical number.

Honest gap: no source I could reach gave exact frame data for the classics (hitstop frames,
startup, damage ratios). Where a number is not sourced I say so. Do not treat any [T] number
as "what the classic game does".

---

## 1. Movement

**Depth lane.** Classic brawlers use a shallow plane: the character walks left/right and
up/down within a band, and the two axes are not equal. Attacks only connect when the attacker
and target are at roughly the same depth.
- A developer discussion states it directly: the player can only interact with objects at
  approximately the same depth, and a *separation delta* (a tolerance window) fits brawlers
  better than named lanes [S: Unity forum thread].
- Hitboxes get an explicit depth extent. A thin depth box "won't collide unless entities are
  perfectly aligned", and over-precise collision "feels finicky and unfair" in a brawler [S: Chronocrash].
- Hit/collision boxes are anchored at the feet/shadow, not the full sprite height [S: Unity thread].
- One 2D brawler's team iterated hit detection several times to control both attack length
  *and* attack depth-width separately [S: Wulverblade note in the same search].
- A discrete 3-plane variant exists (a fighting-game-style hybrid with shoulder-button plane
  switching), and its sequel later dropped it for free vertical movement [S: Guardian Heroes results].
- [T] Practical rule: depth tolerance about 1/4 to 1/3 of the character's sprite height for
  jabs, a little wider for sweeps and specials; draw the shadow so the player can read depth.

**Run / dash.** Double-tap forward runs; run attacks and "blitz" attacks come from it. SoR4's
Blitz is forward-forward + attack [S: fandom wiki excerpt]. Captain Commando-style games use
a double-tap dash as an escape tool [S]. 

**Jump.** Jumps in classic brawlers are committal arcs with air attacks (flying kick, a
drop/dive attack). SoR4: press attack mid-air for a drop attack, press again for an air kick
finisher if the drop attack connected [S].

## 2. Combo chains, launchers, knockdowns, juggles, wall bounces, OTG

- **Chains.** A 3-4 hit string of weak hits ending in a knockdown finisher is the foundation.
  Final Fight's feel comes from its simplicity: "satisfying to just walk forward and pummel
  enemies" [S]. Attacks queued a few frames early still connect (input buffering); a TAS
  analysis shows a jab landing when pressed 2 frames before a hit connects [S: TASVideos].
- **Hit-confirm chain.** Chain continues only if the hit connected (HOTFIX already does this).
- **Launchers/juggles (SoR4).** Enemies bounce off the screen edge back into play as juggle
  fodder instead of disappearing [S]. Combo counting continues while hits land inside a delay [S].
- **Anti-infinite rules (very useful, concrete) [S: fandom wiki excerpt]:**
  - wall bounces: max 3 per combo;
  - off-the-ground (OTG) lifts: only once per combo;
  - ground bounces: no cap in the wiki's description;
  - a hit counter cap of about 8 hits in a juggle, with the counters reset when the enemy
    returns to neutral (gets up);
  - patches later "removed infinite stun-lock" and fixed a back-attack infinite [S: patch notes].
  Lesson: give every juggle resource a per-combo budget that resets when the enemy recovers.
- **Knockdown.** A knockdown is a hit that makes the enemy fall; throws can be "slams" that
  can't be recovered from; some blocks remove the knockdown or the damage [S: SoR2 FAQ excerpt].
- **Variable combos instead of fixed strings.** River City Girls has no scripted strings; you
  chain unlocked moves in your own order and can build aerial juggles from them [S].

## 3. Grabs and throws

- Final Fight family: a grabbed enemy can be hit with grab attacks or thrown; a thrown enemy
  that hits another enemy damages it too (throw into crowds) [S].
- Holding a direction while attacking turns a strike into a throw [S].
- Grab throws give brief invulnerability: you cannot be interrupted or damaged during the
  animation, and other enemies can't hurt you while you throw [S: beginner guides].
- Grab attacks (knees, headbutts) are a safe damage tool, so enemies need counters: break-free
  timers, or non-grabbable states for big enemies [G].
- Co-op throw (SoR4 1.08 update): hold the pick-up button to grab your partner and fling
  them; the airborne player then presses a button for a unique follow-up attack. Reviewers found
  the aerial version hard to execute and the ground one workable [S].

## 4. Defensive specials, recoverable health, blitz, back attacks, jump attacks

- **Health-cost special.** The "mega crash" style move drains part of the player's health, hits
  everything around you and gives brief invincibility [S: Final Fight and SoR2/SoR4 results].
- **Recoverable health (SoR4).** Special-move cost is temporary: lost health returns in spurts as
  you land hits, but taking a hit loses it for good [S]. This turns the special from a pure
  penalty into a risk/reward move: use it aggressively and keep attacking.
- **Directional vs neutral special.** The neutral special has brief invincibility; the directional
  offensive one doesn't (SoR4) [S]. Two specials with different risk profiles.
- **Stars (SoR4).** Screen-clearing special that does not cost health; you start with one star
  and pick up more [S]. Sources conflict on exact health interaction for star moves [S].
- **Back attack.** A move triggered when an enemy is behind you (SoR4 lists "Back Attack" as a
  system) [S, details not found]. [G] Sold as crowd-control: a quick cheap hit that clears the rear.
- **Jump attacks / dive kicks.** Aerial normal, drop attack, and combo extension from the air [S].
- **Taunt as resource (Shredder's Revenge).** A slow taunt fills super meter; some players
  found a taunt-then-super loop too strong [S]. Lesson: if a risk-free action fills a meter, cap it.

## 5. Hit feel

- **Hitstop.** Freeze both attacker and target, not just the target; freezing only the enemy
  looks like a hiccup [S: blog]. Suggested 4-8 frames for normal hits [T: one blog, not a standard].
  Capcom-arcade hitstop is shared across their brawlers; hit multiple enemies and *you* eat the
  hitstop once per enemy while each enemy only gets it once, which can let enemies recover and
  counter [S: Speed Demos Archive result]. SoR4 patches reduced hitstop on some specials and
  allowed specials to interrupt hit freeze [S].
- **Flash.** White flash on the hit frame, back about 2 frames later [S: blog] [T].
- **Knockback / reactions.** Scale reaction to attack direction, strength and target size/weight;
  mega-cat checklist: knockback, jitter, sprite flicker, particles at hit point, shake stronger
  than a miss [S].
- **Screen shake.** Reserve it for heavy hits and kills; shaking on every hit gets tuned out [S].
- **Stack small effects.** hitstop + flash + knockback beat seven poorly tuned effects [S].
- **Wake-up invincibility.** No source found stating it for the classics (a prototype page said
  two bosses lacked it, implying normal characters have it) [S, weak]. [G] Standard practice:
  brief invulnerability while falling/getting up, so downed enemies can't be re-hit forever.
- **Combo scaling for fairness.** SoR4 raised combo damage via patches and removed
  stun-lock [S]; no formula found.

## 6. Weapons, pickups, breakables

- Breakables (barrels, trash cans) hold weapons (pipes, swords, knives) and food [S: Final Fight].
- Weapons have limited uses and vanish if you're disarmed too often or leave the area [S].
- Thrown weapons via a button combo [S].
- Food restores health; health bars are shown for both player and enemy [S].
- Other games add firearms, thrown rocks/explosives, vehicles/rideable mechs [S: C&D, Captain Commando].
- Extra lives: SoR4 gives them only from score milestones (no 1UP items) [S]; classic arcade
  games usually also hide them in breakables [G].

## 7. Crowd control and enemy fairness

- **Attack tokens.** The established design is "attack ticketing": enemies request a reservation
  to attack and wait/reposition until granted; each attack type can have its own budget, so a
  heavy attack is gated to one enemy while weak ones continue; a pool of about two melee tokens
  scored by distance, line of sight and wait time is a typical implementation [S]. Called "unit
  slotting" in trope terms [S]. I found no source documenting the classics' exact implementation.
- **Readable telegraphs.** Windup, flash, sound before hit; enemies should hesitate before
  attacking [S: itch devlog on fair AI] [G].
- **Surround without gang-up.** Enemies spread to both sides but only one or two commit [S].
- **Off-screen spawns.** Enemies walk in from the screen edge in waves with the camera locked
  until the wave dies [G; HOTFIX already does this].

## 8. Score, combo counters, ranks, lives, difficulty, co-op

- SoR4: longer combo gives a higher score multiplier; hitting already dead enemies raises the hit
  count but gives no score [S]. Score milestones give extra lives; lifetime score unlocks modes
  and retro characters, though reviewers found the system opaque [S].
- Difficulty: 5 levels in story mode; lives depend on difficulty; Arcade mode (limited lives,
  restart from the beginning) and Boss Rush (1 life) exist; "assist" after failing offers extra
  lives/stars at a big score penalty [S].
- Co-op: friendly fire as a toggle [S, uncertain]; partner throws; Shredder's Revenge team
  attacks (sandwich, tubular spin, homerun swing) and a team taunt high-five that boosts meter [S].
  Some team attacks need synced timing and are hard to pull off [S].

## 9. Modern innovations

- **SoR4:** recoverable health specials, juggle budgets, wall bounces, co-op throws, survival modes [S].
- **Shredder's Revenge:** 3 character-unique supers (super, super dive, super flying) costing a meter
  level; slide attack ("MVP") and a dodge; team attacks; taunt meter [S].
- **River City Girls / Scott Pilgrim / Castle Crashers / Guardian Heroes:** XP and money to level
  up and buy moves at dojos/shops, some moves granted by level; stats (Defense, Speed, Willpower in
  Scott Pilgrim) carry across levels; grinding can be required, which reviewers disliked [S].
  Guardian Heroes spends XP between stages on chosen stats [S].
- **Pain points to avoid:** inconsistent combo strings or weapon tosses [S], difficulty spikes in
  enemy variety [S], opaque score systems [S], free meter loops [S].

---

## What HOTFIX already has (from README.md, src/player.js, src/enemies.js, src/world.js)

- 4-hit chain that continues only on a hit; low jab into a sweep (trip); uppercut juggle with jump cancel;
  air kick; dive kick that pogoes; dash strike; stomps.
- Walk-in grab (not for shielded Firewalls unless reeling), knee, back+attack throw into friends.
- HOTFIX special: costs a focus meter or 10 HP (needs HP > 15), 50 invincibility frames, 110 px radius
  blast of 16 damage.
- Dash with 10 i-frames and a cooldown; coyote time, jump buffer, variable jump height.
- Per-attack hitstop, screen shake on heavy hits, hit sparks, combo counter that multiplies score up to x4
  (resets after 110 frames idle or on being hit), ranks text, 1UP at 50,000 points, 1UP items.
- Enemy hit reactions: hurt, knockdown with bounce, juggles; enemies are untouchable while down or getting up.
- Breakables with random drops (coffee, energy drink, patch, 1UP, bits).
- Arena camera locks with waves (types and sides L/R/T), per-enemy atkCd, a Bot windup telegraph.
- Platforming: this is a side-scroller *platformer hybrid*, not a depth-lane brawler. There is no depth axis;
  enemies and the player share one plane with tile collision. This is a deliberate identity: do not
  add a depth lane (see recommendation 15).
- Weapons: none. Recoverable health: no (special HP is lost permanently). Token system: only a partial
  version (see below). Back attack, wall bounce, juggle budgets, co-op: not present.

---

## Recommendations for HOTFIX

Status key: **NEW** = not in the game, **IMPROVE** = exists, should be extended, **THERE** = already present, keep.
Priority: P1 do first, P2 next, P3 later.

| # | Mechanic | Status | Pri |
|---|----------|--------|-----|
| 1 | Recoverable-health special | NEW | P1 |
| 2 | Attack-token system for enemy aggression | IMPROVE | P1 |
| 3 | Juggle budgets (per-combo) | NEW | P1 |
| 4 | Hitstop on both sides, scaled by hit weight, plus white flash | IMPROVE | P1 |
| 5 | Telegraph rules for all enemies | IMPROVE | P1 |
| 6 | Combo multiplier and "dead enemy hits give no score" | IMPROVE | P2 |
| 7 | Pickable/throwable weapons from breakables | NEW | P2 |
| 8 | Grab attack variety plus break-free | IMPROVE | P2 |
| 9 | Back attack | NEW | P2 |
| 10 | Wall/edge bounce for knocked-down enemies | NEW | P2 |
| 11 | Special variants (neutral vs directional) | NEW | P2 |
| 12 | Co-op: partner throw, team attack, friendly fire toggle | NEW | P3 |
| 13 | Meta progression: unlockable moves/XP between stages | NEW | P3 |
| 14 | Score ranks per stage and difficulty-tied lives | IMPROVE | P3 |
| 15 | Wide depth-tolerance hit rule for the *platformer* plane | IMPROVE | P3 |

### 1. Recoverable-health special (NEW, P1)
How: HOTFIX special costs 10 HP, but mark that HP as "owed" (shown as a pale segment on the bar).
Each landed hit returns a few points of it; any damage taken turns the remaining owed HP into
real loss. Why: SoR4's design makes the special a risk/reward tool and removes the "never use it
at low health" feeling. Today the 10 HP cost is permanent and blocked at HP <= 15. Keep the focus
meter path free of cost.

### 2. Attack tokens (IMPROVE, P1)
How: world holds N tokens (1 for melee at start, 2 later, 1 extra for ranged). An enemy that
wants to enter windup must request one; grant by distance and waiting time; return the token when
its attack ends, it is hurt, or it dies. Today only the Bot checks `crowd(w) === 0` and Brutes/
Managers use their own `atkCd` timers, so several enemies can wind up at once. Why: the one
fairness rule all sources agree on [S: attack ticketing]. Rough number [T]: 2 simultaneous
melee attackers on Normal, 3 on Hard.

### 3. Juggle budgets (NEW, P1)
How: per-enemy counters reset on getting up: max 1 uppercut lift, max 3 bounces, cap of about 8 air hits,
then the enemy falls out of the combo. Why: uppercut + jump cancel is already a juggle tool; the
sourced SoR4 rules show how to stop infinites cheaply [S]. Also stops "kill everything with one loop".

### 4. Hit feel pass (IMPROVE, P1)
How: apply hitstop to the attacker and the target, scale hitstop by weight (jab 2-3 f, hook 4, kick/
launcher 6, kill 10), add a 2-frame white flash on hit, shake only on heavy hits and kills
(HOTFIX mostly does this already, `hitstop` per attack and `heavy` shake). Add: multi-hit special gets
one freeze, not one per enemy (avoids the "hitstop per enemy" stall noted in sources [S]). Numbers are [T].

### 5. Telegraph rules (IMPROVE, P1)
How: one standard windup length (about 18-24 f) and a visible flash/sound for every enemy attack,
shorter only for weak enemies; a wake-up grace of about 20 f after spawning. Bot has `telegraph`; make Manager,
Drone and Brute match, and give bosses two-step telegraphs. Why: fairness from readable attacks [S].

### 6. Score and combo multiplier rules (IMPROVE, P2)
How: HOTFIX already has x1..x4 by combo. Add: hits on dying enemies give combo count but no
score (SoR4 rule [S]); a combo timeout that scales down with difficulty; stage-end tally bonus for no-damage and
max combo; per-stage rank letter. Extra life thresholds stay.

### 7. Weapons from breakables (NEW, P2)
How: new pickup class `Weapon` (e.g. rolled-up network cable as a whip, mechanical keyboard as a club,
USB stick as a thrown dart): 5-8 uses, gets attack data like a normal `ATK` entry, throw with
special+direction, disappears on leaving the arena. Breakables already exist and drop pickups, so
the plumbing is small. Why: weapons and thrown items are in every classic [S]. Theme fits office/server.

### 8. Grab variety and break-free (IMPROVE, P2)
How: besides knee and throw add a grab headbutt/slam; add a break-free chance for tough enemies (the
`held` state already times out at 110 f; make it shorter on elites); throw hits other enemies (exists)
with a bonus damage; give brief invulnerability during the throw (SoR2 guides [S]; HOTFIX has none noted).

### 9. Back attack (NEW, P2)
How: attack pressed with an enemy directly behind you (within about 24 px, other direction) does a fast kick
behind with a short knockback; no chain. Why: crowd control for the platform plane where enemies
enter from both sides [S: listed in SoR4 systems; details [G]].

### 10. Edge/wall bounce (NEW, P2)
How: a knocked-down enemy that hits the camera lock edge or a solid wall bounces back once and can
be juggled again, budget 3 per combo (rule 3). Arenas already clamp the camera, so the walls exist [S].

### 11. Two special variants (NEW, P2)
How: neutral special = current invincible blast (health cost, recoverable per #1). Forward+special =
dash-slash with no i-frames, cheaper, one-hit launch. Why: different risk profile is how SoR4
differentiates [S]. Alternatively, keep one special but add a meter-only super.

### 12. Co-op features (NEW, P3)
Only if a 2P mode is planned. Partner throw plus follow-up, a team taunt/high-five that adds meter,
friendly fire off by default [S]. Keep it out of scope until the base game has 2P at all.

### 13. Progression (NEW, P3)
How: stage-end XP/bits to unlock a move per stage (e.g. low sweep, back attack, air combo extension), not stat
grinds. Why: River City Girls and others gate moves by level/shops; reviewers disliked required grinding [S].
HOTFIX already collects bits; spend them in a between-stage shop.

### 14. Difficulty and lives (IMPROVE, P3)
HOTFIX has difficulty in options and a `dmgMult`. Tie lives and continues to difficulty (SoR4 does [S]),
add an assist option after repeated failures with a score penalty [S].

### 15. Depth tolerance (IMPROVE, P3, only if the identity changes)
HOTFIX is a side-scroller platformer on one plane, so a depth lane is not needed. What does apply is the
*tolerance* idea: give attack boxes a forgiving vertical extent (`Math.abs(p.y - this.y) < 18` for Bot,
`< 24` for Brute are already tolerance windows) and keep enemy vertical checks in one shared helper so
tuning is in one place. Introducing a true 8-way lane would be a different game; do not do it as a polish item.

---

## Suggested order
1 (recoverable special), 2 (tokens), 3 (juggle budgets), 4 and 5 (feel + telegraphs) fit in one
sprint and need little new art. 7, 8, 9 and 10 come next. 12 to 15 only after the core feels right.

## Sources

Search-result content (pages could not be fetched; blocked hosts noted above):
- https://segaretro.org/Streets_of_Rage_4/Systems
- https://segaretro.org/Sor4
- https://streetsofrage.fandom.com/wiki/File:Maniac.png (wiki excerpt on juggle limits)
- https://www.pcgamer.com/streets-of-rage-4-is-a-retro-revival-done-right
- https://pushsquare.com/news/2020/04/guide_streets_of_rage_4_-_tips_and_tricks_for_beginners
- https://primagames.com/tips/streets-rage-4-beginners-tips
- https://www.nintendolife.com/news/2023/03/streets-of-rage-4-gets-a-massive-update-here-are-the-patch-notes
- https://www.nintendolife.com/news/2020/09/huge_streets_of_rage_4_patch_adds_almost_80_updates_to_the_game
- https://gematsu.com/2023/03/streets-of-rage-4-update-now-available-adds-custom-survival-mode-co-op-attacks-and-over-300-improvements
- https://www.co-optimus.com/article/17229/free-streets-of-rage-4-update-adds-co-op-moves-custom-survival-mode-and-more.html
- https://www.trueachievements.com/game/Streets-of-Rage-2/walkthrough/2
- https://gopherproxy.meulie.net/tilde.pink/0/~bencollver/gamefaqs/text/pc/streets-of-rage-2/streets-of-rage-2-faqs-16911.txt (SoR2 FAQ, excerpt only)
- https://new.tcrf.net/Proto:Streets_of_Rage_2_(Genesis)
- https://kb.speeddemosarchive.com/Final_Fight/Basics (hitstop excerpt)
- https://tasvideos.org/5276S (Final Fight hit delay / early input)
- https://capcom.fandom.com/wiki/Final_Fight
- https://www.hardcoregaming101.net/final-fight/
- https://www.hardcoregaming101.net/captain-commando/
- https://www.hardcoregaming101.net/cadillacs-dinosaurs/
- https://gamedeveloper.com/production/retro-game-of-the-day-the-punisher-arcade-
- https://www.wikipedia.org/wiki/Captain_Commando
- https://tvtropes.org/pmwiki/pmwiki.php/YMMV/TeenageMutantNinjaTurtlesShreddersRevenge
- https://awkwardmixture.blogspot.com/2023/09/shredders-revenge-special-attacks-and.html
- https://wccftech.com/tmnt-shredders-revenge-beginners-action-tips-guide/
- https://www.co-optimus.com/review/2439/tmnt-shredder-s-revenge-co-op-review.html
- https://www.theouterhaven.net/2022/06/teenage-mutant-ninja-turtles-shredders-revenge-move-list
- https://www.ludo.guide/guide/teenage-mutant-ninja-turtles-shredders-revenge/basic-moves-5
- https://www.pcgamer.com/uk/river-city-girls-review (via search: primagames, gameinformer, nintendowire River City Girls reviews)
- https://primagames.com/gaming/river-city-girls-review-girl-power
- https://www.gameinformer.com/review/river-city-girls/river-city-girls-review-trading-punches
- https://wccftech.com/review/scott-pilgrim-vs-the-world-the-game-complete-edition/
- https://www.pcgamer.com/scott-pilgrim-vs-the-world-the-game-review
- https://giantbomb.com/wiki/Games/Guardian_Heroes
- https://www.hardcoregaming101.net/guardian-heroes/
- https://discussions.unity.com/t/2d-beat-em-up/658033.md
- https://www.chronocrash.com/forum/threads/hit-boxes-in-beat-em-ups.7099/latest
- https://www.gamedeveloper.com/design/designing-great-hitboxes-for-a-2d-beat--em-up-with-swords-and-shields
- https://code.tutsplus.com/battle-circle-ai-let-your-player-feel-like-theyre-fighting-lots-of-enemies--gamedev-13535t
- https://www.strayspark.studio/blog/attack-token-system-ue5-group-combat-that-feels-fair
- https://lghts.itch.io/iron-reclamation/devlog/1092177/making-combat-feel-good-fair-readable-and-responsive-ai
- https://www.tvtropes.org/pmwiki/pmwiki.php/Main/MookChivalry
- https://megacatstudios.com/blogs/game-development/mega-cat-developer-juice-guide-v1-0-08-23-17
- https://gdquest.com/library/juicy_attack
- https://forum.godotengine.org/t/game-feel-checklist-for-godot-4-hit-stop-trauma-shake-coyote-time-and-more/145340
