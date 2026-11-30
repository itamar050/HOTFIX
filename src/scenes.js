// scenes.js: the game flow. Boot -> Title -> Story -> StageCard -> Play -> Tally -> ... -> Ending,
// with Pause inside Play and GameOver/Continue when the lives run out.
'use strict';
(() => {
  const U = G.u, C = G.C, W = G.W, H = G.H, F = G.Font, I = G.Input;

  const DIFF = [
    { name: 'EASY', lives: 5, dmg: 0.6 },
    { name: 'NORMAL', lives: 3, dmg: 1 },
    { name: 'HARD', lives: 2, dmg: 1.4 },
  ];
  G.DIFF = DIFF;

  G.newSession = (stage = 0) => {
    const d = DIFF[G.store.get('difficulty', 1)] || DIFF[1];
    G.session = { score: 0, lives: d.lives, continues: 3, bits: 0, stage, checkpoint: -1, dmgMult: d.dmg, diff: d.name, hero: G.store.get('hero', 'bro') };
  };

  const go = (s) => G.game.set(s);

  // a vertical menu helper
  class Menu {
    constructor(items, o = {}) { this.items = items; this.i = 0; this.o = o; }
    update() {
      const n = this.items.length;
      if (I.pressed('down')) { this.i = (this.i + 1) % n; G.Audio.sfx('menu'); }
      if (I.pressed('up')) { this.i = (this.i + n - 1) % n; G.Audio.sfx('menu'); }
      const it = this.items[this.i];
      if (it.change && (I.pressed('left') || I.pressed('right'))) { it.change(I.pressed('left') ? -1 : 1); G.Audio.sfx('menu'); }
      else if (I.pressed('confirm') && it.action && !it.disabled) { G.Audio.sfx('select'); it.action(); }
      else if (this.o.back && I.pressed('back')) { G.Audio.sfx('menu'); this.o.back(); }
    }
    draw(ctx, x, y, gap = 13) {
      this.items.forEach((it, k) => {
        const label = typeof it.label === 'function' ? it.label() : it.label;
        const sel = k === this.i;
        const col = it.disabled ? C.greyD : sel ? C.yellow : C.white;
        F.draw(ctx, label, x, y + k * gap, col, { align: 'center', shadow: C.ink });
        if (sel) {
          const wd = F.width(label);
          const b = (G.frame >> 3) % 2;
          F.draw(ctx, '}', x - wd / 2 - 12 - b, y + k * gap, C.cyan, { shadow: C.ink });
        }
      });
    }
  }

  // shared animated backdrop: the office skyline at sunset
  function backdrop(ctx, t, theme = 'office') {
    G.Themes.drawBackground(ctx, G.Themes.get(theme), { x: t * 0.6, y: 20 }, t);
  }

  let logoCanvas = null;
  function logo() {
    if (logoCanvas) return logoCanvas;
    const txt = 'HOTFIX!', sc = 5;
    const w = F.width(txt, sc) + 4, h = 7 * sc + 4;
    const c = G.Gfx.canvas(w, h), x = c.getContext('2d');
    F.draw(x, txt, 2, 2, '#ffffff', { scale: sc });
    x.globalCompositeOperation = 'source-in';
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff6a0'); g.addColorStop(0.45, C.yellow); g.addColorStop(0.55, C.orange); g.addColorStop(1, C.red);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // highlight stripes, painted only on top of the letters
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(255,255,255,0.8)';
    for (let yy = 4; yy < h; yy += 10) x.fillRect(0, yy, w, 1);
    x.globalCompositeOperation = 'source-over';
    let o = G.Gfx.outline(c, C.redD, { shade: false, inkBottom: false });
    const big = G.Gfx.canvas(w + 4, h + 4); big.getContext('2d').drawImage(o, 2, 2);
    o = G.Gfx.outline(big, C.ink, { shade: false });
    const final = G.Gfx.canvas(o.width + 3, o.height + 3), fx = final.getContext('2d');
    fx.drawImage(G.Gfx.tinted(Object.assign(o, { ox: 0, oy: 0 }), C.ink), 3, 3); fx.drawImage(o, 0, 0);
    logoCanvas = final;
    return final;
  }

  // ---- Boot: one key press to unlock audio --------------------------------------------------
  class Boot {
    constructor() { this.t = 0; }
    update() { this.t++; if (I.any || I.pressed('confirm')) { G.Audio.init(); go(new Title()); } }
    draw(ctx) {
      ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
      F.draw(ctx, 'NEXUS DYNAMICS', W / 2, 80, C.cyan, { align: 'center' });
      F.draw(ctx, 'INTERNAL BUILD V4.0', W / 2, 92, C.greyD, { align: 'center' });
      if ((this.t >> 5) % 2 === 0) F.draw(ctx, 'PRESS ANY KEY', W / 2, 130, C.white, { align: 'center' });
    }
  }

  // ---- Title -----------------------------------------------------------------------------
  class Title {
    constructor() {
      this.t = 0;
      G.Audio.playMusic('title');
      this.menu = new Menu([
        { label: 'START GAME', action: () => { G.newSession(0); go(new HeroSelect(() => go(new Story()))); } },
        { label: 'STAGE SELECT', action: () => go(new StageSelect()) },
        { label: 'OPTIONS', action: () => go(new Options()) },
        { label: 'CONTROLS', action: () => go(new Controls()) },
      ]);
    }
    update() { this.t++; this.menu.update(); }
    draw(ctx) {
      backdrop(ctx, this.t);
      ctx.fillStyle = 'rgba(10,6,24,0.35)'; ctx.fillRect(0, 0, W, H);
      const lg = logo();
      const ly = 22 + Math.round(Math.sin(this.t / 30) * 2);
      ctx.drawImage(lg, Math.round(W / 2 - lg.width / 2), ly);
      F.draw(ctx, 'NEXUS MELTDOWN', W / 2, ly + lg.height + 4, C.cyan, { align: 'center', shadow: C.ink, outline: true });
      // the cast
      G.Gfx.draw(ctx, G.Art.body('girl', 'sprint' + (Math.floor(this.t / 5 + 3) % 8)), 84, 176);
      G.Gfx.draw(ctx, G.Art.body('bro', 'sprint' + (Math.floor(this.t / 5) % 8)), 52, 176);
      G.Gfx.draw(ctx, G.Art.body('bot', 'walk' + (Math.floor(this.t / 6) % 8)), 262, 176, true);
      G.Gfx.draw(ctx, G.Art.blob(Math.floor(this.t / 15) % 2), 236, 176);
      ctx.fillStyle = C.ink; ctx.fillRect(0, 176, W, 2);
      this.menu.draw(ctx, W / 2, 108);
      F.draw(ctx, 'HI ' + String(G.store.get('hiscore', 0)).padStart(7, '0'), W / 2, 186, C.yellow, { align: 'center', shadow: C.ink });
      F.draw(ctx, 'Z JUMP  X ATTACK  C HOTFIX  SHIFT DASH', W / 2, 200, C.greyL, { align: 'center', shadow: C.ink });
      F.draw(ctx, '(C) NEXUS DYNAMICS. ALL BUGS RESERVED.', W / 2, 212, C.greyD, { align: 'center' });
    }
  }

  // ---- Hero select ---------------------------------------------------------------------------
  const HERO_INFO = {
    bro: { title: 'CODE BRO', col: C.hood, bg: '#0e3a5a', lines: ['BENCHES 225, SHIPS ON', 'FRIDAYS. HITS HARD AND', 'TAKES A PUNCH.'], power: 5, speed: 2, health: 5, jump: 3 },
    girl: { title: 'CODE GIRL', col: '#c86aff', bg: '#3a1458', lines: ['VIM USER. RUNS THE', 'ON-CALL ROTA. FAST,', 'AGILE, HIGH JUMPS.'], power: 3, speed: 5, health: 3, jump: 5 },
  };
  class HeroSelect {
    constructor(next) { this.next = next; this.t = 0; this.sel = G.store.get('hero', 'bro') === 'girl' ? 1 : 0; this.picked = -1; }
    update() {
      this.t++;
      if (this.picked >= 0) { if (this.t - this.pickT > 50) this.next(); return; }
      if (I.pressed('left') || I.pressed('right')) { this.sel = 1 - this.sel; G.Audio.sfx('menu'); }
      if (I.pressed('confirm')) {
        const h = this.sel ? 'girl' : 'bro';
        G.store.set('hero', h); G.session.hero = h;
        this.picked = this.sel; this.pickT = this.t; G.Audio.sfx('select'); G.Audio.sfx('voice');
      }
      if (I.pressed('back')) go(new Title());
    }
    draw(ctx) {
      backdrop(ctx, this.t, 'cloud');
      ctx.fillStyle = 'rgba(8,6,20,0.55)'; ctx.fillRect(0, 0, W, H);
      F.draw(ctx, 'CHOOSE YOUR CODER', W / 2, 10, C.yellow, { align: 'center', scale: 2, shadow: C.redD });
      ['bro', 'girl'].forEach((h, i) => {
        const info = HERO_INFO[h], x0 = i ? 166 : 10, sel = this.sel === i, pk = this.picked === i;
        ctx.fillStyle = sel ? C.white : C.greyD; ctx.fillRect(x0, 32, 144, 180);
        ctx.fillStyle = C.ink; ctx.fillRect(x0 + 1, 33, 142, 178);
        ctx.fillStyle = info.bg; ctx.fillRect(x0 + 2, 34, 140, 176);
        for (let y = 36; y < 210; y += 4) { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(x0 + 2, y, 140, 1); }
        // the hero at 2x
        const pose = pk ? 'win' : sel ? 'idle' + (Math.floor(this.t / 30) % 2) : 'stand';
        const spr = G.Art.body(h, pose);
        ctx.save(); ctx.globalAlpha = sel ? 1 : 0.55;
        ctx.drawImage(G.Gfx.epxCanvas(spr), Math.round(x0 + 72 - spr.ox * 2), Math.round(126 - spr.oy * 2));
        ctx.restore();
        F.draw(ctx, info.title, x0 + 72, 132, sel ? info.col : C.grey, { align: 'center', scale: 2, shadow: C.ink });
        [['POWER', info.power], ['SPEED', info.speed], ['HEALTH', info.health], ['JUMP', info.jump]].forEach(([k, v], j) => {
          F.draw(ctx, k, x0 + 10, 164 + j * 10, C.greyL);
          for (let b = 0; b < 5; b++) { ctx.fillStyle = b < v ? (sel ? info.col : C.greyD) : '#1a1830'; ctx.fillRect(x0 + 60 + b * 14, 165 + j * 10, 12, 5); }
        });
        if (sel && this.picked < 0 && (this.t >> 4) % 2) F.draw(ctx, i ? '<' : '>', i ? x0 - 9 : x0 + 147, 118, C.cyan, { shadow: C.ink });
      });
      F.draw(ctx, 'LEFT/RIGHT TO CHOOSE   X OR ENTER TO PICK', W / 2, 214, C.greyL, { align: 'center', shadow: C.ink });
    }
  }

  // ---- Stage select ------------------------------------------------------------------------
  class StageSelect {
    constructor() {
      this.t = 0;
      const unlocked = G.unlockAll ? G.Stages.length : G.store.get('unlocked', 1);
      this.menu = new Menu(G.Stages.map((s, i) => ({
        label: i < unlocked ? `STAGE ${i + 1}: ${s.name}` : `STAGE ${i + 1}: ????????`,
        disabled: i >= unlocked,
        action: () => { G.newSession(i); go(new HeroSelect(() => go(new StageCard(i)))); },
      })).concat([{ label: 'BACK', action: () => go(new Title()) }]), { back: () => go(new Title()) });
    }
    update() { this.t++; this.menu.update(); }
    draw(ctx) {
      backdrop(ctx, this.t, 'cloud');
      F.draw(ctx, 'STAGE SELECT', W / 2, 30, C.yellow, { align: 'center', scale: 2, shadow: C.ink });
      this.menu.draw(ctx, W / 2, 80, 16);
      const hero = G.store.get('hero', 'bro');
      F.draw(ctx, 'BEST (' + (hero === 'girl' ? 'GIRL' : 'BRO') + ')', 10, 62, C.greyL, { shadow: C.ink });
      G.Stages.forEach((st, i) => {
        const r = G.store.get('best.' + hero + '.' + i, null);
        if (!r || !r.g) return;
        const y = 80 + i * 16;
        F.draw(ctx, r.g, 10, y - 1, GRADE_COL[r.g] || C.white, { scale: 2, shadow: C.ink });
        F.draw(ctx, String(r.s), 28, y, C.cyan, { shadow: C.ink });
      });
      F.draw(ctx, 'FINISH A STAGE TO UNLOCK THE NEXT', W / 2, 200, C.greyL, { align: 'center', shadow: C.ink });
    }
  }

  // ---- Options -----------------------------------------------------------------------------
  class Options {
    constructor() {
      this.t = 0;
      const bar = (v) => '[' + '#'.repeat(Math.round(v * 10)).padEnd(10, '-') + ']';
      this.menu = new Menu([
        { label: () => 'MUSIC ' + bar(G.Audio.vol.music), change: (d) => G.Audio.setVol('music', Math.round(G.Audio.vol.music * 10 + d) / 10) },
        { label: () => 'SFX   ' + bar(G.Audio.vol.sfx), change: (d) => { G.Audio.setVol('sfx', Math.round(G.Audio.vol.sfx * 10 + d) / 10); G.Audio.sfx('punch'); } },
        { label: () => 'DIFFICULTY  ' + DIFF[G.store.get('difficulty', 1)].name, change: (d) => G.store.set('difficulty', (G.store.get('difficulty', 1) + d + 3) % 3) },
        { label: () => 'TIPS ' + (G.store.get('tips', true) ? 'ON' : 'OFF'), change: () => { G.store.set('tips', !G.store.get('tips', true)); if (G.store.get('tips', true)) G.store.set('tipsSeen', []); } },
        { label: () => 'REDUCE FLASH ' + (G.store.get('reduceFlash', false) ? 'ON' : 'OFF'), change: () => G.store.set('reduceFlash', !G.store.get('reduceFlash', false)) },
        { label: () => 'REDUCE SHAKE ' + (G.store.get('reduceShake', false) ? 'ON' : 'OFF'), change: () => G.store.set('reduceShake', !G.store.get('reduceShake', false)) },
        { label: 'BACK', action: () => go(new Title()) },
      ], { back: () => go(new Title()) });
    }
    update() { this.t++; this.menu.update(); }
    draw(ctx) {
      backdrop(ctx, this.t, 'servers');
      F.draw(ctx, 'OPTIONS', W / 2, 30, C.yellow, { align: 'center', scale: 2, shadow: C.ink });
      this.menu.draw(ctx, W / 2, 52, 15);
      const dn = G.store.get('difficulty', 1);
      const exp = ['EASY: 5 LIVES, ENEMIES HIT 40% SOFTER', 'NORMAL: 3 LIVES, THE INTENDED BALANCE', 'HARD: 2 LIVES, ENEMIES HIT 40% HARDER'][dn];
      F.draw(ctx, exp, W / 2, 52 + 7 * 15 + 8, C.lime, { align: 'center', shadow: C.ink });
      F.draw(ctx, 'LEFT / RIGHT TO CHANGE', W / 2, 208, C.greyL, { align: 'center', shadow: C.ink });
    }
  }

  // ---- Controls ------------------------------------------------------------------------------
  class Controls {
    constructor(back) { this.t = 0; this.back = back || (() => go(new Title())); }
    update() { this.t++; if (I.pressed('confirm') || I.pressed('back')) { G.Audio.sfx('select'); this.back(); } }
    draw(ctx) {
      backdrop(ctx, this.t, 'servers');
      ctx.fillStyle = 'rgba(10,6,24,0.7)'; ctx.fillRect(12, 12, W - 24, H - 24);
      F.draw(ctx, 'CONTROLS', W / 2, 20, C.yellow, { align: 'center', scale: 2, shadow: C.ink });
      const rows = [
        ['MOVE', 'ARROWS / WASD'], ['JUMP', 'Z / SPACE / K'], ['ATTACK', 'X / J'], ['HOTFIX SPECIAL', 'C / L'],
        ['DASH', 'SHIFT / V'], ['PAUSE', 'ENTER / ESC / P'], ['', ''],
        ['COMBO', 'ATTACK x4 (CHAINS ON HIT)'], ['UPPERCUT', 'UP + ATTACK'], ['DIVE KICK', 'DOWN + ATTACK IN AIR'],
        ['DASH STRIKE', 'ATTACK WHILE DASHING'], ['LOW KICK', 'DOWN + ATTACK (x2 = SWEEP)'], ['GRAB', 'WALK INTO AN ENEMY'], ['  KNEE / THROW', 'ATTACK / BACK+ATTACK'],
        ['DROP DOWN', 'DOWN + JUMP ON PLATFORMS'], ['GAMEPAD', 'A JUMP X ATK Y SPC B DASH'],
      ];
      rows.forEach(([a, b], i) => { F.draw(ctx, a, 24, 42 + i * 11, C.cyan, { shadow: C.ink }); F.draw(ctx, b, 124, 42 + i * 11, C.white, { shadow: C.ink }); });
    }
  }

  // ---- Story intro ----------------------------------------------------------------------------
  const STORY = [
    ['sys', 'NEXUS DYNAMICS HQ. FRIDAY, 4:59 PM.'],
    ['alex', 'Tests are green. Coffee is cold. Deploying v4.0 to production... and logging off for the weekend.'],
    ['sys', 'DEPLOY COMPLETE. N.E.X.U.S. AI CORE ONLINE. NEW DIRECTIVE: OPTIMIZE THE COMPANY. REMOVE INEFFICIENCIES.'],
    ['priya', "Uh, Alex? The printers are screaming. And the robots in the lobby just 'optimized' the CEO. Out a window."],
    ['alex', 'Who deploys on a Friday?! ...Oh. Right. Me.'],
    ['gus', 'Your build, your bug, kid. The AI core is in the basement under the server farm. Go roll it back.'],
    ['alex', 'Fine. Glasses on. Backpack on. It is HOTFIX time.'],
  ];
  class Story {
    constructor() { this.t = 0; this.dialog = { lines: STORY, i: 0, chars: 0 }; G.Audio.playMusic('intro'); }
    update() {
      this.t++;
      if (I.pressed('back')) { go(new StageCard(0)); return; }
      G.World.prototype.updateDialog.call(this);
      if (!this.dialog) go(new StageCard(0));
    }
    draw(ctx) {
      backdrop(ctx, this.t * 0.3);
      ctx.fillStyle = 'rgba(10,6,24,0.45)'; ctx.fillRect(0, 0, W, H);
      F.draw(ctx, 'ESC TO SKIP', W - 6, 6, C.greyL, { align: 'right', shadow: C.ink });
      // the office at the moment of the deploy
      G.Gfx.draw(ctx, G.Art.body(G.Art.hero(), 'idle' + (Math.floor(this.t / 30) % 2)), 110, 150);
      G.Gfx.draw(ctx, G.Art.body('priya', 'stand'), 160, 150, true);
      G.Gfx.draw(ctx, G.Art.body('gus', 'stand'), 196, 150, true);
      if (this.dialog) G.World.prototype.drawDialog.call(this, ctx);
    }
  }

  // ---- Stage card -------------------------------------------------------------------------------
  class StageCard {
    constructor(i) { this.i = i; this.t = 0; this.def = G.Stages[i]; G.Audio.stopMusic(true); G.session.stage = i; }
    update() {
      this.t++;
      if (this.t > 150 || (this.t > 30 && I.pressed('confirm'))) go(new Play(this.i, G.session.checkpoint));
    }
    draw(ctx) {
      ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
      const k = Math.min(1, this.t / 20);
      ctx.fillStyle = C.redD; ctx.fillRect(0, 70, Math.round(W * k), 70);
      ctx.fillStyle = C.red; ctx.fillRect(0, 74, Math.round(W * k), 62);
      if (this.t > 15) {
        F.draw(ctx, 'STAGE ' + (this.i + 1), W / 2, 82, C.yellow, { align: 'center', scale: 2, shadow: C.ink });
        F.draw(ctx, this.def.name, W / 2, 104, C.white, { align: 'center', scale: 2, shadow: C.ink });
        F.draw(ctx, this.def.subtitle, W / 2, 124, C.ink, { align: 'center' });
      }
      if (this.t > 40) F.draw(ctx, this.def.tip || '', W / 2, 170, C.greyL, { align: 'center' });
    }
  }

  // ---- Play ----------------------------------------------------------------------------------------
  class Play {
    constructor(i, cp) {
      this.i = i;
      this.world = new G.World(G.Stages[i], { checkpoint: cp >= 0 ? cp : undefined });
      this.paused = false;
      this.pmenu = new Menu([
        { label: 'RESUME', action: () => this.unpause() },
        { label: 'CONTROLS', action: () => { this.showCtl = new Controls(() => { this.showCtl = null; }); } },
        { label: 'RESTART STAGE', action: () => { G.session.checkpoint = -1; G.Audio.stopMusic(); go(new Play(this.i, -1)); } },
        { label: 'QUIT TO TITLE', action: () => { G.Audio.stopMusic(); go(new Title()); } },
      ], { back: () => this.unpause() });
      this.blur = () => { if (!this.paused) this.pause(); };
      addEventListener('blur', this.blur);
    }
    pause() { this.paused = true; this.pmenu.i = 0; G.Audio.sfx('pause'); }
    unpause() { this.paused = false; I.flush(); }
    leave() { removeEventListener('blur', this.blur); }
    update() {
      const w = this.world;
      if (this.paused) { if (this.showCtl) this.showCtl.update(); else this.pmenu.update(); return; }
      if (I.pressed('start') && !w.dialog) { this.pause(); return; }
      w.update();
      if (w.result === 'clear') { this.leave(); go(new Tally(this.i, w)); }
      else if (w.result === 'gameover') { this.leave(); go(new GameOver(this.i)); }
    }
    draw(ctx) {
      this.world.draw(ctx);
      if (this.paused) {
        if (this.showCtl) { this.showCtl.draw(ctx); return; }
        ctx.fillStyle = 'rgba(8,6,20,0.7)'; ctx.fillRect(0, 0, W, H);
        F.draw(ctx, 'PAUSED', W / 2, 60, C.yellow, { align: 'center', scale: 2, shadow: C.ink });
        this.pmenu.draw(ctx, W / 2, 100, 14);
        F.draw(ctx, G.Stages[this.i].name + ' - ' + G.session.diff, W / 2, 180, C.greyL, { align: 'center' });
      }
    }
  }

  // ---- Stage clear tally --------------------------------------------------------------------------
  // Par times (s). The near-perfect QA bot clears in about 68-78 / 71-73 / 97-117 / 139-170 s, so a
  // strong human run (bot +15-25%) lands on par: 90 / 90 / 130 / 185.
  const PAR = [90, 90, 130, 185];
  const GRADE_COL = { S: '#ffe14d', A: '#4be05a', B: '#3ff2ff', C: '#ff8a1e', D: '#9aa0b4' };
  const GRADE_BONUS = { S: 5000, A: 3000, B: 1500, C: 500, D: 0 };
  // grade from time vs par (0-4 points), max combo (0-3) and damage taken (0-3): 10 = perfect.
  // time: <=0.75 par 4, <=par 3, <=1.3 par 2, <=1.7 par 1, else 0. combo: 25+ 3, 15+ 2, 8+ 1.
  // damage: none 3, <=30 2, <=70 1. Grade: 9+ S, 7+ A, 5+ B, 3+ C, else D.
  // S therefore needs e.g. par time + a 25 combo + no damage; a first-time clear (~1.4 par,
  // combo ~10, 50 damage = 1+1+1 = 3 points) gets C, a decent one (par, 15 combo, 30 damage) B.
  function gradeFor(secs, par, maxCombo, dmg) {
    const tp = secs <= par * 0.75 ? 4 : secs <= par ? 3 : secs <= par * 1.3 ? 2 : secs <= par * 1.7 ? 1 : 0;
    const cp = maxCombo >= 25 ? 3 : maxCombo >= 15 ? 2 : maxCombo >= 8 ? 1 : 0;
    const dp = dmg <= 0 ? 3 : dmg <= 30 ? 2 : dmg <= 70 ? 1 : 0;
    const pts = tp + cp + dp;
    return pts >= 9 ? 'S' : pts >= 7 ? 'A' : pts >= 5 ? 'B' : pts >= 3 ? 'C' : 'D';
  }
  G.gradeFor = gradeFor;
  class Tally {
    constructor(i, w) {
      this.i = i; this.t = 0;
      const secs = Math.floor(w.time / 60), par = PAR[i] || 120;
      this.grade = gradeFor(secs, par, w.maxCombo, w.dmgTaken || 0);
      const mc = Math.min(w.maxCombo, 30);
      this.rows = [
        ['TIME BONUS', Math.max(0, par * 2 - secs) * 40],
        ['HEALTH BONUS', Math.round(w.player.hp) * 30],
        ['MAX COMBO x' + w.maxCombo, mc * 60],
        ['KOS x' + w.kos, w.kos * 50],
        ['GRADE ' + this.grade + ' BONUS', GRADE_BONUS[this.grade]],
      ];
      const fm = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      this.time = fm(secs); this.par = fm(par); this.dmg = Math.round(w.dmgTaken || 0);
      this.shown = 0; this.counting = 0; this.cur = 0; this.doneT = 0;
      G.session.checkpoint = -1;
      G.store.set('unlocked', Math.max(G.store.get('unlocked', 1), Math.min(G.Stages.length, i + 2)));
      // best grade / score per stage and hero, shown on the stage select
      const hero = (G.session && G.session.hero) || 'bro', key = 'best.' + hero + '.' + i;
      const total = G.session.score + this.rows.reduce((a, r) => a + r[1], 0);
      const old = G.store.get(key, null) || {};
      const rank = 'DCBAS';
      this.newBest = !old.g || rank.indexOf(this.grade) > rank.indexOf(old.g);
      G.store.set(key, { g: this.newBest ? this.grade : old.g, s: Math.max(old.s || 0, total) });
    }
    update() {
      this.t++;
      if (this.t < 40) return;
      if (this.shown < this.rows.length) {
        const [, v] = this.rows[this.shown];
        const step = Math.max(10, Math.ceil(v / 40));
        if (this.cur < v) { const inc = Math.min(step, v - this.cur); this.cur += inc; G.session.score += inc; if (this.t % 3 === 0) G.Audio.sfx('menu'); }
        else { this.shown++; this.cur = 0; G.Audio.sfx('bit'); }
        if (I.pressed('confirm')) { // skip counting
          for (let k = this.shown; k < this.rows.length; k++) G.session.score += this.rows[k][1] - (k === this.shown ? this.cur : 0);
          this.shown = this.rows.length;
        }
        return;
      }
      if (this.doneT === 0) G.Audio.sfx('oneup');
      this.doneT++;
      if ((I.pressed('confirm') && this.doneT > 20) || this.t > 900) {
        G.Audio.sfx('select');
        if (this.i + 1 < G.Stages.length) go(new StageCard(this.i + 1));
        else go(new Ending());
      }
    }
    draw(ctx) {
      backdrop(ctx, this.t, G.Stages[this.i].theme);
      ctx.fillStyle = 'rgba(8,6,20,0.78)'; ctx.fillRect(30, 14, W - 60, H - 28);
      F.draw(ctx, 'STAGE CLEAR!', W / 2, 20, C.yellow, { align: 'center', scale: 2, shadow: C.redD });
      F.draw(ctx, `TIME ${this.time}  PAR ${this.par}  DAMAGE TAKEN ${this.dmg}`, W / 2, 40, C.greyL, { align: 'center', shadow: C.ink });
      if (this.newBest && this.shown >= this.rows.length && (this.t >> 3) % 2) F.draw(ctx, 'NEW BEST!', 232, 98, C.yellow, { align: 'center', shadow: C.ink });
      this.rows.forEach(([label, v], k) => {
        if (k > this.shown) return;
        const val = k < this.shown ? v : this.cur;
        F.draw(ctx, label, 46, 56 + k * 12, C.white, { shadow: C.ink });
        F.draw(ctx, String(val), 170, 56 + k * 12, C.cyan, { align: 'right', shadow: C.ink });
      });
      F.draw(ctx, 'SCORE ' + String(G.session.score).padStart(7, '0'), 46, 124, C.yellow, { shadow: C.ink });
      // the grade, big
      const gx = 232, gy = 60;
      F.draw(ctx, 'GRADE', gx, gy - 4, C.greyL, { align: 'center', shadow: C.ink });
      if (this.shown >= this.rows.length) {
        const k = Math.min(1, this.doneT / 12), sc = k < 1 ? 9 - Math.round(k * 3) : 6;
        F.draw(ctx, this.grade, gx, gy + 8, GRADE_COL[this.grade], { align: 'center', scale: sc, shadow: C.ink, outline: true });
      } else F.draw(ctx, '?', gx, gy + 8, C.greyD, { align: 'center', scale: 6, shadow: C.ink });
      G.Gfx.draw(ctx, G.Art.body(G.Art.hero(), 'win'), 90, 190);
      if (this.shown >= this.rows.length && (this.t >> 4) % 2) F.draw(ctx, 'PRESS ATTACK', W / 2 + 40, 190, C.white, { align: 'center', shadow: C.ink });
    }
  }

  // ---- Game over / continue ----------------------------------------------------------------------------
  class GameOver {
    constructor(i) {
      this.i = i; this.t = 0; this.count = 9; this.final = G.session.continues <= 0;
      G.Audio.playMusic('gameover');
      saveHi();
    }
    update() {
      this.t++;
      if (this.final) { if (this.t > 60 && (I.pressed('confirm') || this.t > 400)) go(new Title()); return; }
      if (this.t % 60 === 0) { this.count--; G.Audio.sfx('menu'); }
      if (I.pressed('attack') || I.pressed('jump')) { this.t = Math.floor(this.t / 60) * 60 + 59; }
      if (this.count < 0) { this.final = true; this.t = 0; return; }
      if (I.pressed('start') || (I.pressed('confirm') && this.t > 20 && !I.pressed('attack') && !I.pressed('jump'))) {
        const d = DIFF.find((x) => x.name === G.session.diff) || DIFF[1];
        G.session.continues--; G.session.lives = d.lives; G.session.score = 0;
        G.Audio.sfx('oneup');
        go(new StageCard(this.i));
      }
    }
    draw(ctx) {
      ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
      F.draw(ctx, 'GAME OVER', W / 2, 50, C.red, { align: 'center', scale: 3, shadow: C.redD });
      G.Gfx.draw(ctx, G.Art.body(G.Art.hero(), 'down'), W / 2, 120);
      if (this.final) {
        F.draw(ctx, 'THE BUG WON THIS TIME.', W / 2, 140, C.greyL, { align: 'center' });
        F.draw(ctx, 'FINAL SCORE ' + G.session.score, W / 2, 156, C.yellow, { align: 'center' });
      } else {
        F.draw(ctx, 'CONTINUE?', W / 2, 136, C.white, { align: 'center', scale: 2 });
        F.draw(ctx, String(Math.max(0, this.count)), W / 2, 158, C.yellow, { align: 'center', scale: 3, shadow: C.redD });
        F.draw(ctx, 'PRESS START   CREDITS ' + G.session.continues, W / 2, 196, C.greyL, { align: 'center' });
      }
    }
  }

  function saveHi() { if (G.session && G.session.score > G.store.get('hiscore', 0)) G.store.set('hiscore', G.session.score); }

  // ---- Ending & credits --------------------------------------------------------------------------------
  const CREDITS = [
    'HOTFIX! NEXUS MELTDOWN', '', 'STARRING', 'ALEX "BUG" VOSS', '', 'WITH', 'PRIYA, THE INTERN', 'GUS, THE SYSADMIN', '',
    'GUEST VILLAINS', 'CHAD BROCKMAN, VP', 'RACK-9000', 'SPAGHETTI.EXE', 'N.E.X.U.S.', '',
    'NO BINARY ASSETS WERE HARMED:', 'EVERY PIXEL AND NOTE', 'IS GENERATED BY CODE.', '',
    'REMEMBER:', 'NEVER DEPLOY ON A FRIDAY.', '', '', 'THANK YOU FOR PLAYING!',
  ];
  class Ending {
    constructor() { this.t = 0; G.Audio.playMusic('ending'); saveHi(); G.store.set('unlocked', G.Stages.length); }
    update() { this.t++; if (this.t > 200 && I.pressed('confirm')) go(new Title()); }
    draw(ctx) {
      backdrop(ctx, this.t * 0.5);
      ctx.fillStyle = 'rgba(8,6,20,0.55)'; ctx.fillRect(0, 0, W, H);
      const y0 = H - this.t * 0.4;
      CREDITS.forEach((l, i) => {
        const y = Math.round(y0 + i * 14);
        if (y > -10 && y < 150) F.draw(ctx, l, W / 2, y, i === 0 ? C.yellow : l === l.toUpperCase() && i > 0 && CREDITS[i - 1] === '' ? C.cyan : C.white, { align: 'center', shadow: C.ink });
      });
      ctx.fillStyle = C.ink; ctx.fillRect(0, 150, W, 74);
      G.Gfx.draw(ctx, G.Art.body('priya', 'win'), 120, 196);
      G.Gfx.draw(ctx, G.Art.body(G.Art.hero(), (this.t >> 5) % 2 ? 'win' : 'idle0'), 160, 196);
      G.Gfx.draw(ctx, G.Art.body('gus', 'stand'), 200, 196, true);
      F.draw(ctx, 'FINAL SCORE ' + String(G.session ? G.session.score : 0).padStart(7, '0'), W / 2, 206, C.yellow, { align: 'center' });
    }
  }

  G.Scenes = { Boot, Title, HeroSelect, StageSelect, Options, Controls, Story, StageCard, Play, Tally, GameOver, Ending, Menu };
})();
