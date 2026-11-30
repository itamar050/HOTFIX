// enemies.js: the Enemy base class (shared hit reactions, knockdown, grab, throw, death)
// and the regular enemy types. Register new types in G.EnemyTypes (see README.md).
'use strict';
(() => {
  const U = G.u;

  // ---- G.Tokens: attack tokens, wave cap and spawn grace -----------------------------------
  // At most Tokens.MAX regular enemies may be in windup/attack at once (all types, bosses are
  // exempt but their minions are not). An enemy asks `this.canAttack(w)` before it starts an
  // attack and keeps its spacing when the answer is no. Tokens are not stored: they are derived
  // every time from the enemies' own states (Enemy.isAttacking), so a hurt, grabbed or dead
  // enemy gives its token back by itself and nothing can leak.
  // The 5-alive cap per wave is done by wrapping World.spawnArena (see install()): extra
  // spawns wait in w.pendingSpawns and come in when others die. No world.js change needed.
  const Tokens = {
    MAX: 2, GRACE: 40, CAP: 5, DELAY: 18,
    attackers(w, except) {
      let n = 0;
      for (const e of w.enemies) if (e !== except && !e.isBoss && e.isAttacking()) n++;
      return n;
    },
    // heavy hitters (Brutes) take turns: only one of them winds up at a time, so two of them
    // can't sandwich the player with 12-damage bashes
    free(w, e) {
      if (this.attackers(w, e) >= this.MAX) return false;
      if (e && e.heavy) for (const o of w.enemies) if (o !== e && o.heavy && !o.isBoss && o.isAttacking()) return false;
      return true;
    },
    // regular enemies alive in an arena (mini blobs and dying enemies do not count)
    alive(w, arena) {
      let n = 0;
      for (const e of w.enemies) if (e.inArena && e.arena === arena && !e.isBoss && !e.mini && !e.dead && !e.dying) n++;
      return n;
    },
    flush(w) {
      const q = w.pendingSpawns;
      if (!q || !q.length) return;
      if (w.clearT !== undefined) { q.length = 0; return; } // boss is down: no more minions
      while (q.length) {
        const n = this.alive(w, q[0].arena);
        if (n >= this.CAP) break;
        if (n > 0 && w.time - (w.lastPendingSpawn || -99) < this.DELAY) break;
        const s = q.shift();
        w.lastPendingSpawn = w.time;
        this.rawSpawn.call(w, s.type, s.side, s.arena);
      }
    },
    install() {
      if (!G.World || G.World.prototype.tokensInstalled) return;
      const P = G.World.prototype, spawn = P.spawnArena, upd = P.updateArenas;
      P.tokensInstalled = true;
      Tokens.rawSpawn = spawn;
      P.spawnArena = function (type, side, arena) {
        if (Tokens.alive(this, arena) >= Tokens.CAP || (this.pendingSpawns && this.pendingSpawns.length)) {
          (this.pendingSpawns = this.pendingSpawns || []).push({ type, side, arena });
          return null;
        }
        return spawn.call(this, type, side, arena);
      };
      P.updateArenas = function () { Tokens.flush(this); return upd.call(this); };
      // new enemy types: warm their sprites before the fight, and place map spawns 'i' (intern
      // rusher) and 't' (cable tangler), which world.js does not know about
      const build = P.build;
      P.build = function (cpIndex) {
        const styles = new Set();
        for (const a of this.def.arenas || []) for (const wv of a.waves) for (const sp of wv) { if (sp.startsWith('intern')) styles.add('intern'); if (sp.startsWith('tangler')) styles.add('tangler'); }
        for (const sp of this.level.spawns) if (Tokens.EXTRA_SPAWNS[sp.ch]) styles.add(Tokens.EXTRA_SPAWNS[sp.ch]);
        if (styles.size) G.Art.prewarm([...styles]);
        build.call(this, cpIndex);
        const cps = this.level.spawns.filter((q) => q.ch === 'K'), cp = cpIndex >= 0 ? cps[cpIndex] : null, skipX = cp ? cp.x : -1;
        for (const sp of this.level.spawns) {
          const type = Tokens.EXTRA_SPAWNS[sp.ch];
          if (!type || sp.x < skipX) continue;
          const e = new G.EnemyTypes[type](sp.x, sp.y); e.type = type; this.addEnemy(e);
        }
      };
    },
  };
  G.Tokens = Tokens;
  addEventListener('load', () => Tokens.install());

  // ---- readability: "!" icon over a winding-up enemy, light rim on the dark stages -----------
  // 9 px "!" on a 10x15 yellow plate with a black outline; `age` = frames since the windup
  // started, the first frame is drawn small and the second large (1-frame pop)
  function warnIcon(ctx, x, y, age = 99) {
    x = Math.round(x); y = Math.round(y) - ((G.frame >> 3) & 1);
    ctx.save(); ctx.translate(x, y);
    if (age < 2) { const k = age < 1 ? 0.6 : 1.3; ctx.scale(k, k); }
    ctx.fillStyle = '#000'; ctx.fillRect(-6, -16, 12, 16);
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(-5, -15, 10, 14);
    ctx.fillStyle = '#d01818'; ctx.fillRect(-1, -13, 3, 7); ctx.fillRect(-1, -4, 3, 3);
    ctx.fillStyle = '#000'; ctx.fillRect(-2, -14, 1, 9); ctx.fillRect(-2, -5, 1, 1); // dark edge for contrast
    ctx.restore();
  }
  const RIM = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const RIMS = { cloud: '#9fe0ff', core: '#ffc08a' };
  function rimColor() {
    const sc = G.game && G.game.scene, wd = sc && sc.world;
    return (wd && wd.def && RIMS[wd.def.theme]) || null;
  }
  G.Enemy_warnIcon = warnIcon;

  class Enemy {
    constructor(x, y, o = {}) {
      this.x = x; this.y = y; this.w = o.w || 14; this.h = o.h || 36;
      this.vx = 0; this.vy = 0; this.face = -1; this.onGround = false;
      this.hp = this.maxHp = o.hp || 10;
      this.name = o.name || 'BUG';
      this.age = 0; this.atkStates = []; // frames since waking; states that hold an attack token
      this.state = 'idle'; this.t = 0; this.flash = 0; this.inv = 0; this.atkCd = 40 + Math.random() * 40;
      this.isEnemy = true; this.team = 'enemy'; this.z = 2; this.active = false;
      this.score = o.score || 100; this.style = o.style;
      this.grabbable = o.grabbable !== false; this.stompable = o.stompable !== false;
      this.gravity = true; this.kbMul = o.kbMul || 1; this.dying = false; this.speed = o.speed || 1;
      this.contact = 0; // contact damage (blobs)
      this.poses = {};
    }

    setState(s) { this.state = s; this.t = 0; }
    hurtbox() {
      if (this.state === 'dead' || this.state === 'down' || this.state === 'getup' || !this.active) return null;
      return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
    }

    // wakes up when it comes near the screen
    wake(w) {
      if (this.active) return true;
      if (this.inArena || Math.abs(this.x - (w.cam.x + G.W / 2)) < G.W / 2 + 24) { this.active = true; if (this.onWake) this.onWake(w); }
      return this.active;
    }

    update(w) {
      Tokens.install();
      if (!this.wake(w)) return;
      this.t++; this.age++;
      if (this.flash > 0) this.flash--;
      if (this.inv > 0) this.inv--;
      if (this.atkCd > 0) this.atkCd--;
      const common = this['c_' + this.state];
      if (common) common.call(this, w); else this.ai(w);
      if (this.state !== 'held') {
        if (this.gravity) this.vy = Math.min(this.vy + G.GRAV, G.MAXFALL);
        if (this.noClip) { this.x += this.vx; this.y += this.vy; } else w.level.move(this, w.plats);
      }
      if (this.inArena) {
        if (this.x > w.cam.x + 12 && this.x < w.cam.x + G.W - 12) this.entered = true;
        if (this.entered) this.x = U.clamp(this.x, w.cam.x + 10, w.cam.x + G.W - 10);
      }
      if (this.y > w.level.h + 64) { this.dead = true; if (this.hp > 0) w.onEnemyGone(this); }
      // contact damage
      if (this.contact && !(this.contactAir && this.onGround) && !this.dying && this.state !== 'hurt' && this.state !== 'downAir' && this.state !== 'held' && this.state !== 'thrown') {
        const p = w.player, hb = this.hurtbox();
        if (hb && U.overlap(hb, p.hurtbox())) p.takeHit({ dmg: this.contact, kb: 2, dir: Math.sign(p.x - this.x) || 1, from: this }, w);
      }
    }

    ai() {}

    // attack tokens / telegraph (see G.Tokens)
    isAttacking() { return this.active && !this.dead && !this.dying && this.atkStates.includes(this.state); }
    canAttack(w) { return this.age >= Tokens.GRACE && Tokens.free(w, this); }
    // enter a windup state with the uniform tell: red flash for the whole windup + warn sound
    windup(state) { this.setState(state); this.vx = 0; this.telegraph = true; this.tgT0 = G.frame; G.Audio.sfx('warn'); }

    // helpers for AI
    dist(w) { return w.player.x - this.x; }
    ledge(w, dir) {
      if (this.inArena) return false;
      return w.level.groundAt(this.x + dir * (this.w / 2 + 3), this.y - 6, 30) === null;
    }
    // how many allies are between me and the player on my side (for spacing)
    crowd(w) {
      const p = w.player, side = Math.sign(this.x - p.x) || 1, my = Math.abs(this.x - p.x);
      let n = 0;
      for (const e of w.enemies) {
        if (e === this || !e.active || e.dying || e.isBoss || e.flying) continue;
        if (Math.sign(e.x - p.x) === side && Math.abs(e.x - p.x) < my && Math.abs(e.y - this.y) < 24) n++;
      }
      return n;
    }
    hitPlayer(w, box, hit) {
      const p = w.player;
      if (U.overlap(box, p.hurtbox())) return p.takeHit(Object.assign({ from: this, dir: this.face }, hit), w);
      return false;
    }
    front(ox, oy, bw, bh) {
      return { x: this.face > 0 ? this.x + ox : this.x - ox - bw, y: this.y + oy, w: bw, h: bh };
    }

    // ---- shared reactions ----------------------------------------------------------------
    takeHit(hit, w) {
      if (!this.active || this.state === 'dead' || this.state === 'down' || this.state === 'getup' || this.inv > 0) return false;
      if (this.dying && this.state !== 'downAir' && this.state !== 'thrown') return false;
      if (this.guard && this.guard(hit, w)) return 'block';
      this.hp -= hit.dmg; this.flash = 6; this.telegraph = false; this.hitDone = false;
      w.showEnemy(this);
      if (this.state === 'held' && hit.grabHit && this.hp > 0) return true;
      if (this.state === 'held') this.holder = null;
      if (hit.dir) this.face = -hit.dir;
      const kb = (hit.kb || 1) * this.kbMul;
      if (this.hp <= 0) {
        this.hp = 0; this.dying = true; this.bounced = false;
        this.setState('downAir'); this.onGround = false; this.gravity = true;
        this.vx = (hit.dir || 1) * Math.max(2.5, kb); this.vy = Math.min(hit.kby || 0, -3.5);
        w.onEnemyKO(this);
        return true;
      }
      if (this.onHurt && this.onHurt(hit, w)) return true;
      if (hit.knock || this.state === 'downAir' || this.state === 'thrown' || !this.onGround) {
        this.setState('downAir'); this.bounced = false; this.onGround = false;
        this.vx = (hit.dir || 1) * kb; this.vy = Math.min(hit.kby || -2.4, -2);
      } else {
        this.setState('hurt'); this.stunT = hit.stun || 16; this.vx = (hit.dir || 1) * kb;
      }
      return true;
    }

    c_hurt() { this.vx = U.approach(this.vx, 0, 0.2); if (this.t >= this.stunT) { this.setState('idle'); this.atkCd = Math.max(this.atkCd, 16); } }
    c_downAir(w) {
      if (this.onGround && this.t > 2) {
        if ((this.landV || 0) > 3 && !this.bounced) {
          this.bounced = true; this.vy = -2.2; this.onGround = false; this.vx *= 0.6;
          w.fx.dust(this.x, this.y, 0, 4); G.Audio.sfx('land'); w.shake(1);
        } else { this.vx = 0; this.setState(this.dying ? 'dead' : 'down'); }
      }
    }
    c_down() { this.vx = U.approach(this.vx, 0, 0.3); if (this.t >= 40) this.setState('getup'); }
    c_getup() { if (this.t >= 16) { this.setState('idle'); this.atkCd = 30; } }
    c_held(w) { this.vx = 0; this.vy = 0; if (this.t > 110 || !this.holder || this.holder.grabbed !== this) this.release(); }
    c_thrown(w) {
      for (const e of w.enemies) {
        if (e === this || this.hitSet.has(e) || !e.active || e.dying || e.isBoss && e.state !== 'idle') continue;
        const hb = e.hurtbox(), mb = this.hurtbox();
        if (hb && mb && U.overlap(hb, mb)) {
          this.hitSet.add(e); // once per hit enemy
          const dir = Math.sign(this.vx) || 1;
          if (e.takeHit({ dmg: 8, kb: 3, kby: -3, dir, knock: true, breakGuard: true, stun: 30, from: this }, w)) {
            // a thrown body always knocks its victim down (even those that shrug off normal knock)
            if (!e.dying && !e.isBoss && !e.flying && e.state !== 'downAir' && e.state !== 'down') {
              e.telegraph = false; e.setState('downAir'); e.bounced = false; e.onGround = false; e.vx = dir * 3; e.vy = -3;
            }
            w.fx.spark(e.x, e.y - 20, true); G.Audio.sfx('heavy'); w.registerHit(8, e);
          }
        }
      }
      if (this.onGround && this.t > 3) {
        this.hp -= 10; this.flash = 6; w.shake(4); G.Audio.sfx('heavy'); w.fx.dust(this.x, this.y, 0, 6);
        w.registerHit(10, this); w.showEnemy(this);
        if (this.hp <= 0) { this.hp = 0; this.dying = true; w.onEnemyKO(this); }
        this.setState('downAir'); this.bounced = false; this.vy = -2.5; this.onGround = false; this.vx *= 0.5;
      }
    }
    c_dead(w) {
      this.vx = 0;
      if (this.t === 1) G.Audio.sfx('enemyDie');
      if (this.t >= 36) {
        this.dead = true;
        w.fx.bits(this.x, this.y - this.h / 2, 12, this.bitColor || G.C.green);
        w.fx.burst(this.x, this.y - this.h / 2, 10, this.debris || ['#a3abc4', '#5d657e', G.C.magenta], 2.5);
        w.addScore(this.score, this.x, this.y - this.h - 6);
        if (this.onDeath) this.onDeath(w);
        w.onEnemyGone(this);
      }
    }

    setHeld(holder) { this.holder = holder; this.setState('held'); this.vx = 0; this.vy = 0; }
    release() { this.holder = null; this.setState('hurt'); this.stunT = 8; }
    thrown(dir, w) {
      this.holder = null; this.setState('thrown'); this.hitSet = new Set();
      this.vx = dir * 4.6; this.vy = -4.6; this.onGround = false; this.face = -dir;
    }

    // ---- drawing -------------------------------------------------------------------------
    anim() {
      const s = this.state;
      if (this.poses[s]) return typeof this.poses[s] === 'function' ? this.poses[s].call(this) : this.poses[s];
      if (s === 'walk') return 'walk' + (Math.floor(G.frame / 6) % 8);
      if (s === 'hurt') return 'hurt';
      if (s === 'downAir' || s === 'thrown') return 'downAir';
      if (s === 'down' || s === 'dead') return 'down';
      if (s === 'getup') return 'getup';
      if (s === 'held') return 'held';
      return 'idle' + (Math.floor((G.frame + this.x) / 30) % 2);
    }
    sprite() { return G.Art.body(this.style, this.anim()); }
    draw(ctx) {
      if (!this.active) return;
      if (this.state === 'dead' && (this.t >> 1) % 2) return;
      let spr = this.sprite();
      const rim = rimColor();
      if (rim && !this.dying) for (const [ox, oy] of RIM) G.Gfx.draw(ctx, G.Gfx.tinted(spr, rim), this.x + ox, this.y + 1 + oy, this.face < 0);
      if (this.flash > 0) spr = G.Gfx.tinted(spr, '#ffffff');
      else if (this.telegraph && (G.frame >> 1) % 2) spr = G.Gfx.tinted(spr, '#ff5050');
      G.Gfx.draw(ctx, spr, this.x, this.y + 1, this.face < 0);
      if (this.telegraph && !this.dying) warnIcon(ctx, this.x, this.y - this.h - 4, G.frame - (this.tgT0 || 0));
      if (G.DEBUG) { const hb = this.hurtbox(); if (hb) { ctx.strokeStyle = '#ff0'; ctx.strokeRect(hb.x + 0.5, hb.y + 0.5, hb.w, hb.h); } }
    }
  }

  // ---- GLITCHBOT: basic brawler -------------------------------------------------------------
  class Bot extends Enemy {
    constructor(x, y) {
      super(x, y, { hp: 16, name: 'GLITCHBOT', style: 'bot', score: 100, speed: 0.95 });
      this.poses = { windup: 'windup', attack: 'punch', recover: 'punch' };
      this.atkStates = ['windup', 'attack'];
      this.debris = ['#a3abc4', '#5d657e', G.C.magenta]; this.bitColor = G.C.magenta;
    }
    ai(w) {
      const p = w.player, d = this.dist(w), ad = Math.abs(d);
      this.telegraph = false;
      switch (this.state) {
        case 'idle': case 'walk': {
          if (p.state === 'dead') { this.vx = U.approach(this.vx, 0, 0.2); this.state = 'idle'; break; }
          this.face = Math.sign(d) || this.face;
          // no token (or still in spawn grace): hang back instead of piling in
          const crowd = this.crowd(w), can = this.atkCd <= 0 && this.canAttack(w), want = 22 + crowd * 28 + (this.atkCd <= 0 && !can ? 22 : 0);
          if (ad > want + 4) {
            if (this.ledge(w, this.face)) { this.vx = 0; this.state = 'idle'; }
            else { this.vx = U.approach(this.vx, this.face * this.speed, 0.15); this.state = 'walk'; }
          } else if (ad < want - 12) { this.vx = U.approach(this.vx, -this.face * this.speed * 0.6, 0.15); this.state = 'walk'; }
          else { this.vx = U.approach(this.vx, 0, 0.3); this.state = 'idle'; }
          if (ad < 32 && Math.abs(p.y - this.y) < 18 && this.atkCd <= 0 && crowd === 0 && can) this.windup('windup');
          break;
        }
        case 'windup': this.vx = 0; this.telegraph = true; if (this.t >= 20) { this.setState('attack'); this.vx = this.face * 1.5; } break;
        case 'attack':
          this.vx = U.approach(this.vx, 0, 0.2);
          if (this.t <= 6 && !this.hitDone) { if (this.hitPlayer(w, this.front(2, -32, 20, 12), { dmg: 7, kb: 2 })) this.hitDone = true; }
          if (this.t >= 8) { this.setState('recover'); this.hitDone = false; }
          break;
        case 'recover': if (this.t >= 26) { this.setState('idle'); this.atkCd = U.randi(40, 90); } break;
      }
    }
    draw(ctx) {
      super.draw(ctx);
      // occasional glitch flicker
      if (this.active && !this.dying && (Math.floor(G.frame / 4) + Math.floor(this.x)) % 23 === 0) {
        G.Gfx.draw(ctx, G.Gfx.tinted(this.sprite(), G.C.magenta), this.x + 3, this.y + 1, this.face < 0, 0.5);
      }
    }
  }

  // ---- VIRUS BLOB: hopping contact damage, splits in two ------------------------------------
  class Blob extends Enemy {
    constructor(x, y, mini) {
      super(x, y, { hp: mini ? 4 : 9, name: mini ? 'MINI VIRUS' : 'VIRUS BLOB', score: mini ? 50 : 120, w: mini ? 14 : 22, h: mini ? 12 : 18, grabbable: false, kbMul: 1.2 });
      this.atkStates = ['windup', 'attack'];
      this.mini = mini; this.contact = mini ? 4 : 6; this.contactAir = true; this.hopT = U.randi(20, 60); this.squash = 0;
      this.debris = [G.C.green, G.C.greenD, G.C.lime]; this.bitColor = G.C.lime;
    }
    ai(w) {
      const d = this.dist(w), ad = Math.abs(d);
      this.telegraph = false;
      if (this.onGround) {
        this.vx = U.approach(this.vx, 0, 0.3);
        if (this.squash > 0) this.squash--;
        if (this.state === 'attack') this.state = 'idle'; // landed
        if (this.state === 'windup') {
          this.telegraph = true; this.vx = 0;
          if (this.t >= 18) this.hop(true);
        } else if (this.state === 'idle' && this.hopT > 0) this.hopT--;
        if (this.state === 'idle' && this.hopT <= 0 && w.player.state !== 'dead') {
          this.face = Math.sign(d) || this.face;
          if (!this.ledge(w, this.face) || ad < 40) {
            if (ad < 100 && Math.abs(w.player.y - this.y) < 60) {
              // a hop at the player is an attack: needs a token and shows a crouch flash
              if (this.canAttack(w)) this.windup('windup');
            } else this.hop(false);
          } else this.hopT = 20;
        }
      }
      if (this.justLanded) this.squash = 6;
    }
    hop(attack) {
      this.vx = this.face * (this.mini ? 1.5 : 1.3) * U.rand(0.8, 1.2);
      this.vy = this.mini ? -3 : -3.4; this.onGround = false;
      this.setState(attack ? 'attack' : 'idle');
      this.hopT = U.randi(this.mini ? 50 : 65, this.mini ? 80 : 100);
    }
    onDeath(w) {
      if (this.mini) return;
      for (const s of [-1, 1]) {
        const b = new Blob(this.x + s * 6, this.y - 2, true);
        b.active = true; b.inArena = this.inArena; b.entered = true; b.vx = s * 1.5; b.vy = -3; b.arena = this.arena;
        w.addEnemy(b);
      }
    }
    sprite() {
      let f = Math.floor((G.frame + this.x) / 15) % 2;
      if (!this.onGround) f = 2; else if (this.squash > 0) f = 3;
      if (this.state === 'down' || this.state === 'dead') f = 3;
      return G.Art.blob(f, this.mini);
    }
  }

  // ---- MIDDLE MANAGER: keeps distance, throws memos, shoves --------------------------------
  const MANAGER_LINES = ['PER MY LAST EMAIL!', "LET'S TAKE THIS OFFLINE!", 'NEW PRIORITIES!', 'QUICK SYNC?', 'IS THIS BILLABLE?'];
  class Manager extends Enemy {
    constructor(x, y) {
      super(x, y, { hp: 26, name: 'MIDDLE MANAGER', style: 'manager', score: 200, speed: 0.75 });
      this.atkStates = ['windup', 'charge', 'throwW', 'throwR'];
      this.poses = { throwW: 'throwW', throwR: 'throwR', windup: 'windup', charge: 'bash', recover: 'stand', walkback: () => 'march' + (Math.floor(G.frame / 7) % 8) };
      this.debris = ['#ffffff', G.C.suit, '#f4b08a']; this.bitColor = '#ffffff';
    }
    onWake(w) { if (Math.random() < 0.6) w.fx.text(this.x, this.y - 50, U.pick(MANAGER_LINES), G.C.yellow, 70); }
    ai(w) {
      const p = w.player, d = this.dist(w), ad = Math.abs(d);
      this.telegraph = false;
      switch (this.state) {
        case 'idle': case 'walk': case 'walkback':
          if (p.state === 'dead') { this.vx = 0; this.state = 'idle'; break; }
          this.face = Math.sign(d) || this.face;
          const can = this.atkCd <= 0 && this.canAttack(w);
          if (ad < 34 && can) { this.windup('windup'); break; }
          if (ad > 120) {
            if (this.ledge(w, this.face)) { this.vx = 0; this.state = 'idle'; }
            else { this.vx = U.approach(this.vx, this.face * this.speed, 0.1); this.state = 'walk'; }
          } else if (ad < 70 && !this.ledge(w, -this.face)) { this.vx = U.approach(this.vx, -this.face * this.speed * 0.8, 0.1); this.state = 'walkback'; }
          else { this.vx = U.approach(this.vx, 0, 0.2); this.state = 'idle'; }
          if (can && ad < 200 && ad >= 34) this.windup('throwW');
          break;
        case 'throwW':
          this.telegraph = true;
          if (this.t >= 18) {
            const proj = new G.Projectile(this.x + this.face * 8, this.y - 34, { spr: G.Art.proj.memo(), vx: this.face * U.rand(2.4, 3.4), vy: -3.2, g: 0.15, dmg: 6, spin: true, hittable: true });
            w.add(proj); G.Audio.sfx('throw'); this.setState('throwR');
          }
          break;
        case 'throwR': if (this.t >= 14) { this.setState('idle'); this.atkCd = U.randi(70, 120); } break;
        case 'windup': this.telegraph = true; if (this.t >= 18) { this.setState('charge'); this.vx = this.face * 4; } break;
        case 'charge':
          this.vx = U.approach(this.vx, 0, 0.12);
          if (!this.hitDone && this.hitPlayer(w, this.front(0, -34, 18, 30), { dmg: 9, kb: 3, kby: -3, knock: true })) this.hitDone = true;
          if (this.t >= 24) { this.setState('recover'); this.hitDone = false; }
          break;
        case 'recover': this.vx = 0; if (this.t >= 30) { this.setState('idle'); this.atkCd = U.randi(60, 100); } break;
      }
    }
  }

  // ---- SECURITY DRONE: flies, aims, fires lasers ---------------------------------------------
  class Drone extends Enemy {
    constructor(x, y) {
      super(x, y - 40, { hp: 10, name: 'SEC-DRONE', score: 150, w: 18, h: 14, grabbable: false, kbMul: 1.2 });
      this.gravity = false; this.flying = true; this.aimT = 0; this.fireT = U.randi(60, 120); this.side = Math.random() < 0.5 ? -1 : 1; this.noClip = true;
      this.debris = ['#a3abc4', '#5a6078', G.C.red]; this.bitColor = G.C.red;
    }
    ai(w) {
      const p = w.player;
      if (this.state === 'hurt') return;
      if (Math.abs(p.x - this.x) > 110) this.side = Math.sign(this.x - p.x) || 1;
      if (p.onGround || this.pgy === undefined) this.pgy = p.y;
      const tx = p.x + this.side * 56, ty = Math.min(this.pgy - 58, w.level.h - 80) + Math.sin(this.t / 22) * 6;
      const close = Math.abs(p.x - this.x) < 36;
      this.vx = U.approach(this.vx, close ? 0 : U.clamp((tx - this.x) * 0.03, -1.1, 1.1), 0.06);
      this.vy = U.approach(this.vy, U.clamp((ty - (this.y - 7)) * 0.05, -1.4, 1.4), 0.08);
      this.face = Math.sign(p.x - this.x) || 1;
      if (p.state === 'dead') this.aiming = false;
      else if (!this.aiming) {
        // wants to fire: needs a token and must be out of spawn grace, else it keeps hovering
        if (this.fireT > 0) this.fireT--;
        else if (this.canAttack(w)) { this.aiming = true; this.aimT = 0; G.Audio.sfx('warn'); }
      } else if (++this.aimT >= 36) {
        const ang = Math.atan2((p.y - 18) - (this.y - 2), p.x - this.x);
        w.add(new G.Projectile(this.x, this.y - 2, { spr: G.Art.proj.laser(), vx: Math.cos(ang) * 3.4, vy: Math.sin(ang) * 3.4, dmg: 7, rot: ang }));
        G.Audio.sfx('laser'); this.fireT = U.randi(90, 140); this.aiming = false;
      }
    }
    c_hurt() { this.vx *= 0.9; this.vy *= 0.9; if (this.t >= 14) this.setState('idle'); }
    isAttacking() { return this.active && !this.dead && !this.dying && !!this.aiming; }
    onHurt(hit) { this.aiming = false; this.setState('hurt'); this.vx = (hit.dir || 1) * 3; this.vy = hit.kby ? -2 : -0.5; return true; }
    c_downAir(w) {
      this.noClip = false; this.gravity = true;
      if (this.onGround || this.t > 90) {
        this.dead = true; G.Audio.sfx('explode'); w.shake(4);
        w.fx.burst(this.x, this.y - 6, 18, [G.C.orange, G.C.yellow, '#ffffff', '#5a6078'], 3.5);
        w.fx.ring(this.x, this.y - 6, 22, G.C.orange, 14);
        w.addScore(this.score, this.x, this.y - 24); w.onEnemyGone(this);
      }
    }
    hurtbox() { if (!this.active || this.dead) return null; return { x: this.x - 9, y: this.y - 16, w: 18, h: 16 }; }
    sprite() { return G.Art.drone(G.frame % 4 < 2 ? 0 : 1, this.aiming && (G.frame >> 2) % 2); }
    draw(ctx) {
      if (!this.active) return;
      let spr = this.sprite();
      if (this.flash > 0) spr = G.Gfx.tinted(spr, '#ffffff');
      if (this.dying) { ctx.save(); ctx.translate(Math.round(this.x), Math.round(this.y - 6)); ctx.rotate(this.t * 0.3); G.Gfx.draw(ctx, spr, 0, 6, false); ctx.restore(); return; }
      G.Gfx.draw(ctx, spr, this.x, this.y, this.face < 0);
      if (this.aiming) warnIcon(ctx, this.x, this.y - 22, this.aimT);
    }
  }

  // ---- FIREWALL BRUTE: shield blocks frontal attacks ------------------------------------------
  class Brute extends Enemy {
    constructor(x, y) {
      super(x, y, { hp: 42, name: 'FIREWALL', style: 'brute', score: 400, speed: 0.55, w: 18, h: 44, kbMul: 0.5 });
      this.atkStates = ['windup', 'bash']; this.heavy = true;
      this.poses = { idle: 'shield', walk: () => 'march' + (Math.floor(G.frame / 8) % 8), windup: 'shield', bash: 'bash', recover: 'stun' };
      this.debris = [G.C.orange, '#4a4a5c', G.C.yellow]; this.bitColor = G.C.orange;
    }
    guard(hit) {
      if (hit.breakGuard || !['idle', 'walk', 'windup'].includes(this.state)) return false;
      return hit.dir === -this.face;
    }
    grabbableNow() { return this.state === 'hurt' || this.state === 'recover'; }
    ai(w) {
      const p = w.player, d = this.dist(w), ad = Math.abs(d);
      this.telegraph = false;
      switch (this.state) {
        case 'idle': case 'walk':
          if (p.state === 'dead') { this.vx = 0; this.state = 'idle'; break; }
          if (this.t % 20 === 0) this.face = Math.sign(d) || this.face;
          if (ad > 36) {
            if (this.ledge(w, this.face)) { this.vx = 0; this.state = 'idle'; }
            else { this.vx = U.approach(this.vx, this.face * this.speed, 0.1); this.state = 'walk'; }
          } else { this.vx = 0; this.state = 'idle'; }
          if (ad < 60 && this.atkCd <= 0 && Math.abs(p.y - this.y) < 24 && this.canAttack(w)) this.windup('windup');
          break;
        case 'windup': this.telegraph = true; if (this.t >= 30) { this.setState('bash'); this.vx = this.face * 4; G.Audio.sfx('dash'); } break;
        case 'bash':
          this.vx = U.approach(this.vx, 0, 0.1);
          if (!this.hitDone && this.hitPlayer(w, this.front(0, -44, 22, 40), { dmg: 12, kb: 3.5, kby: -4, knock: true })) this.hitDone = true;
          if (this.t >= 26) { this.setState('recover'); this.hitDone = false; }
          break;
        case 'recover': this.vx = 0; if (this.t >= 55) { this.setState('idle'); this.atkCd = U.randi(60, 100); } break;
      }
    }
    draw(ctx) {
      super.draw(ctx);
      if (this.state === 'recover' && this.t < 50) {
        const a = G.frame / 6;
        for (let i = 0; i < 3; i++) { ctx.fillStyle = G.C.yellow; ctx.fillRect(Math.round(this.x + Math.cos(a + i * 2.1) * 10), Math.round(this.y - 58 + Math.sin(a + i * 2.1) * 3), 2, 2); }
      }
    }
  }


  // ---- INTERN RUSHER: fast, fragile charger --------------------------------------------------
  // At 60-160 px on the same height it scuffs its feet (24-frame windup, "!"), then runs a
  // straight line of up to 180 px. It cannot turn: jump or step onto a platform to dodge. A
  // missed charge ends in a 40-frame stumble, the punish window.
  class Intern extends Enemy {
    constructor(x, y) {
      super(x, y, { hp: 11, name: 'INTERN RUSHER', style: 'intern', score: 90, speed: 1.45, w: 12, h: 34, kbMul: 1.1 });
      this.atkStates = ['windup', 'charge'];
      this.poses = {
        idle: () => 'idle' + (Math.floor((G.frame + this.x) / 9) % 2),
        walk: () => 'run' + (Math.floor(G.frame / 4) % 8),
        windup: () => ((G.frame >> 2) % 2 ? 'rushW' : 'rushW2'),
        charge: () => 'sprint' + (Math.floor(G.frame / 3) % 8),
        stumble: 'stumble',
      };
      this.debris = ['#8ec4f0', '#b89a6a', '#ffffff']; this.bitColor = '#8ec4f0';
    }
    ai(w) {
      const p = w.player, d = this.dist(w), ad = Math.abs(d), dy = Math.abs(p.y - this.y);
      this.telegraph = false;
      switch (this.state) {
        case 'idle': case 'walk': {
          if (p.state === 'dead') { this.vx = U.approach(this.vx, 0, 0.3); this.state = 'idle'; break; }
          this.face = Math.sign(d) || this.face;
          const can = this.atkCd <= 0 && this.canAttack(w);
          if (can && ad >= 60 && ad <= 160 && dy < 14) { this.windup('windup'); break; }
          if (ad > 150) {
            if (this.ledge(w, this.face)) { this.vx = 0; this.state = 'idle'; }
            else { this.vx = U.approach(this.vx, this.face * this.speed, 0.25); this.state = 'walk'; }
          } else if (ad < 70 && !this.ledge(w, -this.face)) { this.vx = U.approach(this.vx, -this.face * this.speed, 0.25); this.state = 'walk'; }
          else { this.vx = U.approach(this.vx, 0, 0.3); this.state = 'idle'; }
          break;
        }
        case 'windup':
          this.vx = 0; this.telegraph = true;
          if (this.t % 6 === 0) w.fx.dust(this.x - this.face * 6, this.y, 0, 2);
          if (this.t >= 24) { this.setState('charge'); this.startX = this.x; this.px = this.x; this.vx = this.face * 5.2; G.Audio.sfx('dash'); }
          break;
        case 'charge': {
          this.vx = this.face * 5.2; // no turning, no braking
          if (this.t % 4 === 0) w.fx.dust(this.x - this.face * 8, this.y, 0, 1);
          if (this.hitPlayer(w, this.front(-2, -32, 16, 30), { dmg: 8, kb: 3, kby: -3, knock: true })) { this.stumbleLen = 22; this.setState('stumble'); break; }
          const blocked = this.t > 3 && Math.abs(this.x - this.px) < 0.5;
          if (Math.abs(this.x - this.startX) >= 180 || blocked || this.ledge(w, this.face)) { this.stumbleLen = 40; this.setState('stumble'); w.fx.dust(this.x, this.y, 0, 5); }
          this.px = this.x;
          break;
        }
        case 'stumble': this.vx = U.approach(this.vx, 0, 0.25); if (this.t >= this.stumbleLen) { this.setState('idle'); this.atkCd = U.randi(60, 100); } break;
      }
    }
    canGrab() { return this.state !== 'charge' && super.canGrab(); }
  }

  // ---- CABLE TANGLER: slow server-room bot, fires a ground cable that snares and reels in ------
  class Tangler extends Enemy {
    constructor(x, y) {
      super(x, y, { hp: 24, name: 'CABLE TANGLER', style: 'tangler', score: 220, speed: 0.6, w: 14, h: 38 });
      this.atkStates = ['windup', 'fire', 'pull'];
      this.poses = { idle: 'stand', walk: () => 'march' + (Math.floor(G.frame / 8) % 8), windup: 'cableW', fire: 'cableF', pull: 'cableF', recover: 'stand' };
      this.debris = ['#5a7a78', '#e08a2a', '#7ae0e0']; this.bitColor = '#e08a2a';
      this.cable = null;
    }
    onWake(w) { if (w.tip) w.tip('tangler', 'CABLE TANGLER: mash X/Z to break free!'); }
    // is the player still snared by me? (their snare state if it exposes one, else my own timer)
    snaredNow(p) {
      const v = p.snareT !== undefined ? p.snareT : p.snared;
      if (v !== undefined) return !!v && this.t < 100;
      return this.t < 62;
    }
    breakCable(w, cd = 180) {
      const p = w.player;
      if (this.snaring) { if (p.endSnare) p.endSnare(this); else if (p.breakSnare) p.breakSnare(this); }
      this.snaring = false;
      if (this.cable) this.cable.retract = 10;
      this.atkCd = Math.max(this.atkCd, cd);
      w.tanglerCd = w.time + 180; // nobody chain-snares
    }
    takeHit(hit, w) {
      const r = super.takeHit(hit, w);
      if (r && r !== 'block' && this.cable && this.cable.retract <= 0) this.breakCable(w, 120);
      return r;
    }
    setHeld(h) { if (this.cable && this.world) this.breakCable(this.world, 120); super.setHeld(h); }
    update(w) { this.world = w; super.update(w); if (this.cable && this.cable.retract > 0 && --this.cable.retract <= 0) this.cable = null; }
    ai(w) {
      const p = w.player, d = this.dist(w), ad = Math.abs(d), dy = Math.abs(p.y - this.y);
      this.telegraph = false;
      switch (this.state) {
        case 'idle': case 'walk': {
          if (p.state === 'dead') { this.vx = 0; this.state = 'idle'; break; }
          this.face = Math.sign(d) || this.face;
          const can = this.atkCd <= 0 && this.canAttack(w) && (w.tanglerCd || 0) <= w.time && !!p.snare;
          if (can && ad >= 40 && ad <= 120 && dy < 20) { this.windup('windup'); break; }
          if (ad > 100) {
            if (this.ledge(w, this.face)) { this.vx = 0; this.state = 'idle'; }
            else { this.vx = U.approach(this.vx, this.face * this.speed, 0.1); this.state = 'walk'; }
          } else if (ad < 45 && !this.ledge(w, -this.face)) { this.vx = U.approach(this.vx, -this.face * this.speed * 0.7, 0.1); this.state = 'walk'; }
          else { this.vx = U.approach(this.vx, 0, 0.2); this.state = 'idle'; }
          break;
        }
        case 'windup':
          this.vx = 0; this.telegraph = true;
          if (this.t >= 30) { this.setState('fire'); this.cable = { x0: this.x + this.face * 8, dir: this.face, len: 0, retract: 0 }; G.Audio.sfx('throw'); }
          break;
        case 'fire': {
          this.vx = 0;
          const c = this.cable;
          c.len += 3.5;
          const tipX = c.x0 + c.dir * c.len;
          if (w.level.solid(Math.floor(tipX / G.TS), Math.floor((this.y - 6) / G.TS))) { this.breakCable(w, 100); this.setState('recover'); break; }
          const box = { x: Math.min(c.x0, tipX), y: this.y - 10, w: Math.max(2, c.len), h: 10 };
          const pb = p.hurtbox();
          if (p.state !== 'dead' && pb && U.overlap(box, pb) && p.snare) {
            p.snare(60, this); this.snaring = true; this.setState('pull'); G.Audio.sfx('warn'); break;
          }
          if (c.len >= 140) { this.breakCable(w, 100); this.setState('recover'); }
          break;
        }
        case 'pull': {
          this.vx = 0;
          if (p.state === 'dead' || !this.snaredNow(p)) { this.breakCable(w); this.setState('recover'); break; }
          const dir = Math.sign(this.x - p.x) || 1;
          if (Math.abs(this.x - p.x) > 20) {
            const nx = p.x + dir * 2;
            if (!w.level.solid(Math.floor((nx + dir * 6) / G.TS), Math.floor((p.y - 8) / G.TS))) p.x = nx;
          }
          break;
        }
        case 'recover': this.vx = 0; if (this.t >= 36) this.setState('idle'); break;
      }
    }
    draw(ctx) {
      super.draw(ctx);
      const c = this.cable, w = this.world;
      if (!c || !this.active || !w) return;
      const k = c.retract > 0 ? c.retract / 10 : 1;
      const dark = (x, y) => { ctx.fillStyle = '#4a2a0c'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4); };
      const lite = (x, y) => { ctx.fillStyle = (Math.round(x) >> 2) & 1 ? '#ffb040' : '#e08a2a'; ctx.fillRect(Math.round(x), Math.round(y), 2, 2); };
      let x0, y0, x1, y1;
      if (this.state === 'pull') { x0 = this.x + this.face * 8; y0 = this.y - 22; x1 = w.player.x; y1 = w.player.y - 18; }
      else { x0 = c.x0; y0 = this.y - 5; x1 = c.x0 + c.dir * c.len * k; y1 = this.y - 5; }
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (const pass of [dark, lite]) {
        for (let i = 0; i <= n; i++) {
          const t = i / n, sag = this.state === 'pull' ? Math.sin(t * Math.PI) * 4 : 0;
          pass(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag);
        }
      }
      if (this.state === 'fire') { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x1) - 1, Math.round(y1) - 2, 3, 3); }
    }
  }

  // grab rules shared by every enemy
  Enemy.prototype.canGrab = function () {
    if (!this.grabbable || this.dying || this.isBoss) return false;
    if (this.grabbableNow) return this.grabbableNow();
    return ['idle', 'walk', 'hurt', 'recover', 'walkback', 'windup', 'throwW', 'throwR', 'stun'].includes(this.state);
  };

  G.Enemy = Enemy;
  G.EnemyTypes = { bot: Bot, blob: Blob, manager: Manager, drone: Drone, brute: Brute, intern: Intern, tangler: Tangler };
  Tokens.EXTRA_SPAWNS = { i: 'intern', t: 'tangler' };
})();
