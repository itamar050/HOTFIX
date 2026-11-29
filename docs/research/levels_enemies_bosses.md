# HOTFIX! Nexus Meltdown: levels, enemies and bosses research

Date: 2026-11-29. Scope: design principles from classic and modern beat 'em ups, mapped to our
web game (index.html + src/*.js, 320x224). We learn principles only; nothing here proposes copying
any game's characters, names, art, music or levels. All new enemies and bosses below are original.

Evidence note (honest): WebFetch was blocked for every host tried (patreon, jiggeh, medium,
wikipedia: DNS not allowed in this session), so everything below rests on WebSearch result
excerpts. Search gave solid material on pacing theory, enemy roles, boss telegraph/phase theory,
and several concrete facts (screen caps, stage counts, playtimes). It gave little on per-stage
set pieces of specific games. Where a point comes from my own genre knowledge and not from a
fetched source, it is tagged **(genre knowledge)**. Source-backed points carry a `[S#]` tag
that maps to the Sources list at the end. Treat specific numbers tagged genre knowledge as
rules of thumb, not measurements.

---

## 0. What HOTFIX has today (read from the code)

Important framing: HOTFIX is a **single-plane, tile-based platformer-brawler hybrid** (no up/down
depth lane like Streets of Rage). Enemies are positioned left/right only, `crowd()` spacing
exists, one-way platforms, slopes, hazards, springs, lifts, fans, crumbling blocks. This changes
which classic lessons apply (see section 5).

### Stages (src/levels/stage1-4.js, 16 px tiles)
| Stage | Theme | Length | Arenas (camera locks) | Terrain gimmicks | Notes |
|---|---|---|---|---|---|
| 1 Open Office | office | ~11.9 screens (3808 px) | 2: waves of 2 + 2-3 | desks (one-way), ramps, pit, breakables | NPC tutorial (Priya), 1 checkpoint |
| 2 Server Farm | servers | ~13.0 screens | 2: 2 waves each | hover pallets, wires (hazard), springs, fans, vertical lift | Drones introduced |
| 3 The Cloud | cloud | ~14.2 screens | 2: 2 and 3 waves | boost pads, big hill, crumbling bridge, spring routes | Firewall brute introduced |
| 4 The Core | core | ~11.3 screens | 2: 3 and 2 waves | plasma vents, lifts, fans, crumbling ledges | everything at once |

- Each stage = 8-9 chunks: start (NPC/pickups), 1-3 platforming/gimmick chunks, arena 1, gimmick
  chunk, checkpoint (K), arena 2, pre-boss refill, boss arena. Pattern is identical in all 4
  stages (predictable rhythm: platform, fight, platform, fight, boss).
- Arenas: 2 per stage, 2-3 waves, 2-4 enemies per wave (e.g. `['bot:L','bot:R']`), enemies
  spawn from L/R or drop from top (`:T`) with optional delay. Total arena enemies per stage
  roughly 8-16. Enemies also pre-placed in the open chunks (g = glitchbot, b = blob,
  m = manager, d = drone, f = firewall).
- No mid-boss, no bonus stage, no auto-scroll/vehicle section, no environmental kill, no
  enemy palette-swap tiers (one stat line per type).
- Pickups: coffee/energy/patch/1UP, breakables (B). Checkpoint K, one per stage.

### Enemies (src/enemies.js)
| Type | HP | Role today |
|---|---|---|
| GLITCHBOT (bot) | 16 | basic brawler, windup then punch |
| VIRUS BLOB | 9 (mini 4) | hopping contact damage, splits, not grabbable; answer: low kick/sweep |
| MIDDLE MANAGER | 26 | keeps distance, throws memos (arc projectile, 6 dmg), shoves/bash (9 dmg) when close |
| SEC-DRONE | 10 | flying, aims, fires lasers; stompable |
| FIREWALL BRUTE | 42 | frontal shield; bash 12 dmg after 30-frame windup (telegraph flash); vulnerable in `recover` (55 frames); counter: uppercut/dive/back attack/break-guard |

HP ratio bot : manager : brute = 1 : 1.6 : 2.6. A solid base roster. Gaps versus the genre:
no grabber, no charger/runner, no weapon user, no jumper/acrobat, no swarm, no kamikaze, no
support/buffer, no "tier-up" variants.

### Bosses (src/bosses.js; shared `Boss` base with stun budget of 3 hits then counter + 24 frame
invulnerability, arena clamp, explosion death)
| Boss | HP | Moves (state names) | Phase logic |
|---|---|---|---|
| CHAD (stage 1) | 170 | jab, charge (dazed after), buzz, slam (jump+land), summon | `fast` at <50% HP; summons add once at <50% |
| RACK-9000 (stage 2) | 230 | move, cable, drives, laser then overheat (punish) | `fast` at <50% HP (shorter windups) |
| SPAGHETTI.EXE (stage 3) | 250 | hovering orbs, stab, dip then tangled (punish), summon | summons at 66% and 33%, `fast` at <50% |
| N.E.X.U.S. (stage 4) | 300 | ring, beams, minions, shield open/close, rage | phase 2 at 50% with `rage` transition |

HP climbs 170/230/250/300: reasonable. Good: every boss already has a telegraph (red flash,
SFX `warn`) and a punish window (dazed, overheat, tangled, shield open). Weakness: the pattern is
mostly "same moves, faster after 50%", little arena interaction.

---

## A. Level design and pacing

### A1. Findings

1. **Micro vs macro pacing.** Pacing is split into micro (one screen/encounter: how many
   enemies of which type spawn) and macro (peaks, valleys and lulls across the whole level). [S1][S7][S8]
   Practical meaning: each stage needs distinct peaks and valleys; "samey fights repeated with no
   discernable peaks or valleys" is named as the core failing of tedious brawlers. [S3]
2. **"+1 enemy each encounter" is a trap.** Linear escalation by adding one more enemy becomes
   obvious; vary with tougher fights, new enemy types, and lulls. [S3][S8]
3. **Keep play areas small.** Unless there is a reason for large play spaces, keep them small so
   enemies do not spend long gaps crossing the screen, which kills pace. [S1] (HOTFIX arenas are
   20 tiles = one screen wide, which fits this.)
4. **Screen enemy caps shape design.** Arcade Final Fight put many enemies on screen at once, the
   SNES port capped at about three. [S1][S9] Streets of Rage 4's team capped on-screen enemies at
   five on easy/normal/hard so each encounter is memorable and learnable on replay. [S14] Their
   Guard Crush programmer: the AI, movesets and "the rhythm of how we place and configure those
   encounters" are what make the game; they iterated heavily on where/when enemies appear. [S14][S15]
5. **Health pickup placement is level design.** Dotemu singled out chicken/apple placement as one
   of the most important parts of level design because it shapes how players manage health. [S14]
6. **Bonus rounds are breathers and memorable moments.** Final Fight's car-smashing bonus (after
   stage 2 or around there; sources disagree) is cited as one of its most memorable moments and a
   break from normal levels. [S9][S29] A Final Fight bonus also had enemies jumping onto the
   player while riding up a building frame (set piece with a different verb). [S29]
7. **Mini-boss mid-stage, bigger boss at the end** is a standard rhythm (Castle Crashers:
   mini bosses midway, harder boss at the end, boss rush before the final fight). [S26] Streets of
   Rage 2 lists a mid-boss and boss per stage across eight stages; lift/elevator sections appear in
   stage 4 and 7, and stage 8 opens with a lift where earlier bosses return. [S28]
8. **Variety by verb change.** Turtles in Time has a time-travel framing to vary stages, and
   short auto-scroller/vehicle sections ("Sewer Surfin'") with a mini-boss and boss to keep a short
   level from going stale. Shredder's Revenge: 16 stages, 13 standard, 2 auto-scrollers, final stage
   two fights. [S22] Battletoads is the cautionary tale: vehicle levels (Turbo Tunnel) became the
   legend and the difficulty cliff, so a verb change is memorable but must be tuned. [S27]
9. **Run length.** Streets of Rage 4 about 3 hours on average (2h56 main story per
   HowLongToBeat). [S25] Streets of Rage 2 about 1.5-2 hours casually, speedruns in the high 20
   minutes. [S25] Castle Crashers and Scott Pilgrim roughly similar short campaigns, and both rely
   on replay with different characters/levelling (a stated drawback when bosses need level
   grinding). [S26][S22]
10. **Difficulty curve.** Bosses get "increasingly unfair" late in Final Fight (long invulnerability,
    half-bar hits), a cautionary example. [S9] Streets of Rage 4 and Shredder's Revenge keep early
    stages as tutorials and push difficulty via enemy mixes and hazards; reviewers say regular
    enemies and hazards threaten more than bosses on normal in Shredder's Revenge. [S22]
11. **Checkpoints / lives.** Genre-knowledge: arcade brawlers use continues + lives with no
    checkpoints; modern ones use stage restart or checkpoint per stage. HOTFIX's single K per stage
    is a fair middle. **(genre knowledge)**

### A2. Principles distilled for HOTFIX

- **Stage length target: 3 to 5 minutes per stage**, 4 stages + 4 bosses = a 20 to 30 minute full
  run (the Streets of Rage 2 speedrun-vs-casual band [S25]). Current stages are ~12-14 screens, which is in
  band; do not lengthen, add density and variety instead. **(genre knowledge for the 3-5 min figure)**
- **3 to 4 "beats" per stage**, each with a different job: teach, test, twist, climax. Currently
  all four stages use the same beat order; break the template.
- **Encounter size:** on-screen cap of 3 attackers + up to 2 ambient (projectile/flying). Wave
  size 2-4, never more than 5 alive. [S14] Use rest valleys of 8-10 s between waves with pickups.
- **Escalate by changing composition, not count:** wave 1 = single type (teach), wave 2 = pair
  that conflicts (forces tool switching), wave 3 = pressure + support (a ranged or buffer enemy
  behind a front-liner). [S3][S5]
- **One set piece per stage** whose verb differs from "walk right and fight".
- **Mid-boss in stages 2-4**, a recycled/elite enemy (cheap to make), sometimes two at once in
  stage 4 (the Castle Crashers/SoR2 "bosses return" idea, but with our own characters). [S26][S28]
- **Bonus stage:** a 30-45 s "destroy the object" interlude (break equipment on a timer). The
  car-break bonus is the template idea: a scored, risk-free, funny stage. [S9][S29]

### A3. Environmental design toolbox (generic, adapt to the office/tech theme)
- Hazards: moving (conveyor, rolling chairs, ceiling-mounted lasers) vs static spikes (exists as `^`).
- Environmental kill: throwing an enemy into a hazard (shredder, plasma vent) for instant defeat
  plus a score bonus. We already have throw; hazards only hurt the player at the moment.
  **(genre knowledge)**
- Moving platform / auto-scroll sections: lift, conveyor corridor, packet train. We have lifts and
  pallets for the platform verb; an auto-scroll segment is missing.
- Traps with telegraph: falling floor tiles (we have crumbling blocks), delayed floor lasers,
  fire-alarm sprinkler/flood.
- Breakables with weapons/pickups (exists: B). Weapons pickups (stapler, keyboard) are missing.

---

## B. Enemy design

### B1. Findings

1. **Standard archetype set** (community list of a beat 'em up roster): standard brawler (weak to
   medium, attacks in groups), heavy hitter that knocks down, knife-carrying stalker charging
   straight at the player, jumping-attack ninja, bomb thrower. [S2-search][S5] The level design
   book's combat roster: grunt, squad, leader, tank, swarm; tank = high HP, slower, larger. [S5]
2. **Each type should force a different tool.** Tank can't be attacked from the front, so go
   behind it or grab it; ranged enemies force target priority; grenadiers at the back force
   pushing through or clearing others first. Combined, they ask for increasingly complex
   decisions. Each type should move by its own tactics so players adopt different strategies. [S6][S5]
3. **Streets of Rage 4 roster logic (counterplay by design):**
   - Galsia-like fodder: lowest HP, passive, can carry weapons; short combo finishes. [S10][S11]
   - Donovan-like: knocks you out of the air with an uppercut ("no fly zone") and carries
     weapons. [S11]
   - Signal-like: charges in and throws you, flow breaker, but has **no anti-air**, so jump attacks
     beat it. [S11]
   - Electra/Nora-like whip users: medium range; punish after the whip animation. [S11]
   - Big Ben-like heavy: subtypes with distinct tells (leans back before a charge, crouches before
     a leap/belly flop), appears as mid-boss then recycles as regular enemy. [S13]
   - Eagle-like: mid-range, counters jumps with a kick, blocks a lot. [S10]
   Principle: **every enemy has one answer and one weakness**; the tools are anti-air,
   low/ground, back attack, throw, grab, interrupt.
4. **Telegraph must precede the hit.** Wind-up should be loud and visible (color, particles,
   sound); lethal attacks 0.5 to 1.5 s of tell in action games. [S17] HOTFIX Brute is 30 frames
   (0.5 s), Manager 18 frames (0.3 s), so we are at the low end: fine for light hits, too short
   for 12 dmg hits.
5. **Complaint list (what players hate in regular enemies):**
   - fast knife/bottle closers that beeline to you [S23]
   - shielded enemies that cannot be broken by normal attacks [S23]
   - hitbox mismatch with the lane and stun-lock chains (too many stun moves) [S23][S22]
   - the same enemy groups repeated [S23]
   - enemies that suddenly gain new annoying attacks mid-game [S23]
   - aerial enemies (called out as the one unfun part of Shredder's Revenge) [S22]
   - getting up from knockdown into an unavoidable hit ("wake-up cheese") [S24]
   - grapplers whose grab is hard to escape (forum anecdote) [S2-search]
6. **Variant escalation:** the common practice is palette swaps with modest stat/behavior changes
   (colour-coded, weapon-carrying ordinaries are easy to tell apart per Shredder's Revenge
   reviews). [S22] Later-stage reuse with added moves (Big Ben as mid-boss then regular). [S13]
   Rules of thumb **(genre knowledge)**: tier-2 = +50% HP, one new move or shorter windup, never
   more than two tiers per stage.
7. **On-screen counts:** 3 attackers is the readable range for a small screen; cap at five. [S1][S14]
   Enemy "attack token" (only 1-2 allowed to attack at once) is not documented in our sources but
   is the standard solution. **(genre knowledge)** HOTFIX has `crowd()` and `atkCd` but no
   explicit token.

### B2. Mapping archetypes to HOTFIX (exists / gap)

| Classic archetype | Role / forced tool | HOTFIX status |
|---|---|---|
| Basic grunt | combo practice, crowd filler | EXISTS: Glitchbot |
| Grabber/thrower | punishes standing still, forces spacing/jump | GAP |
| Runner/charger/knife | forces preemptive defense or stop-and-hit | GAP |
| Weapon user | reach advantage, drops weapon on KO | GAP (no weapon pickups) |
| Ranged thrower/gunner | target priority, close the gap | EXISTS: Manager (throw), Drone (laser) |
| Big heavy | HP check, forces grabs/back attacks | partially: Firewall (shield only, not a heavy hitter) |
| Jumper/acrobat | punishes ground-only tactics, forces anti-air | GAP |
| Shielded/armored | forces break-guard, back attack, grab | EXISTS: Firewall |
| Swarm | forces area attack/low sweep | EXISTS: Virus blob |
| Biker/vehicle | mid-stage set piece, drives through | GAP |
| Robot/mech | mid-boss | GAP |
| Kamikaze | forces kill-at-range or dodge | GAP |
| Support/buffer | target priority | GAP |

---

## C. Boss design

### C1. Findings

1. **Tell, commit, recovery.** Each attack = anticipation (wind-up cue) then recovery that opens
   the counterattack. When a boss telegraphs before committing, there is a window where it cannot
   act, and that window is where the player hurts it. [S16][S17] Without telegraphs, a fight
   becomes memorization or luck. [S18]
2. **Phases change behavior, not just HP.** Phase thresholds of about 70% and 35% are a common
   scheme, later phases add attacks and shorten telegraphs. [S16][S17][S18] Three phases map to
   setup/complication/resolution; phase 1 teaches a skill, later phases ask for a better version;
   a boss with one strong idea gets weaker when stretched into three stages. [S20][S21]
3. **Vulnerability windows ("holds").** A short, safe window to land hits; windows close quickly and
   reopen only after the boss is dealt with. [S19-search][S16] Invulnerability shields are a lever
   to raise difficulty instead of just raising HP. [S17] Armored phases shift the answer from raw
   damage to positioning. [S16]
4. **Minions.** Brawler bosses commonly summon adds at HP thresholds. Example: a Streets of Rage 4
   boss summons a helper at 70% HP, and on harder modes more adds at 50%. [S13][S28-fandom] No
   source discussed whether to clear adds first; design decision: adds should be **weak and few**
   so the boss fight stays the focus (our summons are 2-3 blobs/bots, which is right).
5. **Loved examples and why:** Streets of Rage 2's Abadede is cited as the fight with drama. [S24]
   Reviewers of Shredder's Revenge find bosses on normal "slightly disappointing in complexity and
   difficulty", easy if you dodge; stage hazards and adds are the actual threat. [S22] Turtles in
   Time's final Shredder fight is called easy since he staggers easily; Krang's stage called "the
   cheapest" (a boss fight perceived as cheap). [S22]
6. **Hated patterns:** boss moves that take half to three quarters of the life bar in one hit,
   exaggerated invulnerability times, unblockable wake-up hits. [S9][S24]
7. **Length guidelines (rule of thumb)**: 45 to 90 s for stage bosses, 90 to 150 s for the final
   boss; roughly 12 to 20 player hits on a mid-boss. **(genre knowledge)** HOTFIX: 170-300 HP with
   player combo damage of roughly 4-8 per hit gives about 25-45 hits per boss; fine, but verify with
   a timer in a playtest.
8. **Boss + arena interplay:** hazards and adds that run on the stage (fire barrels, lasers) keep
   the boss from becoming a duel in an empty box. Shredder's Revenge reviewers say hazards
   threaten more than bosses. [S22]
9. **Boss rush / returning bosses before the final fight** is a recognized pacing device. [S26][S28]

### C2. Principles for HOTFIX bosses
- Every boss: **1 signature gimmick** that teaches a stage skill (Chad = baiting charge into wall,
  Rack = cables/overheat, Spaghetti = tangled dip, Nexus = shield open).
- Three-beat structure per boss: P1 (teach, 100-66%), P2 (add a modifier, 66-33%), P3 (desperation,
  <33%), but only where a boss has enough ideas (Chad and Rack can stay at 2 phases).
- Phase changes should be **visible and brief invulnerable** (not long). Keep the existing
  `inv=24` after the stun-budget counter but cap phase-change invulnerability at 60 frames with a
  banner.
- Punish window >= 1.0 s after each big move; telegraph >= 0.5 s for any hit >12 dmg.
- Cap any single boss hit at ~25% of player max HP except for an explicit "desperation" move that
  is well telegraphed and avoidable.

---

## D. Recommendations for HOTFIX

Legend: **exists**, **improvement** (change something existing), **new**.

### D0. Cross-cutting changes (small effort, big payoff)
1. **improvement** Break the identical stage template. Currently each stage is
   start / gimmick / arena / gimmick / K / arena / refill / boss. Vary: stage 2 puts the lift
   set piece between two arenas, stage 3 gets an auto-scroll, stage 4 has a boss-return mini gauntlet.
2. **new** Attack token: allow max 2 enemies in an attack state at the same time (extend
   `crowd()`/`atkCd` logic in `Enemy`); enemies beyond the token circle at ~90 px. Mirrors the
   SoR4 cap logic. [S14]
3. **new** Tier variants via a `tier` argument: spawn `bot:L:0:2` gives +50% HP and a shorter
   windup plus a palette tint. Reuse existing art with `G.Gfx.tinted`.
4. **new** Weapon pickups (stapler, keyboard, fire extinguisher): short-lived, drop from
   breakables or KO'd weapon users. Matches knife/weapon-user archetype. [S2-search][S11]
5. **new** Environmental kill: enemy thrown into hazard `^`, shredder or plasma vent dies
   instantly with bonus score "SHREDDED!" Hazard tiles already exist; enemies currently ignore them.
6. **improvement** Telegraph audit: make 12+ dmg hits have >=30 frame windup + `warn` SFX; keep
   light hits at 18 frames.
7. **new** Bonus stage "BUG BASH": 40 s, break all monitors/servers/printers before time runs out,
   awards a 1UP/patch. Place it between stage 2 and 3 as a breather. [S9][S29]
8. **improvement** Checkpoint balance: keep one K per stage, add a second just before each
   mid-boss in stages 2-4 only on Easy (if difficulty modes ever added).
9. **improvement** Pickup rhythm: always one coffee per arena exit, one patch (full heal) after
   each mid-boss; design the health food drops deliberately. [S14]

### D1. Stage outlines (revised)

Notation: A# = arena, W = wave.

#### Stage 1 - OPEN OFFICE (teach)
Target: 3.5 min, 12 screens.
1. Start + Priya tutorial **(exists)**, coffee **(exists)**.
2. Desk hop section with 2 bots **(exists)**.
3. **A1 (improvement):** W1 = 2 bots, W2 = bot + blob + bot **(exists)**. Add W3 = 1 manager only to
   teach "go to the ranged guy". Keep total at <=7 enemies.
4. Ramp/pit/blob chunk **(exists)**.
5. **Set piece (new): "ALL-HANDS MEETING"**: conveyor-belt of rolling chairs across the floor
   (moving platforms of damage-free but pushing obstacles) or a sprinkler alarm that triggers
   falling ceiling tiles during a mini fight. Verb: dodge terrain while fighting.
6. Checkpoint, managers **(exists)**.
7. **A2 (improvement):** introduce the **Intern Rusher** (new enemy, charger) in W1 alone, then
   mixed with bot in W2, plus manager. [S3][S5]
8. Pre-boss refill **(exists)**.
9. Boss **Chad (exists, improve, see D3)**.
No mid-boss (tutorial stage).
New enemy introduced: **Intern Rusher** (charger).

#### Stage 2 - SERVER FARM (test positioning)
Target: 4 min, 13 screens.
1. Start + Gus **(exists)**, hover pallets over pit **(exists)**.
2. **A1 (exists/improvement):** drones introduced; reduce to W1 = 1 bot + 1 drone (teach
   stomp), W2 as now.
3. Wires, spring, cooling fan chunk **(exists)**.
4. **Set piece (improvement): the lift becomes a timed fight.** Vertical lift (exists) turned into
   an "elevator ride": locked camera, waves drop in from top/bottom of the shaft for 20 s while the
   lift ascends, a classic elevator set piece in SoR-style games. [S28] New: the lift stops when
   all enemies are defeated.
5. **Mid-boss (new): CABLE GUARDIAN** (a **Patch Panel Bruiser**, see enemy list) at the plateau.
6. Checkpoint **(exists)**.
7. **A2:** includes the **Cable Grabber** (new, grabber) with drones and a Firewall-lite
   (a manager+bot mix). Teach: jump on a grabber to avoid the grab.
8. Boss **RACK-9000 (exists, improve)**.
New enemy introduced: **Cable Tangler** (grabber); mid-boss **Patch Panel Bruiser**.

#### Bonus stage - BUG BASH (new) after stage 2.

#### Stage 3 - THE CLOUD (speed + chaos)
Target: 4 min, 13-14 screens.
1. Start + boost pad, big hill **(exists)**.
2. Crumbling bridge **(exists)**.
3. **A1 (exists):** first Firewall in W1 alone. Improvement: the second wave brings **Ping Pong**
   (acrobat, new) to counter players who only attack in front.
4. **Set piece (new): PACKET RUSH auto-scroll** (the stage's subtitle already says Packet Rush):
   a 20-30 s forced-scroll section on a train of data packets with jumpable gaps, thrown drones and
   blobs as ambient threats, ending in a mini fight. Verb: forced movement, similar to the vehicle
   sections of Turtles in Time and Battletoads but short and low difficulty. [S22][S27]
5. **Mid-boss (new): TWO FIREWALLS** (a "double shield") or **Load Balancer** (see enemy list).
6. Checkpoint **(exists)**.
7. **A2 (improvement):** current 3 waves; keep 3 but change composition: W1 bot x2 + Ping Pong,
   W2 Firewall + Load Balancer, W3 drones + Phishing Mail (kamikaze).
8. Boss **SPAGHETTI.EXE (exists, improve)**.
New enemy introduced: **Ping Pong** (acrobat) and **Phishing Mail** (kamikaze).

#### Stage 4 - THE CORE (everything and a rematch)
Target: 4.5 min, 11-12 screens (keep short and dense).
1. Start friendly bot **(exists)**, plasma vents, lifts **(exists)**.
2. **A1 (exists):** uses all enemy types. Improvement: add tiered (tier 2) bots.
3. Fan climb and crumbling ledges **(exists)**.
4. **Set piece (new): "ROLLBACK GAUNTLET"**: a corridor where a rolling "revert" wall of plasma
   advances behind the player (forced movement toward the right while fighting a small enemy
   stream). The boss-rush idea from Castle Crashers/SoR2 stage 8 in our own form: the arena shows
   **echo-bosses** (shadow versions of Chad and Rack as short elite fights). [S26][S28]
5. Checkpoint, springs, mixed squad **(exists)**.
6. **A2:** two Firewalls + Load Balancer + drones **(exists, improve)**; add **Shredder Cart**
   hazard (see enemies).
7. Pre-boss refill, then final boss **N.E.X.U.S. (exists, improve)**.

### D2. New original enemy types (7)

All fit the office/tech satire. Names are original; art can be built from `art.js` bone styles.

| # | Enemy | Role / archetype | Behavior and forced tool | Telegraph | HP | Intro stage |
|---|---|---|---|---|---|---|
| 1 | **INTERN RUSHER** (new) | charger/runner | Sprints in a straight line carrying a stack of paper, 8 dmg; if it misses it crashes into the wall and is stunned. Forces side-step or low kick. | holds coffee up, "URGENT!" text, red flash 20 frames, short audible rev | 10 | 1 |
| 2 | **CABLE TANGLER** (new) | grabber | Lunges a cable at range 30; if it connects, pins the player for 1 s and drains 4 HP; the player mashes to escape. Counter: jump over, uppercut, or hit during windup. | cable coils back 24 frames, spark particles | 18 | 2 |
| 3 | **PATCH PANEL BRUISER** (new, also mid-boss) | big heavy | Slow heavy slam 14 dmg + ground shockwave (jump over); no shield, so it is a pure HP check; can be grabbed only after being stunned. As a mid-boss it adds a ground-cable sweep. | arms raise, 36 frame windup, shockwave ring | 60 | 2 |
| 4 | **PING PONG** (new) | jumper/acrobat | Bounces between screen edges in arcs, dive-kicks from above. Forces anti-air (uppercut). Fragile, ~1 hit to uppercut, not stompable (spiked). | squats and glows before each leap | 14 | 3 |
| 5 | **PHISHING MAIL** (new) | kamikaze/swarm | Envelope with legs that runs at the player and explodes after 2 s (6 dmg area). Kill at range or run; explosion also damages other enemies, rewarding crowd manipulation. | blinking countdown, beeping SFX | 4 | 3 |
| 6 | **LOAD BALANCER** (new) | support/buffer | Stays at the back, emits a pulse every 5 s that gives nearby enemies a speed/shield boost. Forces target priority: dash through the crowd. | glowing ring over its head, linked beams to allies | 22 | 3 |
| 7 | **SHREDDER CART** (new, hazard-enemy) | vehicle/bike analog | A rolling paper-shredder cart that crosses the arena on a fixed row in a straight line; can be jumped, or stopped with a heavy attack; thrown enemies into it die (environmental kill). | alarm light 40 frames before it enters | n/a (indestructible), 10 dmg to anyone | 4 |
| 8 | **RIVAL ENGINEER** (new, weapon user) | weapon user | Carries a keyboard/stapler weapon with reach; drops it on KO so the player can pick it up. Mid-range pokes, forces closing the gap by dash. | weapon raised, tiny glint | 24 | 1-2 (optional) |

Variants: tier-2 palettes for Glitchbot ("GLITCHBOT 2.0": +50% HP, shorter windup), Manager
("DIRECTOR": throws two memos), Firewall ("DMZ": breaks guard after a hit, so shield cycles).

Adjustments to existing enemies:
- **Manager (improvement):** lengthen throw windup to 24 frames and add a "recall meeting" melee only
  when cornered; avoids being just a stat stick.
- **Firewall (improvement):** make shield visibly dim after 3 blocked hits (guard break), a clear
  affordance; 5 sec vulnerability after recover is already generous.
- **Blob (exists):** keep as swarm, never more than 4 alive.
- **Drone (exists):** cap 2 on screen; the "aerial enemies are annoying" complaint in section B1
  applies. [S22]

### D3. Boss improvements

#### CHAD BROCKMAN (stage 1; HP 170; exists)
Current: jab, charge, buzz, slam, summon once at <50%.
- **improvement** Add a **buzzword barrage** (throws 3 slides/"SYNERGY" projectiles in a fan) in P2 to
  create a ranged threat.
- **improvement** Charge ends in a wall bump with a long dazed window (exists: `dazed`); make the
  charge wall-collide animation obvious; reward baiting the charge with 1.5x damage during the
  dazed window.
- **new** At 66% he summons 2 interns ("let's circle back"), at 33% he calls two Intern Rushers
  alongside the existing summon (adds scale with phase). Keep adds weak. [S13]
- **improvement** Cap hit damage; he is the tutorial boss.

#### RACK-9000 (stage 2; HP 230; exists)
Current: cable, drives, laser then overheat.
- **new** Arena hazard: floor vents that light up 40 frames before they burst; paired with the
  cooling theme. Rack's overheat window can be extended if it fires the laser while the player stands
  behind a pillar (movement puzzle).
- **new** Phase 2 (<50%): fan "updraft" that pushes the player toward the cable sweep; the player
  uses the pallet/spring to escape.
- **improvement** Desperation move at <25%: "HOSTILE MIGRATION": it slides to one side and fires 3
  lasers sweeping in sequence (telegraphed 60 frames) followed by a guaranteed overheat; clear
  punish window. [S16][S17]
- **improvement** Summon 2 drones at 50% only (stompable to feed the stomp verb).

#### SPAGHETTI.EXE (stage 3; HP 250; exists)
Current: orbs, stab, dip then tangled, summon at 66% and 33%.
- **improvement** Make the tangled window the core loop: the player must bait the dip by standing on
  the lower platform; reward with +1.5x damage.
- **new** Arena rule: when it is tangled, ceiling "legacy code" falls on one side; forces the
  player to hit from the safe side (positioning shift, per armored-phase idea). [S16]
- **improvement** Summons: keep 2 blobs at 66%; at 33% add a Ping Pong instead of a bot (introduces
  a different tool at the climax).
- **new** Final 20%: "SPAGHETTI RECURSION": shorter cycles, but each cycle still ends in a punish
  window. Do not shorten windows below 1 s. [S17]

#### N.E.X.U.S. (stage 4; HP 300; two phases; exists)
Current: ring, beams, minions, shield open, rage at 50%.
- **improvement** Add a third beat at 25%: "ROOT ACCESS" where the shield stays down and it
  alternates beam sweeps with a short, readable laser rain; the player gets a visible
  "FIREWALL DOWN" hit window but must dodge a new hazard (plasma vents turn on). Three-beat structure
  (P1 teach shield open, P2 minions + rage, P3 desperation). [S20][S21]
- **new** Echo summons: instead of generic bots, it spawns echoes of the earlier bosses' simple
  attacks (Chad's charge, Rack's laser); a callback for returning players that also acts as a boss
  rush light. [S26][S28]
- **improvement** Telegraph audit: any ring/beam attack must have >=40 frames of tell. No half-bar
  hits except desperation attack, which is optional-avoidable. [S9][S17]
- **improvement** Add a short story beat: the shield open window is only on a button-prompted
  "rollback" (hit three terminals). **(optional, medium effort)**

### D4. Prioritized backlog

Quick wins (1-2 days each):
1. Attack token + wave composition rewrites (D0.2, D1 arenas).
2. Telegraph audit and damage caps (D0.6, D3).
3. Intern Rusher, Phishing Mail (small, simple AI; archetypes charger/kamikaze).
4. Tier-2 palette variants (`tint`).
5. Environmental kill via existing hazard tiles.

Medium:
6. Cable Tangler (grab state needs `Player` support), Ping Pong, Load Balancer.
7. Mid-bosses using Patch Panel Bruiser and reused tiers.
8. Elevator set piece in stage 2 and bonus stage "Bug Bash".

Larger:
9. Auto-scroll "Packet Rush" in stage 3 (needs camera + spawn-on-timer support).
10. Rollback gauntlet in stage 4 and boss echoes.
11. Weapon pickups.

### D5. Guardrails
- All names/art original (corporate IT satire); no borrowed characters, names or level layouts.
- Playtest with a timer: target full run 20-30 minutes; stage 3-5 min; boss 45-90 s (final 90-150 s).
- Never exceed 5 enemies alive and 2 simultaneous attackers. [S14]
- Run codespell on any changed text; keep `README.md` legend in sync if new spawn chars are added.

---

## Sources
Source-backed claims cite these. All were reached via WebSearch result excerpts only; WebFetch
was blocked for every host tried, so pages were not read in full.

- [S1] https://www.patreon.com/posts/beat-em-ups-good-117224575 ("Beat 'em Ups - Creating Good Pacing")
- [S2-search] https://www.patreon.com/Boghogooo/posts/beat-em-ups-via-119961059 (challenge via movement) and https://lpc.opengameart.org/forumtopic/winter-2022-art-challenge-beatem-up (archetype list); https://www.resetera.com/threads/what-are-some-regular-enemies-in-beat-em-ups-that-really-grind-your-gears.557200/ (forum, grappler complaint)
- [S3] https://jiggeh.com/2022/06/03/so-what-makes-a-good-beat-em-up-anyway/
- [S4] https://siegarettes.medium.com/what-makes-a-good-beat-em-up-ee31b557337b
- [S5] https://book.leveldesignbook.com/process/combat/enemy
- [S6] https://game-wisdom.com/series/three-components-of-great-action-game-design-enemy
- [S7] https://book.leveldesignbook.com/process/preproduction/pacing
- [S8] https://www.worldofleveldesign.com/categories/wold-members-tutorials/peteellis/level-design-pacing-gameplay-beats-part1.php and ...part2.php
- [S9] https://www.hardcoregaming101.net/final-fight/ ; https://en.wikipedia.com/wiki/Final_Fight_CD (via search excerpts)
- [S10] https://strategywiki.org/wiki/Streets_of_Rage_2/Enemies
- [S11] https://www.primagames.com/gaming/streets-of-rage-4-enemy-tips-and-tricks-guide ; https://www.pcinvasion.com/streets-of-rage-4-enemy-tips-and-tricks-guide/2 ; https://www.trueachievements.com/game/Streets-of-Rage-4/walkthrough/4
- [S13] https://www.thesixthaxis.com/2020/04/30/streets-of-rage-4-boss-guide-walkthrough-tips-tricks/
- [S14] https://blog.playstation.com/2020/04/30/streets-of-rage-4-how-three-studios-revived-a-legendary-series/ ; https://www.nintendolife.com/news/2020/12/feature_the_making_of_streets_of_rage_4_by_the_people_who_made_it_happen ; https://www.redbull.com/in-en/streets-of-rage-4-tips-guide
- [S15] https://www.pressreader.com/australia/edge/20210422/284275302965620 ; https://www.siliconera.com/streets-of-rage-4-interview-throwing-hands-with-guard-crush-lizardcube-and-dotemu/
- [S16] https://www.kikiadventures.com/en/docs/bosses.html
- [S17] https://buildaboss.top/en/guide/build-a-boss-beginner-guide ; https://buildaboss.top/en/challenges/build-a-boss-boss-battle-challenge
- [S18] https://supagamesai.com/learn/boss-fights-attack-patterns.html
- [S19-search] https://www.gamedeveloper.com/design/boss-battle-design-and-structure ; https://gamedeveloper.com/design/opinion-boss-design---tips-from-a-combat-designer
- [S20] https://nerdburglars.net/?p=49139 ("Three Stages of Video Game Boss Battles")
- [S21] https://molbv.github.io/blog/2025-07-08-boss-phases.html
- [S22] https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/TeenageMutantNinjaTurtlesTurtlesinTime ; https://thenostalgiaspot.com/2020/04/15/teenage-mutant-ninja-turtles-turtles-in-time-1991/ ; https://www.pcgamer.com/uk/shredders-revenge-can-learn-a-lot-from-teenage-mutant-ninja-turtles-classics ; https://primagames.com/gaming/teenage-mutant-ninja-turtles-shredders-revenge-review ; https://pcgamer.com/teenage-mutant-ninja-turtles-shredders-revenge-review ; https://www.pcgamer.com/uk/scott-pilgrim-vs-the-world-the-game-review
- [S23] https://www.tvtropes.org/pmwiki/pmwiki.php/GoddamnedBats/BeatEmUp ; https://tvtropes.org/pmwiki/pmwiki.php/ScrappyMechanic/BeatEmUp
- [S24] https://www.gamespot.com/streets-of-rage-1991/user-reviews/2200-456531/ ; https://backloggd.com/u/JohnHarrelson/review/301364/
- [S25] https://gamersdecide.com/articles/how-long-is-streets-of-rage-4 ; https://segmentnext.com/how-long-does-it-take-to-beat-streets-of-rage-4/ ; https://www.speedrun.com/sor2
- [S26] https://www.hardcoregaming101.net/castle-crashers/ ; https://www.thegamer.com/castle-crashers-best-levels-ranked/
- [S27] https://tvtropes.org/pmwiki/pmwiki.php/YMMV/BattleToads ; https://www.Metafilter.com/169869/Then-comes-the-Turbo-Tunnel-speeder-level ; https://battletoads.fandom.com/wiki/Turbo_Tunnel
- [S28] https://streetsofrage.fandom.com/wiki/Streets_of_Rage_2 ; https://gamefaqs.gamespot.com/genesis/563344-streets-of-rage-2/faqs/17056 ; https://streetsofrage.fandom.com/wiki/Underground (Estel summon info via search excerpt)
- [S29] https://strategywiki.org/wiki/Final_Fight/Walkthrough ; https://www.brothers-in-gaming.com/post/the-evolution-of-beat-em-ups-from-arcade-cabinets-to-digital-storefronts

Not fetchable (network): patreon.com, jiggeh.com, medium.com, en.wikipedia.org. If full-page
reads are wanted (especially [S1], [S3], [S4], [S19-search]), allow those hosts in the session's
network settings and re-run the fetches.
