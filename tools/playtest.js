#!/usr/bin/env node
// playtest.js: automated bot playtest for HOTFIX! Nexus Meltdown (web build).
// Usage: node tools/playtest.js [--stage N] [--boss] [--hero bro|girl] [--seconds S]
//          [--gif out.gif] [--shots dir] [--out report.json] [more flags: see tools/PLAYTEST.md]
// Needs Node + Playwright (chromium). Never modifies the game: it only loads index.html,
// patches G.Input in the page (so a bot supplies the key state) and reads game state.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

// ---------------------------------------------------------------------------------------
// command line
// ---------------------------------------------------------------------------------------
function parseArgs(argv) {
  const o = {
    stage: 1, boss: false, hero: 'bro', seconds: 300, gif: null, shots: null, out: null,
    shotEvery: 20, gifSeconds: 30, gifFps: 12, seed: 1, lives: null, difficulty: null,
    maxAttempts: 3, stuckAbort: 45, realtime: false, quiet: false, probe: false, help: false,
  };
  const need = (i) => { if (i + 1 >= argv.length) throw new Error('missing value for ' + argv[i]); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--stage': o.stage = +need(i++); break;
      case '--boss': o.boss = true; break;
      case '--hero': o.hero = need(i++); break;
      case '--seconds': o.seconds = +need(i++); break;
      case '--gif': o.gif = need(i++); break;
      case '--shots': o.shots = need(i++); break;
      case '--out': o.out = need(i++); break;
      case '--shot-every': o.shotEvery = +need(i++); break;
      case '--gif-seconds': o.gifSeconds = +need(i++); break;
      case '--gif-fps': o.gifFps = +need(i++); break;
      case '--seed': o.seed = +need(i++); break;
      case '--lives': o.lives = +need(i++); break;
      case '--difficulty': o.difficulty = need(i++); break;
      case '--max-attempts': o.maxAttempts = +need(i++); break;
      case '--stuck-abort': o.stuckAbort = +need(i++); break;
      case '--realtime': o.realtime = true; break;
      case '--quiet': o.quiet = true; break;
      case '--probe': o.probe = true; break;
      case '-h': case '--help': o.help = true; break;
      default: throw new Error('unknown argument ' + a);
    }
  }
  if (!(o.stage >= 1 && o.stage <= 4)) throw new Error('--stage must be 1..4');
  if (o.hero !== 'bro' && o.hero !== 'girl') throw new Error('--hero must be bro or girl');
  return o;
}

const HELP = `node tools/playtest.js [options]
  --stage N          stage 1-4 (default 1)
  --boss             start just before the stage's boss arena
  --hero bro|girl    hero (default bro)
  --seconds S        simulated game seconds before giving up (default 300)
  --gif out.gif      write a GIF (2x, ~12 fps, time-lapsed to fit gif-seconds)
  --shots dir        write screenshots every --shot-every seconds (default 20) plus key moments
  --out report.json  write the JSON report
  --difficulty easy|normal|hard   (default: the game's default, normal)
  --lives N          override lives at start / after a restart
  --max-attempts N   restart the stage after a game over up to N times (default 3)
  --stuck-abort S    end the run when nothing progresses for S seconds (default 45)
  --seed N           seed for Math.random and the bot (default 1)
  --realtime         run at wall-clock speed through requestAnimationFrame (slow)
  --probe            no bot: list every pit of the stage and test which jumps cross it
  --gif-seconds S, --gif-fps F, --shot-every S, --quiet
`;

// ---------------------------------------------------------------------------------------
// in-page part: the bot and the recorder. Runs inside the game page; serialized with
// Function.prototype.toString, so it must not use any Node variables.
// ---------------------------------------------------------------------------------------
function installBot(cfg) {
  const TS = 16;
  const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'special', 'dash', 'confirm'];
  const keys = {}, press = {};
  const QA = window.__qa = {
    cfg, steps: 0, attempt: 1, done: null, fast: false,
    deaths: [], gameovers: [], arenas: [], arenaRecs: new Map(), boss: null, stuck: [], trace: [],
    maxAttackers: 0, attackerHist: {}, maxAttackersAt: null,
    maxX: 0, levelW: 0, minHp: null, perf: [], frames: [], gifEvery: Math.max(1, Math.round(60 / cfg.gifFps)),
    botErrors: [], lastHit: null, events: [], jumps: 0, dashes: 0, attacks: 0, specials: 0,
    stats: { kos: 0, score: 0, maxCombo: 0, lives: 0, hp: 0 },
  };
  const evSeen = new Set();
  const evOnce = (msg, p) => { const k = msg + Math.round(p.x / 120); if (evSeen.has(k)) return; evSeen.add(k); ev(msg, { x: Math.round(p.x) }); };
  const ev = (msg, extra) => { if (QA.events.length < 200) QA.events.push(Object.assign({ t: +(QA.steps / 60).toFixed(1), msg }, extra || {})); };

  // seeded rng for the bot (the game's Math.random is seeded by the init script)
  let s = (cfg.seed * 2654435761) >>> 0;
  const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const bot = { jumpHold: 0, lastAtk: -99, refX: -1e9, refStep: 0, mode: -1, modeStep: 0, jitter: 0, dashFor: -1, blocked: 0, dodgeT: 0 };
  QA.bot = bot;

  // ---- input patch -------------------------------------------------------------------
  const I = G.Input, origUpdate = I.update.bind(I);
  I.update = function () {
    origUpdate();
    QA.steps++;
    try { tick(); } catch (e) { if (QA.botErrors.length < 10) QA.botErrors.push(String(e && e.stack || e)); }
    if (cfg.gif && QA.steps % QA.gifEvery === 0 && QA.steps / 60 < 3600) capture();
  };
  I.down = (a) => !!keys[a];
  I.pressed = (a) => !!press[a];
  I.dirX = () => (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

  function capture() {
    const c = document.getElementById('screen');
    const st = window.__rng.get(); G.game.scene.draw(c.getContext('2d')); window.__rng.set(st);   // drawing uses Math.random (screen shake): keep the sequence unchanged
    QA.frames.push(c.toDataURL('image/png'));
    if (QA.frames.length > cfg.gifMax) { QA.frames = QA.frames.filter((_, i) => i % 2 === 0); QA.gifEvery *= 2; }
  }

  // ---- hooks: death cause ----------------------------------------------------------------
  const desc = (f) => {
    if (!f) return null;
    const n = f.type || (f.constructor && f.constructor.name) || '?';
    const o = f.owner && (f.owner.type || (f.owner.constructor && f.owner.constructor.name));
    return n + (o ? '(' + o + ')' : '') + (f.state ? '/' + f.state : '');
  };
  const oTake = G.Player.prototype.takeHit;
  G.Player.prototype.takeHit = function (hit, w) {
    const hp0 = this.hp, info = { step: QA.steps, dmg: Math.round(hit.dmg), hazard: !!hit.hazard, by: desc(hit.from), kind: hit.type || null };
    const accepted = !(this.inv > 0 || this.state === 'dead' || w.cutscene);
    if (accepted) QA.lastHit = info;   // set before the call: a lethal hit calls die() inside it
    return oTake.call(this, hit, w);
  };
  const oDie = G.Player.prototype.die;
  G.Player.prototype.die = function (w, pit, dir) {
    if (this.state !== 'dead') {
      const near = w.enemies.filter((e) => !e.dead && e.active && Math.abs(e.x - this.x) < 120).map((e) => (e.type || e.constructor.name) + '/' + e.state + '@' + Math.round(e.x)).slice(0, 8);
      const lh = QA.lastHit && QA.steps - QA.lastHit.step < 400 ? QA.lastHit : null;
      QA.deaths.push({
        attempt: QA.attempt, t: +(QA.steps / 60).toFixed(1), x: Math.round(this.x), y: Math.round(this.y), pit: !!pit,
        cause: pit ? 'fell into a pit' : lh ? (lh.hazard ? 'hazard tile (spikes/wires)' : lh.by + (lh.kind ? ' [' + lh.kind + ']' : '')) : 'unknown',
        lastHit: lh, arena: w.arena ? w.arenas.indexOf(w.arena) + 1 : 0, bossHp: w.boss ? +(w.boss.hp / w.boss.maxHp).toFixed(2) : null,
        near, livesAfter: G.session.lives - 1,
      });
      ev('death', { x: Math.round(this.x), pit: !!pit });
    }
    return oDie.call(this, w, pit, dir);
  };

  // ---- run setup (also used for restarts after a game over) -------------------------------------
  function applySession() { if (cfg.lives != null) G.session.lives = cfg.lives; }
  function setupBoss(w) {
    const A = w.bossArena;
    if (!A) { ev('no boss arena found'); return; }
    for (const a of w.arenas) a.done = true;
    for (const e of w.enemies) if (e.x < A.x0 + 40) e.dead = true;
    w.ents = w.ents.filter((e) => !e.dead); w.enemies = w.enemies.filter((e) => !e.dead);
    w.pendingDialog = null; w.readyT = 0;
    const x = A.x0 + G.W / 2 - 24 - 56;
    const gy = w.level.groundAt(x, 0, 2000);
    const p = w.player;
    p.x = x; p.y = gy === null ? p.y : gy; p.vx = p.vy = 0; p.onGround = true;
    w.lastSafe = { x: p.x, y: p.y }; w.checkpointPos = { x: p.x, y: p.y };
    w.snapCamera();
    ev('boss setup', { x: Math.round(x), arenaX0: A.x0 });
  }
  QA.setupRun = (first) => {
    const w = G.game.scene.world;
    applySession();
    if (cfg.boss) setupBoss(w);
    QA.arenaRecs = new Map(); QA.bossRec = null; QA.cur = null; bot.refX = -1e9; bot.mode = -1; QA.anchor = null;
    if (!first) ev('restart', { attempt: QA.attempt });
  };
  function restart() {
    G.newSession(cfg.stage - 1);
    G.game.set(new G.Scenes.Play(cfg.stage - 1, -1));
    QA.attempt++;
    QA.setupRun(false);
  }

  // ---- level probes ----------------------------------------------------------------------------
  const gnd = (L, x, y) => L.groundAt(x, y - 2, 260);
  function isPit(L, x, y) { const g = gnd(L, x, y); return g === null || g > y + 110; }

  // ---- the bot ---------------------------------------------------------------------------------------
  const ATTACKING = new Set(['windup', 'attack', 'bash', 'throwW', 'throwR', 'strike']);
  function attackers(w) {
    const out = [];
    for (const e of w.enemies) {
      if (e.dead || !e.active || e.dying || e.state === 'dead' || e.state === 'held') continue;
      if (e.isBoss) continue; // bosses don't use attack tokens
      // the game's own definition when it has one (attack tokens, batch 1); state list otherwise
      if (typeof e.isAttacking === 'function' ? e.isAttacking() : (ATTACKING.has(e.state) || e.telegraph)) out.push(e);
    }
    return out;
  }

  function observe(w) {
    const p = w.player;
    QA.maxX = Math.max(QA.maxX, p.x); QA.levelW = w.level.w;
    QA.stats = { kos: w.kos, score: G.session.score, maxCombo: w.maxCombo, lives: G.session.lives, hp: Math.round(p.hp) };
    QA.minHp = QA.minHp === null ? p.hp : Math.min(QA.minHp, p.hp);
    if (QA.steps % 120 === 0) QA.trace.push({ t: QA.steps / 60, x: Math.round(p.x), y: Math.round(p.y), hp: Math.round(p.hp), lives: G.session.lives, lock: !!w.lock });
    // arenas
    const a = w.arena || null;
    if (a !== QA.cur) {
      if (QA.cur) {
        const r = QA.arenaRecs.get(QA.cur);
        if (r && !r.end && QA.cur.done) { r.end = QA.steps; r.seconds = +((r.end - r.start) / 60).toFixed(1); r.cleared = true; ev('arena cleared', { idx: r.idx, s: r.seconds }); }
      }
      if (a && !QA.arenaRecs.has(a)) {
        const r = { idx: w.arenas.indexOf(a) + 1, attempt: QA.attempt, start: QA.steps, startT: +(QA.steps / 60).toFixed(1), x0: a.x0, waves: a.waves.length, cleared: false, seconds: null, maxAttackers: 0 };
        QA.arenaRecs.set(a, r); QA.arenas.push(r); ev('arena start', { idx: r.idx });
      }
      QA.cur = a;
    }
    // boss
    const b = w.boss;
    if (b && !QA.bossRec && b.state !== 'intro') { QA.bossRec = { attempt: QA.attempt, start: QA.steps, startT: +(QA.steps / 60).toFixed(1), name: b.name, type: b.type, end: null, seconds: null, defeated: false, minPlayerHp: p.hp }; QA.boss = QA.bossRec; ev('boss fight starts', { boss: b.type }); }
    if (b && QA.bossRec) {
      QA.bossRec.minPlayerHp = Math.min(QA.bossRec.minPlayerHp, p.hp);
      QA.bossRec.hpFrac = +(b.hp / b.maxHp).toFixed(2);
      if (b.state === 'defeated' && !QA.bossRec.defeated) { QA.bossRec.defeated = true; QA.bossRec.seconds = +((QA.steps - QA.bossRec.start) / 60).toFixed(1); ev('boss defeated', { s: QA.bossRec.seconds }); }
    }
    // attackers
    const at = attackers(w);
    QA.attackerHist[at.length] = (QA.attackerHist[at.length] || 0) + 1;
    if (at.length > QA.maxAttackers) { QA.maxAttackers = at.length; QA.maxAttackersAt = { t: +(QA.steps / 60).toFixed(1), x: Math.round(p.x), types: at.map((e) => e.type + '/' + e.state) }; }
    if (QA.cur) { const r = QA.arenaRecs.get(QA.cur); if (r) r.maxAttackers = Math.max(r.maxAttackers, at.length); }

    // softlock candidates: nothing moved / hurt / died for a long time
    const quiet = w.dialog || w.pendingDialog || w.cutscene || w.readyT > 0 || w.bossIntroT > 0 || p.state === 'dead' || p.state === 'win' || w.clearT !== undefined;
    let sig = w.kos * 1000 + (w.boss ? w.boss.hp : 0) + G.session.lives * 7 + (w.arena ? w.arenas.indexOf(w.arena) * 13 : 0);
    for (const e of w.enemies) if (!e.dead) sig += e.hp;
    if (quiet || !QA.anchor || Math.hypot(p.x - QA.anchor.x, p.y - QA.anchor.y) > 24 || sig !== QA.anchor.sig) {
      QA.anchor = { x: p.x, y: p.y, step: QA.steps, sig, flagged: false };
    } else {
      const idle = QA.steps - QA.anchor.step;
      if (idle > 600 && !QA.anchor.flagged) {
        QA.anchor.flagged = true;
        const alive = w.enemies.filter((e) => !e.dead && !e.dying).map((e) => ({ type: e.type, x: Math.round(e.x), y: Math.round(e.y), state: e.state, active: !!e.active, onGround: !!e.onGround, hp: e.hp }));
        QA.stuck.push({ attempt: QA.attempt, t: +(QA.anchor.step / 60).toFixed(1), x: Math.round(p.x), y: Math.round(p.y), seconds: 10, locked: !!w.lock, arena: w.arena ? w.arenas.indexOf(w.arena) + 1 : 0, bossFight: !!(w.boss && !w.boss.dead), bossState: w.boss ? w.boss.state : null, botMode: bot.mode, blocked: bot.blocked, enemies: alive.slice(0, 8) });
        ev('stuck 10s', { x: Math.round(p.x) });
      }
      if (idle > cfg.stuckAbort * 60) { QA.stuck[QA.stuck.length - 1].seconds = cfg.stuckAbort; QA.stuck[QA.stuck.length - 1].aborted = true; QA.done = 'stuck'; }
    }
  }

  function tick() {
    for (const k of ACTIONS) { keys[k] = 0; press[k] = 0; }
    if (QA.done) return;
    const sc = G.game.scene, nm = sc.constructor.name;
    if (nm === 'Tally') { QA.done = 'clear'; ev('stage clear'); return; }
    if (nm === 'GameOver') {
      if (!QA.goHandled) {
        QA.goHandled = true;
        QA.gameovers.push({ attempt: QA.attempt, t: +(QA.steps / 60).toFixed(1) });
        if (QA.attempt >= cfg.maxAttempts) { QA.done = 'gameover'; return; }
        restart(); QA.goHandled = false;
      }
      return;
    }
    if (nm !== 'Play') { press.confirm = 1; return; }
    const w = sc.world;
    if (sc.paused) { press.confirm = 1; return; }
    observe(w);
    if (QA.done) return;
    if (w.dialog || w.pendingDialog) { if (QA.steps % 4 === 0) press.confirm = 1; return; }
    decide(w);
  }

  function face(dir) { keys.left = dir < 0 ? 1 : 0; keys.right = dir > 0 ? 1 : 0; }
  function jump(p) { press.jump = 1; keys.jump = 1; bot.jumpHold = 45; QA.jumps++; }

  function decide(w) {
    const p = w.player, L = w.level;
    if (p.state === 'dead' || !p.control || w.clearT !== undefined) return;
    if (['hurt', 'downAir', 'down', 'getup', 'special', 'win', 'cutscene', 'throw'].includes(p.state)) return;
    // hold jump while rising (full height)
    if (bot.jumpHold > 0) { keys.jump = 1; bot.jumpHold--; if (!p.onGround && p.vy > 0.5) bot.jumpHold = 0; }
    if (p.state === 'grab') { if (QA.steps - bot.lastAtk >= 12) { press.attack = 1; bot.lastAtk = QA.steps; } return; }

    // ---- pick a target ----
    let tgt = null, best = 1e9;
    const near = [];
    for (const e of w.enemies) {
      if (e.dead || !e.active || e.dying || e.state === 'held') continue;
      // inside a camera lock the player cannot leave the screen: ignore stragglers outside it
      if (w.lock && (e.x < w.cam.x + 2 || e.x > w.cam.x + G.W - 2)) { QA.unreachable = (QA.unreachable || 0) + 1; continue; }
      const hb = e.hurtbox && e.hurtbox();
      if (!hb) continue;
      const cx = hb.x + hb.w / 2, dx = cx - p.x, dy = e.y - p.y;
      if (Math.abs(dx) < 110 && Math.abs(dy) < 50) near.push(e);
      const sc = Math.abs(dx) + Math.abs(dy) * 1.6;
      if (sc < best) { best = sc; tgt = { e, hb, dx, dy, ad: Math.abs(dx) }; }
    }
    const engaged = tgt && (w.lock || w.boss && !w.boss.dead || (tgt.ad < 120 && Math.abs(tgt.dy) < 70));

    // special when surrounded / boss / low
    if (p.meter >= 100 && (near.length >= 3 || (tgt && tgt.e.isBoss && tgt.ad < 70) || (p.hp < p.maxHp * 0.35 && near.length >= 1)) && p.state === 'normal') { press.special = 1; QA.specials++; return; }

    if (engaged) fight(w, p, L, tgt, near); else travel(w, p, L, 1);
  }

  function fight(w, p, L, t, near) {
    const e = t.e, dir = Math.sign(t.dx) || p.face, ad = t.ad;
    const flying = e.type === 'drone' || e.type === 'spag' || e.type === 'nexus' || (e.gravity === false);
    const hb = t.hb, foeBottom = hb.y + hb.h, foeTop = hb.y;
    const air = !p.onGround;
    // dodge big telegraphed boss moves (dash invulnerability), alternating with standing ground
    if (e.isBoss && e.telegraph && ad < 85 && p.onGround && p.dashCd <= 0 && bot.dodgeT <= QA.steps && rnd() < 0.5) {
      bot.dodgeT = QA.steps + 50; press.dash = 1; face(-dir); QA.dashes++; return;
    }
    // edge safety while chasing
    const edgeAhead = p.onGround && isPit(L, p.x + dir * 14, p.y);
    const wantMove = (d) => { if (p.onGround && isPit(L, p.x + d * 14, p.y)) return false; return true; };

    const above = foeBottom < p.y - 46;       // foe is clearly over our head
    const below = foeTop > p.y - 6 && t.dy > 30; // foe on a lower floor
    const inRowY = Math.abs(t.dy) < 24 || (!flying && Math.abs(t.dy) < 34);

    // ---- aerial / elevated foes ----
    if (above || (flying && foeBottom < p.y - 30)) {
      if (ad > 22) { if (wantMove(dir) || air) face(dir); }
      else face(dir);
      if (p.onGround && ad < 44 && p.state === 'normal') { jump(p); }
      if (!p.onGround && ad < 44 && QA.steps - bot.lastAtk >= 4) { press.attack = 1; bot.lastAtk = QA.steps; QA.attacks++; }
      if (p.onGround && ad < 26 && foeBottom > p.y - 70 && !(flying && foeBottom < p.y - 56) && QA.steps - bot.lastAtk >= 8) { keys.up = 1; press.attack = 1; bot.lastAtk = QA.steps; QA.attacks++; }
      return;
    }
    if (below && p.onGround) {
      // drop toward it: walk off ledges when there is floor below
      face(dir);
      if (ad < 12 && (p.ground === 'oneway' || p.ground === 'plat')) { keys.down = 1; press.jump = 1; }
      return;
    }

    // ---- ground fight ----
    const guard = e.type === 'brute';
    const low = e.type === 'blob';
    const reach = low ? 34 : guard ? 30 : 27;
    if (ad > reach) {
      // approach; dash strike from a distance sometimes
      if (wantMove(dir)) face(dir);
      if (ad > 95 && p.onGround && p.dashCd <= 0 && p.state === 'normal' && rnd() < 0.02) { press.dash = 1; QA.dashes++; }
      if (ad < 80 && ad > 45 && p.sprint && Math.abs(p.vx) > 3.3 && QA.steps - bot.lastAtk >= 20 && inRowY) { press.attack = 1; bot.lastAtk = QA.steps; QA.attacks++; }
      // walls / gaps between us and the foe
      travelAssist(w, p, L, dir);
      return;
    }
    face(dir);
    if (!inRowY) { if (p.onGround && t.dy < -24 && ad < 30 && p.state === 'normal') jump(p); return; }
    if (QA.steps - bot.lastAtk >= 5) {
      bot.lastAtk = QA.steps; QA.attacks++;
      press.attack = 1;
      if (low) keys.down = 1;
      else if (guard) { if ((QA.steps >> 5) % 2) keys.up = 1; else keys.down = 1; }
      else if (air) { if (p.airAtk) { /* air kick */ } }
    }
  }

  // jump obstacles while heading toward a fight target
  function travelAssist(w, p, L, dir) {
    if (!p.onGround) return;
    const wall = wallAhead(L, p, dir);
    if (wall && wall.rise <= 54 && wall.dist <= 14) jump(p);
  }

  function wallAhead(L, p, dir) {
    for (const k of [2, 8, 14]) {
      const col = Math.floor((p.x + dir * (p.w / 2 + k)) / TS);
      const rowFoot = Math.floor((p.y - 6) / TS);
      if (!L.solid(col, rowFoot)) continue;
      let r = rowFoot;
      while (r > 0 && L.solid(col, r - 1)) r--;
      return { rise: p.y - r * TS, dist: k, col };
    }
    return null;
  }

  function spikeAhead(L, p, dir) {
    const rowFoot = Math.floor((p.y - 2) / TS);
    for (let d = 0; d <= 64; d += 8) {
      const col = Math.floor((p.x + dir * d) / TS);
      for (const r of [rowFoot, rowFoot - 1]) if (L.get(col, r) === 5) {
        let end = d; // find spike run end
        while (end < 160) { const c2 = Math.floor((p.x + dir * end) / TS); if (L.get(c2, rowFoot) === 5 || L.get(c2, rowFoot - 1) === 5) end += 8; else break; }
        return { dist: d, width: end - d };
      }
    }
    return null;
  }

  // ---- movement: walk right, jump gaps, walls and spikes, recover when stuck -------------------------
  function travel(w, p, L, dir) {
    // stuck detection (only counts while we are trying to travel)
    if (Math.abs(p.x - bot.refX) > 12 || p.state === 'dead') { bot.refX = p.x; bot.refStep = QA.steps; bot.mode = -1; }
    const stuckFor = QA.steps - bot.refStep;
    if (stuckFor > 75) {
      const m = Math.floor((stuckFor - 75) / 60) % 6;
      if (m !== bot.mode) { bot.mode = m; bot.modeStep = QA.steps; if (m === 0) ev('bot unstuck mode', { x: Math.round(p.x) }); }
    }
    const m = bot.mode, ms = QA.steps - bot.modeStep;
    if (m >= 0) {
      switch (m) {
        case 0: face(dir); if (p.onGround && ms % 20 === 0) jump(p); return;
        case 1: face(dir); if (p.onGround && ms % 30 === 0) { press.dash = 1; QA.dashes++; } if (p.state === 'dash' || p.onGround && ms % 30 === 8) jump(p); return;
        case 2: face(ms < 40 ? -dir : dir); if (ms >= 40 && p.onGround && ms % 25 === 0) jump(p); return;
        case 3: face(dir); keys.down = 1; if (ms % 25 === 0) press.jump = 1; return;
        case 4: face(rnd() < 0.5 ? -dir : dir); if (p.onGround && ms % 15 === 0) { jump(p); if (rnd() < 0.5) press.dash = 1; } return;
        case 5: face(-dir); if (ms > 50 && p.onGround && p.dashCd <= 0) { face(dir); press.dash = 1; jump(p); } return;
      }
    }
    nav(w, p, L, dir);
  }

  // predicted position of a moving platform k frames from now (mirrors objects.js MovingPlatform)
  function platAt(w, pl, k) {
    if (pl.mode !== 'H' && pl.mode !== 'V') return { x: pl.x, y: pl.y };
    const t = ((w.time + k) / pl.period) * Math.PI * 2 + pl.phase;
    return pl.mode === 'H' ? { x: pl.bx + Math.sin(t) * pl.range, y: pl.by } : { x: pl.bx, y: pl.by - (Math.sin(t) * 0.5 + 0.5) * pl.range * 1.6 };
  }

  // forward-simulate a full-height jump now, holding direction dir, starting with horizontal
  // speed vx0. Returns { ok, k, x, y, kind } when it lands on ground or a moving platform.
  function simJump(w, p, L, dir, vx0, dx0 = 0, k0 = 0) {
    const S = p.stats, hw = p.w / 2, maxv = (p.sprint ? S.sprint : S.run) * (p.overclock > 0 ? 1.15 : 1);
    let x = p.x + dir * dx0, y = p.y, vx = vx0, vy = -(S.jump + Math.min(Math.abs(vx0), 4.5) * 0.1);
    for (let k = 1; k <= 100; k++) {
      const tgt = dir * maxv;
      if (Math.abs(vx) <= maxv || Math.sign(vx) !== dir) vx += Math.sign(tgt - vx) * Math.min(0.22, Math.abs(tgt - vx));
      else vx -= Math.sign(vx) * Math.min(0.02, Math.abs(vx) - maxv);
      vy = Math.min(vy + G.GRAV, G.MAXFALL);
      x += vx;
      { // side walls (mirrors Level.move): stop against solid tiles
        const r0 = Math.floor((y - p.h + 1) / TS), r1 = Math.floor((y - 1) / TS);
        const c = dir > 0 ? Math.floor((x + hw - 0.01) / TS) : Math.floor((x - hw) / TS);
        for (let r = r0; r <= r1; r++) if (L.solid(c, r)) { x = dir > 0 ? c * TS - hw : (c + 1) * TS + hw; vx = 0; break; }
      }
      const yPrev = y; y += vy;
      if (vy > 0) {
        for (const pl of w.plats) {
          if (pl.off || pl.dead || pl === p.platform) continue;
          const q = platAt(w, pl, k + k0);
          if (Math.abs(x - q.x) < pl.w / 2 + hw - 3 && yPrev <= q.y + 2 && y >= q.y) return { ok: true, k, x, y: q.y, kind: 'plat' };
        }
        const sy = L.groundAt(x, yPrev - 1, y - yPrev + 3);
        if (sy !== null && sy <= y + 2 && sy >= yPrev - 1) {
          const sy2 = L.groundAt(x + dir * 6, yPrev - 1, y - yPrev + 20);
          if (sy2 !== null) return { ok: true, k, x, y: sy, kind: 'ground' };
        }
      }
      if (y > p.y + 150) break;
    }
    return { ok: false };
  }

  function nav(w, p, L, dir) {
    face(dir);
    bot.blocked = 0; bot.waiting = false;
    if (bot.retreat) {
      if ((bot.edgeX - p.x) * dir >= 115 || QA.steps > bot.retreatEnd) bot.retreat = false;
      else { face(-dir); bot.refStep = QA.steps; return; }
    }
    if (!p.onGround) {
      // air control: rescue dash across a gap when falling short
      if (p.vy > 0 && p.airDash && p.dashCd <= 0 && gnd(L, p.x, p.y) === null) {
        for (let d = 24; d <= 110; d += 8) { const g = gnd(L, p.x + dir * d, p.y - 20); if (g !== null && g >= p.y - 60 && g <= p.y + 140) { press.dash = 1; QA.dashes++; break; } }
      }
      return;
    }
    if (p.state !== 'normal' && p.state !== 'dash') return;
    // standing on a moving platform: hop to the next platform / ground that is further along,
    // otherwise stay near the middle and ride
    if (p.platform && p.platform.mode) {
      const sj = simJump(w, p, L, dir, p.vx);
      if (sj.ok && (sj.x - QA.maxX) * dir >= -30) { bot.lastSim = sj; evOnce('platform hop', p); jump(p); return; }
      if (p.state === 'normal' && p.dashCd <= 0) { const sd = simJump(w, p, L, dir, dir * 6.6); if (sd.ok && (sd.x - QA.maxX) * dir >= -30) { press.dash = 1; QA.dashes++; return; } }
      keys.left = keys.right = 0; bot.refStep = QA.steps; bot.waiting = true;
      bot.platWait = (bot.platWait || 0) + 1;
      const pf = p.platform;
      if (bot.platWait < 3000) { if (Math.abs(pf.x - p.x) > 5) face(Math.sign(pf.x - p.x)); return; }
      bot.platWait = 0;
    }
    // pits: jump when a forward simulation of the jump lands on ground or a moving platform;
    // build speed (dash) for wide gaps; brake and wait at the edge for a platform otherwise
    let d0 = -1;
    for (let d = 4; d <= 150; d += 4) if (isPit(L, p.x + dir * d, p.y)) { d0 = d; break; }
    if (d0 >= 0) {
      const S = p.stats, speed = Math.abs(p.vx);
      const thr = 5 + speed * 1.0 + bot.jitter;
      const forceDash = QA.deaths.some((d) => d.pit && Math.abs(d.x - p.x) < 200);
      const dx0 = Math.max(0, d0 - 4), k0 = Math.round(dx0 / Math.max(speed, 2));
      const vNow = dir * Math.max(speed, p.sprint ? S.sprint : S.run);
      if (d0 > thr) {
        const okNow = simJump(w, p, L, dir, vNow, dx0, k0).ok;
        if (d0 >= 100 && p.dashCd <= 0 && p.state === 'normal' && (forceDash || (!okNow && simJump(w, p, L, dir, dir * S.sprint, dx0, k0).ok))) { press.dash = 1; QA.dashes++; }
        else if (!okNow && d0 < 10 + speed * speed / 0.9 && p.state === 'normal') { keys.left = keys.right = 0; }
        return;
      }
      const sj = simJump(w, p, L, dir, p.vx);
      if (sj.ok) { bot.lastSim = sj; evOnce('pit jump', p); jump(p); bot.jitter = Math.floor(rnd() * 4); bot.waitStep = 0; return; }
      if (p.state === 'normal' && p.dashCd <= 0 && p.onGround && simJump(w, p, L, dir, dir * 6.6).ok) { press.dash = 1; QA.dashes++; return; }
      if (!bot.waitStep) bot.waitStep = QA.steps;
      const waited = QA.steps - bot.waitStep;
      // a platform is timed too late for a standing jump: back off for a run-up (once per edge)
      if (waited > 90 && !p.platform && p.state === 'normal' && p.dashCd <= 0 && bot.runupEdge !== Math.round(p.x / 40) && simJump(w, p, L, dir, dir * S.sprint, 0, 0).ok) {
        bot.runupEdge = Math.round(p.x / 40); bot.retreat = true; bot.edgeX = p.x + dir * Math.max(0, d0 - 4); bot.retreatEnd = QA.steps + 240; bot.waitStep = 0; return;
      }
      if (waited < 1800) {
        keys.left = keys.right = 0; bot.refStep = QA.steps; bot.waiting = true;
        // on a moving platform: stay near its middle so it does not slide out from under us
        const pf = p.platform;
        if (pf && pf.w && Math.abs(pf.x - p.x) > 5) face(Math.sign(pf.x - p.x));
      }
      else { jump(p); bot.waitStep = 0; }
      return;
    }
    bot.waitStep = 0;
    // spikes
    const sp = spikeAhead(L, p, dir);
    if (sp && sp.dist <= 16 + Math.abs(p.vx) * 1.5) { jump(p); if (sp.width > 40 && p.dashCd <= 0) press.dash = 1; return; }
    // walls and ledges
    const wall = wallAhead(L, p, dir);
    if (wall) {
      if (wall.rise <= 54) { if (wall.dist <= 14) jump(p); }
      else bot.blocked = wall.rise;
    }
  }

  QA.setupRun(true);
}

// pit probe: finds every gap in the ground and tries real jumps with the real game physics
function pageProbe(stage) {
  const TS = 16;
  const keys = {}, press = {};
  const I = G.Input;
  I.down = (a) => !!keys[a]; I.pressed = (a) => !!press[a]; I.dirX = () => (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  function fresh() {
    G.newSession(stage - 1);
    G.game.set(new G.Scenes.Play(stage - 1, -1));
    const w = G.game.scene.world;
    w.pendingDialog = null; w.readyT = 0;
    for (const e of w.enemies) e.dead = true;
    w.ents = w.ents.filter((e) => !e.dead); w.enemies = [];
    for (const a of w.arenas) a.done = true;
    w.bossArena = null;
    return w;
  }
  let w = fresh();
  const L = w.level;
  const cols = [];
  for (let c = 0; c < L.cols; c++) cols.push(L.groundAt(c * TS + 8, 0, 4000));
  const pits = [];
  for (let c = 0; c < L.cols; c++) {
    if (cols[c] !== null) continue;
    let c1 = c; while (c1 + 1 < L.cols && cols[c1 + 1] === null) c1++;
    const x0 = c * TS, x1 = (c1 + 1) * TS;
    const lg = c > 0 ? cols[c - 1] : null, rg = c1 + 1 < L.cols ? cols[c1 + 1] : null;
    const plats = L.spawns.filter((s) => 'HVL'.includes(s.ch) && s.x >= x0 - 96 && s.x <= x1 + 96).map((s) => s.ch + '@' + s.x);
    pits.push({ x0, x1, width: x1 - x0, leftY: lg, rightY: rg, plats });
    c = c1;
  }
  const hero = G.session.hero;
  const MODES = [
    { name: 'standing jump, hold Z', runup: 0, hold: true },
    { name: 'standing jump, tap Z', runup: 0, hold: false },
    { name: 'walk 40px then jump, hold Z', runup: 40, hold: true },
    { name: 'run 100px then jump, hold Z', runup: 100, hold: true },
    { name: 'run 100px then jump, tap Z', runup: 100, hold: false },
    { name: 'sprint 220px then jump, hold Z', runup: 220, hold: true },
    { name: 'dash + jump, hold Z', runup: 60, hold: true, dash: true },
  ];
  function trial(pit, mode) {
    w = fresh();
    const p = w.player, gy = pit.leftY;
    if (gy === null) return { ok: null, why: 'no ground on the left' };
    const sx = Math.max(14, pit.x0 - 3 - mode.runup);
    const sy = L.groundAt(sx, gy - 100, 260);   // ramps and slopes are followed, not skipped
    if (sy === null) return { ok: null, why: 'no ground at the run-up start' };
    p.x = sx; p.y = sy; p.vx = p.vy = 0; p.onGround = true; p.face = 1;
    w.snapCamera();
    let jumped = false, dashed = false, jumpAt = 0, result = null, startX = p.x;
    for (let f = 0; f < 420 && !result; f++) {
      for (const k in keys) keys[k] = 0; for (const k in press) press[k] = 0;
      keys.right = 1;
      if (mode.dash && !dashed && p.x >= pit.x0 - 3 - 36 && p.onGround) { press.dash = 1; dashed = true; }
      if (!jumped && p.x >= pit.x0 - 3 && (p.onGround || p.coyote > 0)) { press.jump = 1; keys.jump = 1; jumped = true; jumpAt = f; }
      else if (jumped && mode.hold && f - jumpAt < 45 && p.vy < 0) keys.jump = 1;
      else if (jumped && !mode.hold && f - jumpAt < 3) keys.jump = 1;
      G.step(1);
      if (p.state === 'dead' || p.y > gy + 70) result = { ok: false, x: Math.round(p.x), y: Math.round(p.y) };
      else if (jumped && p.onGround && p.x > pit.x1 + 4) result = { ok: true, x: Math.round(p.x), y: Math.round(p.y) };
    }
    return result || { ok: false, why: 'timeout' };
  }
  for (const pit of pits) {
    pit.trials = [];
    for (const mode of MODES) { const r = trial(pit, mode); pit.trials.push(Object.assign({ mode: mode.name }, r)); }
  }
  return { hero, levelW: L.w, pits };
}

// helpers called from Node through page.evaluate -------------------------------------------------
function pageRun(n) {
  const QA = window.__qa;
  const c = document.getElementById('screen'), ctx = c.getContext('2d');
  // drawing consumes Math.random (screen shake): restore the generator so runs stay reproducible
  const draw = () => { const st = window.__rng.get(); G.game.scene.draw(ctx); window.__rng.set(st); };
  for (let i = 0; i < n && !QA.done; i++) {
    if (QA.steps % 8 === 0) {
      const t0 = performance.now();
      G.step(1); draw();
      QA.perf.push(performance.now() - t0);
    } else G.step(1);
  }
  draw();
  return { steps: QA.steps, done: QA.done };
}
function pageState() {
  const QA = window.__qa, sc = G.game.scene, w = sc.world;
  return {
    steps: QA.steps, done: QA.done, attempt: QA.attempt, scene: sc.constructor.name,
    x: w ? Math.round(w.player.x) : null, y: w ? Math.round(w.player.y) : null,
    hp: w ? Math.round(w.player.hp) : null, lives: G.session ? G.session.lives : null,
    levelW: w ? w.level.w : null, raf: window.__raf || 0,
  };
}

// ---------------------------------------------------------------------------------------
// Node: orchestration
// ---------------------------------------------------------------------------------------
async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { process.stdout.write(HELP); return; }
  const root = path.resolve(__dirname, '..');
  const url = 'file://' + path.join(root, 'index.html') + '?stage=' + o.stage;
  const errors = [];
  const t0 = Date.now();
  const browser = await chromium.launch({ args: ['--mute-audio'] });
  const context = await browser.newContext({ viewport: { width: 960, height: 672 } });
  const page = await context.newPage();
  page.on('console', (m) => {
    const ty = m.type();
    if (ty === 'error' || ty === 'warning') errors.push({ kind: 'console.' + ty, text: m.text().slice(0, 400), at: m.location() && m.location().url ? path.basename(m.location().url) + ':' + m.location().lineNumber : '' });
  });
  page.on('pageerror', (e) => errors.push({ kind: 'pageerror', text: String(e && e.stack || e).slice(0, 600) }));
  page.on('requestfailed', (r) => errors.push({ kind: 'requestfailed', text: r.url().slice(-120) }));

  await page.addInitScript(({ hero, difficulty, seed }) => {
    try {
      localStorage.setItem('hotfix.hero', JSON.stringify(hero));
      if (difficulty) localStorage.setItem('hotfix.difficulty', JSON.stringify({ easy: 0, normal: 1, hard: 2 }[difficulty] ?? 1));
    } catch (e) { /* storage may be blocked */ }
    let s = seed >>> 0;
    Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    window.__rng = { get: () => s, set: (v) => { s = v; } };
    window.__raf = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => raf((ts) => { window.__raf++; f(ts); });
  }, { hero: o.hero, difficulty: o.difficulty, seed: o.seed });

  await page.goto(url);
  await page.waitForFunction(() => window.G && G.game && G.game.scene && G.game.scene.constructor.name === 'Play' && G.game.scene.world, null, { timeout: 60000 });

  if (o.probe) {
    const res = await page.evaluate(`(${pageProbe.toString()})(${o.stage})`);
    await browser.close();
    const out = { stage: o.stage, hero: o.hero, errors: errors, probe: res };
    if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(out, null, 2)); }
    if (!o.quiet) {
      process.stdout.write(`=== pit probe: stage ${o.stage}, hero ${res.hero} ===\n`);
      if (!res.pits.length) process.stdout.write('no pits\n');
      for (const pit of res.pits) {
        process.stdout.write(`pit x ${pit.x0}-${pit.x1} (${pit.width}px wide)${pit.plats.length ? ' with platforms ' + pit.plats.join(' ') : ''}\n`);
        for (const t of pit.trials) process.stdout.write(`   ${t.ok === null ? 'n/a ' : t.ok ? 'OK  ' : 'FAIL'} ${t.mode}\n`);
      }
    }
    return;
  }
  const gifMax = Math.round(o.gifSeconds * o.gifFps);
  const cfg = { stage: o.stage, boss: o.boss, seed: o.seed, lives: o.lives, maxAttempts: o.maxAttempts, stuckAbort: o.stuckAbort, gif: !!o.gif, gifFps: o.gifFps, gifMax };
  await page.evaluate(`(${installBot.toString()})(${JSON.stringify(cfg)})`);
  await page.evaluate(`window.__pageRun = ${pageRun.toString()}; window.__pageState = ${pageState.toString()};`);

  // 1) real-time phase: measure the true rAF frame rate with the game running, then reload so
  //    the measured run starts from the same state every time (deterministic for a seed)
  const rt = {};
  const r0 = await page.evaluate(() => ({ raf: window.__raf, t: performance.now(), steps: window.__qa.steps }));
  await page.waitForTimeout(o.realtime ? 3000 : 2500);
  const r1 = await page.evaluate(() => ({ raf: window.__raf, t: performance.now(), steps: window.__qa.steps }));
  rt.rafFps = +((r1.raf - r0.raf) / ((r1.t - r0.t) / 1000)).toFixed(1);
  rt.simStepsPerSec = +((r1.steps - r0.steps) / ((r1.t - r0.t) / 1000)).toFixed(1);
  if (!o.realtime) {
    await page.goto(url);
    await page.waitForFunction(() => window.G && G.game && G.game.scene && G.game.scene.constructor.name === 'Play' && G.game.scene.world, null, { timeout: 60000 });
    await page.evaluate(`(${installBot.toString()})(${JSON.stringify(cfg)})`);
    await page.evaluate(`window.__pageRun = ${pageRun.toString()}; window.__pageState = ${pageState.toString()};`);
  }

  if (o.shots) fs.mkdirSync(o.shots, { recursive: true });
  const shotNames = [];
  const tag = `s${o.stage}${o.boss ? 'b' : ''}-${o.hero}`;
  async function shot(label) {
    if (!o.shots) return;
    const st = await page.evaluate('window.__pageState()');
    const name = `${tag}-${String(Math.round(st.steps / 60)).padStart(4, '0')}s${label ? '-' + label : ''}.png`;
    await page.locator('#screen').screenshot({ path: path.join(o.shots, name) });
    shotNames.push(name);
  }

  // 2) fast phase: step the simulation ourselves (rAF stopped), a chunk at a time
  if (!o.realtime) await page.evaluate(() => { window.requestAnimationFrame = () => 0; window.__qa.fast = true; });
  let nextShot = o.shotEvery * 60, lastEvents = 0, st;
  const limit = o.seconds * 60;
  const wall0 = Date.now();
  for (;;) {
    if (o.realtime) { await page.waitForTimeout(500); st = await page.evaluate('window.__pageState()'); }
    else st = await page.evaluate('window.__pageRun(' + (o.shots ? 12 : 30) + ')').then(() => page.evaluate('window.__pageState()'));
    if (st.steps >= nextShot) { await shot(''); nextShot += o.shotEvery * 60; }
    if (o.shots) { // key moments
      const evs = await page.evaluate(() => window.__qa.events.map((e) => e.msg));
      for (let i = lastEvents; i < evs.length; i++) if (['death', 'arena start', 'boss fight starts', 'stuck 10s', 'stage clear', 'boss defeated', 'pit jump', 'platform hop'].includes(evs[i])) await shot(evs[i].replace(/\s+/g, '_'));
      lastEvents = evs.length;
    }
    if (st.done || st.steps >= limit) break;
  }
  const wallSec = (Date.now() - wall0) / 1000;
  const outcome = st.done || 'timeout';
  if (o.shots && outcome !== 'clear') await shot('end');

  // 3) collect
  const qa = await page.evaluate(() => {
    const Q = window.__qa;
    const p = [...Q.perf].sort((a, b) => a - b);
    const avg = p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0;
    const w = G.game.scene.world;
    return {
      steps: Q.steps, attempts: Q.attempt, deaths: Q.deaths, gameovers: Q.gameovers, arenas: Q.arenas, boss: Q.boss, stuck: Q.stuck,
      maxAttackers: Q.maxAttackers, maxAttackersAt: Q.maxAttackersAt, attackerHist: Q.attackerHist, maxX: Math.round(Q.maxX), minHp: Q.minHp === null ? null : Math.round(Q.minHp),
      trace: Q.trace, events: Q.events, botErrors: Q.botErrors, stats: Q.stats,
      actions: { jumps: Q.jumps, dashes: Q.dashes, attacks: Q.attacks, specials: Q.specials },
      perf: p.length ? { samples: p.length, avgMs: +avg.toFixed(2), p95Ms: +p[Math.floor(p.length * 0.95)].toFixed(2), maxMs: +p[p.length - 1].toFixed(2) } : null,
      levelW: Q.levelW, bossArenaX0: w && w.bossArena ? w.bossArena.x0 : null,
      arenaDefs: w ? w.arenas.map((a) => ({ x0: a.x0, x1: a.x1 })) : [],
      gifFrames: Q.frames.length, gifEvery: Q.gifEvery,
      stageName: G.Stages[G.session.stage] ? G.Stages[G.session.stage].name : '',
    };
  });

  // GIF
  let gifInfo = null;
  if (o.gif && qa.gifFrames > 0) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'playtest-'));
    const frames = await page.evaluate(() => window.__qa.frames);
    frames.forEach((d, i) => fs.writeFileSync(path.join(tmp, String(i).padStart(5, '0') + '.png'), Buffer.from(d.split(',')[1], 'base64')));
    fs.mkdirSync(path.dirname(path.resolve(o.gif)), { recursive: true });
    const enc = (scale) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(o.gifFps), '-i', path.join(tmp, '%05d.png'),
      '-vf', `scale=${320 * scale}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none`, '-loop', '0', o.gif]);
    enc(2);
    let size = fs.statSync(o.gif).size;
    let scale = 2;
    if (size > 8 * 1024 * 1024) { enc(1); scale = 1; size = fs.statSync(o.gif).size; }
    gifInfo = { path: o.gif, bytes: size, scale, frames: frames.length, timelapse: +(qa.gifEvery / Math.max(1, Math.round(60 / o.gifFps))).toFixed(1) };
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  await browser.close();

  // report ------------------------------------------------------------------------------------------
  const dedupErr = [];
  const seen = new Map();
  for (const e of errors) { const k = e.kind + '|' + e.text; if (seen.has(k)) seen.get(k).count++; else { const r = Object.assign({ count: 1 }, e); seen.set(k, r); dedupErr.push(r); } }
  const report = {
    stage: o.stage, stageName: qa.stageName, boss: o.boss, hero: o.hero, difficulty: o.difficulty || 'default', seed: o.seed,
    outcome, cleared: outcome === 'clear', simSeconds: +(qa.steps / 60).toFixed(1), wallSeconds: +wallSec.toFixed(1), totalWallSeconds: +((Date.now() - t0) / 1000).toFixed(1),
    attempts: qa.attempts, gameovers: qa.gameovers, deaths: qa.deaths,
    arenas: qa.arenas, boss_fight: qa.boss, arenaDefs: qa.arenaDefs, bossArenaX0: qa.bossArenaX0,
    maxAttackers: qa.maxAttackers, maxAttackersAt: qa.maxAttackersAt, attackerHist: qa.attackerHist,
    fps: Object.assign({}, rt, qa.perf ? { frameMsAvg: qa.perf.avgMs, frameMsP95: qa.perf.p95Ms, frameMsMax: qa.perf.maxMs, headroomFps: +(1000 / Math.max(0.01, qa.perf.avgMs)).toFixed(0) } : {}),
    softlockCandidates: qa.stuck, maxX: qa.maxX, levelWidth: qa.levelW, minHp: qa.minHp,
    errors: dedupErr, botErrors: qa.botErrors, events: qa.events, stats: qa.stats, actions: qa.actions,
    screenshots: shotNames, gif: gifInfo, trace: qa.trace,
  };
  if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(report, null, 2)); }
  if (!o.quiet) printSummary(report);
  process.exitCode = report.cleared ? 0 : 1;
}

function printSummary(r) {
  const L = [];
  L.push(`=== HOTFIX playtest: stage ${r.stage} ${r.stageName}${r.boss ? ' (boss start)' : ''}, hero ${r.hero}, seed ${r.seed} ===`);
  L.push(`outcome: ${r.outcome.toUpperCase()}   sim ${r.simSeconds}s (wall ${r.wallSeconds}s)   attempts ${r.attempts}   furthest x ${r.maxX}/${r.levelWidth}`);
  L.push(`deaths: ${r.deaths.length}` + r.deaths.map((d) => `\n  - t${d.t}s x${d.x} y${d.y} ${d.cause}${d.bossHp !== null ? ' (boss hp ' + d.bossHp + ')' : ''}`).join(''));
  for (const a of r.arenas) L.push(`arena ${a.idx}: ${a.cleared ? 'cleared in ' + a.seconds + 's' : 'NOT cleared'} (attempt ${a.attempt}, max attackers ${a.maxAttackers})`);
  if (r.boss_fight) L.push(`boss ${r.boss_fight.type}: ${r.boss_fight.defeated ? 'defeated in ' + r.boss_fight.seconds + 's' : 'NOT defeated (boss hp ' + r.boss_fight.hpFrac + ')'}, lowest player hp ${Math.round(r.boss_fight.minPlayerHp)}`);
  L.push(`max enemies attacking at once: ${r.maxAttackers}`);
  L.push(`fps: rAF ${r.fps.rafFps}` + (r.fps.frameMsAvg ? `, step+draw ${r.fps.frameMsAvg}ms avg / ${r.fps.frameMsP95}ms p95 (headroom ~${r.fps.headroomFps} fps)` : ''));
  L.push(`softlock candidates (>10s stationary): ${r.softlockCandidates.length}` + r.softlockCandidates.map((s) => `\n  - t${s.t}s x${s.x} y${s.y} locked=${s.locked} arena=${s.arena} enemies=${s.enemies.map((e) => e.type + '@' + e.x + ',' + e.y + '/' + e.state).join(' ')}`).join(''));
  L.push(`errors: ${r.errors.length}` + r.errors.map((e) => `\n  - ${e.kind} x${e.count}: ${e.text.split('\n')[0]}`).join(''));
  if (r.botErrors.length) L.push('BOT ERRORS: ' + r.botErrors[0]);
  if (r.gif) L.push(`gif: ${r.gif.path} (${(r.gif.bytes / 1048576).toFixed(1)} MB, ${r.gif.frames} frames, scale ${r.gif.scale}x${r.gif.timelapse > 1 ? ', timelapse x' + r.gif.timelapse : ''})`);
  process.stdout.write(L.join('\n') + '\n');
}

main().catch((e) => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(2); });
