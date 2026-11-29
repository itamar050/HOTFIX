# Automated playtest harness (`tools/playtest.js`)

A bot plays the web build (`index.html` + `src/*.js`) in headless Chromium and records what
happens. It never edits the game: it loads `index.html?stage=N`, replaces the `G.Input`
query functions in the page so the bot supplies the key state, and reads game state
(`G.game.scene.world`) for decisions and metrics.

Needs Node and Playwright with Chromium (`require('playwright')`); ffmpeg only for `--gif`.

## Usage

```
node tools/playtest.js [--stage N] [--boss] [--hero bro|girl] [--seconds S]
                       [--gif out.gif] [--shots dir] [--out report.json]
node tools/playtest.js --probe --stage N [--hero bro|girl]
```

| Flag | Meaning |
|------|---------|
| `--stage N` | Stage 1-4 (default 1). Starts it directly, like `?stage=N`. |
| `--boss` | Teleports to just before the stage's boss arena (all arenas marked done, enemies before it removed) and fights the boss only. |
| `--hero` | `bro` (default) or `girl`. Set through the `hotfix.hero` storage key before the game boots. |
| `--seconds S` | Simulated game seconds before giving up (default 300). The sim runs far faster than real time (about 70 game seconds per wall second). |
| `--out file` | Writes the full JSON report (deaths, arenas, boss, softlocks, errors, trace, events). |
| `--shots dir` | PNG screenshots (3x canvas) every `--shot-every` seconds (default 20) and at key moments: arena start, boss start, death, pit jump, platform hop, boss defeated, stage clear. |
| `--gif file` | GIF at 2x, 12 fps (`--gif-fps`). Long runs are time-lapsed so the GIF holds at most `--gif-seconds` (default 30) of frames. Falls back to 1x if it would pass 8 MB. |
| `--difficulty easy\|normal\|hard` | Sets the stored difficulty (default: the game's default, normal). |
| `--lives N` | Overrides lives at the start and after each restart. |
| `--max-attempts N` | After a game over the stage restarts, up to N attempts (default 3). |
| `--stuck-abort S` | Ends the run as `stuck` when nothing progresses for S seconds (default 45). |
| `--seed N` | Seeds `Math.random` and the bot. Same seed gives the same run (default 1). |
| `--realtime` | Runs through `requestAnimationFrame` at wall-clock speed instead of stepping (slow; not reproducible). |
| `--probe` | No bot. Finds every pit in the stage and tries real jumps with the real physics (standing, running, sprinting, dash jump; hold or tap). |
| `--quiet` | No console summary (use with `--out`). |

Exit code is 0 when the stage (or boss) was cleared, 1 otherwise, 2 on a harness error.

## What it records

- Console errors and warnings, page errors, failed requests (deduplicated with a count).
- Deaths: time, x/y, pit or the last hit (enemy type and state, projectile, hazard tile),
  arena number, boss HP fraction, nearby enemies, lives left.
- Game overs, and restarts of the stage after them (`--max-attempts`).
- Time to clear each arena (first wave to last KO) and the boss fight duration, lowest
  player HP, outcome (`clear`, `gameover`, `stuck`, `timeout`).
- Max number of enemies attacking at once (windup, attack, bash, throw or `telegraph`
  states), with a histogram, per arena and overall. Boss attack states are mostly not
  counted, so boss runs show 0 or 1.
- Frame rate: `rafFps` is measured with the game running through real `requestAnimationFrame`
  for 2.5 s before the run starts (the page is then reloaded, so the measured run is
  reproducible); `frameMs*` is the cost of one logic step plus one draw in the stepped run.
- Softlock candidates: the player stayed within 24 px for more than 10 s with no KO, no
  enemy or boss HP change, no arena change and no dialog or cutscene. Each record has the
  position, arena lock state and the live enemies (type, position, state).

## How the bot plays

- Dismisses dialogs and cutscene text with the confirm key.
- Walks right. Looks ahead for pits, spikes and walls. Pits: it forward-simulates a full
  jump with the game's own constants and jumps when the simulation lands on solid ground or
  on a moving platform (it predicts `H`/`V` platform positions). It dashes first for wide
  gaps, brakes and waits at the edge until a platform is in reach, backs off for a run-up,
  and hops from platform to platform (dash jumps included). Walls up to a jump height are
  jumped, taller ones trigger the stuck routine.
- Fights: picks the nearest enemy, faces it, chains attacks, uses a low attack on blobs,
  uppercut and sweep on Firewall brutes (guard), jump plus air attack or uppercut on
  flying targets, dash-dodges telegraphed boss moves, and uses the HOTFIX special when the
  meter is full and 3 or more enemies are close, against a boss, or when HP is low.
- Inside a camera lock it ignores enemies outside the screen (the player cannot reach them).
- Stuck routine after about 1.25 s without progress: cycles through jump, dash jump, back
  off and retry, drop through platforms, random jumps. After a game over the stage restarts.

## Limits (read before trusting a result)

- The bot reacts every frame and never misses its input, so it is stronger than a person:
  bosses and arenas fall faster, and it takes less damage. Use the numbers to compare
  builds and to find breakage, not to tune difficulty.
- It does not collect pickups on purpose, avoid projectiles, or use stage secrets.
- `--boss` skips the stage, so the boss run starts at full HP with no meter.
- A failed run can be a bot weakness. Check the screenshots and the probe before calling
  it a level bug.
- Level and platform prediction mirrors `objects.js` `MovingPlatform`. If movement code in
  `src/` changes, the bot's jump simulation may need the same change (`simJump`, `platAt`).
