// 动作战斗（v0.7）：侧视单轴 60Hz 实时决斗
// 逻辑 320×180；地面基线 BASE_Y=131，主角 x∈[42,192]，敌人 x∈[170,290]。
// 操作：A/D 或 ←/→ 移动 · J 轻击三段 · K 长按蓄力重击 · L 长按格挡/前段招架 · Shift 闪避
//       Q 亲和术 · E 净化/取样/处决 · 1 红药 · 2 蓝药 · X 切目标；底部八键也可鼠标/触屏点击。
// 沿用 story0.js 序章「异界之魂」的 ENEMIES / BATTLES / intent / ring 数据。
import { AFF } from "./data.js?v=150";
import { BATTLE_CONST as BC, SKILLS, PASSIVES, ENEMIES, BATTLES, ACTION_LABEL } from "./story0.js?v=150";
import { W, H, txt, rgba, glow, Dialog, box, wrap, useFont, bigTxt, rect } from "./ui.js?v=150";
import { Snd } from "./audio.js?v=150";
import { G } from "./state.js?v=150";
import { IMG, spriteFrame } from "./assets.js?v=150";
import { ENEMIES1E, BATTLES1E } from "./story1e.js?v=150";

const STEP = 1 / 60;
const BASE_Y = 131;
const HERO_MIN = 42, HERO_MAX = 192;
const FOE_MIN = 168, FOE_MAX = 292;
const PARRY_WIN = 0.18;
const ST_DUR = { up: 6, guard: 6, vuln: 5.5, slow: 3, spore: 5, burn: 5 };
const ITEM_KEYS = ["potion", "ether"];
const ACT_KEYS = ["j", "k", "l", "shift", "q", "e", "1", "2"];
const BTN_LABEL = [["J", "挥击"], ["K", "蓄力"], ["L", "招架"], ["Sh", "闪避"], ["Q", "亲和"], ["E", "净化"], ["1", "红×2"], ["2", "蓝×1"]];
const BTN = (i) => ({ x: 113 + (i % 4) * 51, y: 138 + Math.floor(i / 4) * 20, w: 49, h: 18 });
const INTENT_ICON = { attack: 0, charge: 1, release: 1, defend: 2, trick: 3, ring: 1, stagger: 3 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hitR = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

// ------------------------------------------------------------------ 精灵染色缓存
const tintCache = new Map();
function tinted(idx, color) {
  const key = idx + "|" + color;
  let c = tintCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 32; c.height = 32;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(IMG.vfx, (idx % 4) * 32, Math.floor(idx / 4) * 32, 32, 32, 0, 0, 32, 32);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, 32, 32);
    tintCache.set(key, c);
  }
  return c;
}
const whiteCache = new Map();
function whiteSprite(im, fi, fw, fh) {
  const key = (im.src || "") + "|" + fi + "|" + fw + "|" + fh;
  let c = whiteCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = fw; c.height = fh;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(im, fi * fw, 0, fw, fh, 0, 0, fw, fh);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#fff7e8";
    g.fillRect(0, 0, fw, fh);
    whiteCache.set(key, c);
  }
  return c;
}
function icon(ctx, img, idx, size, x, y) {
  if (!img || !img.width) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, idx * size, 0, size, size, Math.round(x), Math.round(y), size, size);
}
function affIcon(ctx, idx, x, y) {
  const im = IMG.affIcons;
  if (!im || !im.width) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(im, (idx % 5) * 16, Math.floor(idx / 5) * 16, 16, 16, Math.round(x), Math.round(y), 16, 16);
}

export const Battle = {
  // ------------------------------------------------------------ 进入
  enter(p = {}) {
    const def = BATTLES[p.id] || BATTLES1E[p.id];
    if (!def) { G.goto("wild", {}); return; }
    this.bid = p.id;
    this.def = def;
    this.bgKey = def.bg;
    this.retry = !!p.retry;
    this.t = 0; this.acc = 0; this.hitstop = 0; this.slowmo = 0;
    this.round = 0; this.dotT = 0; this.winT = 0; this.loseT = 0;
    this.fx = []; this.vfx = []; this.parts = []; this.ghosts = [];
    this.shake = 0; this.msg = ""; this.note = null; this.press = null;
    this.moveTargetX = null; this.moveTargetT = 0;
    this.pool = 2 + Math.floor((G.s0 && G.s0.seen ? G.s0.seen.size : 0) / 2);
    if (G.s1b && G.s1b.derived) this.pool += G.s1b.derived.size;   // 第一章第二节：每条推证 = 净化池 +1
    this.items = { potion: BC.items.potion.n, ether: BC.items.ether.n };
    this.phase = "intro";
    this.dlg = null;
    this.over = null;

    const a = AFF[G.chosen] || AFF[0];
    this.aff = a;
    this.skill = SKILLS[a.s] || SKILLS["空白魔纹"];
    const pass = PASSIVES[a.s] || {};
    const maxHp = BC.hero.hp + (pass.maxHp || 0);
    this.hero = {
      name: "乌然", x: 76, hp: maxHp, maxHp, mp: BC.hero.mp, maxMp: BC.hero.mp, atk: BC.hero.atk,
      shield: 0, st: {}, reviveLeft: pass.revive ? 1 : 0, regen: pass.regen || 0,
      state: "idle", t: 0, dur: 0, hitDone: false, buffered: null, chargeT: 0,
      parryT: 0, invuln: 0, dodgeCd: 0, skillCd: 0, proveCd: 0, itemCd: 0,
      dodgeDir: 1, kb: 0, flashT: 0, combo: 0,
    };
    const allyHp = def.allyHp || BC.ally.hp;
    this.ally = def.ally ? {
      name: def.allyName || BC.ally.name, img: def.allyImg || "ailaBattle", fw: 32, fh: 32,
      x: 44, hp: allyHp, maxHp: allyHp, atk: def.allyAtk || BC.ally.atk, heal: def.allyHeal || BC.ally.heal,
      healCd: 0, cd: 1.4, shield: 0, st: {}, alive: true, anim: null, flashT: 0,
    } : null;
    this.foes = def.foes.map((f, i) => {
      const d = ENEMIES[f.key] || ENEMIES1E[f.key];
      return {
        uid: i, d, key: f.key, name: d.name, x: f.x, homeX: f.x, fw: d.fw, fh: d.fh,
        hp: f.hp || d.hp, maxHp: f.hp || d.hp, atk: d.atk,
        shield: 0, st: {}, alive: true, deadT: 0, bob: Math.random() * 6.28,
        state: "idle", t: 0, waitT: 0.5 + i * 0.55, windupT: 0, windupDur: 0.6,
        staggerT: 0, kb: 0, flashT: 0, proven: false, charging: false,
        intent: Object.assign({}, d.pattern[0]), ai: 1, phase: "p1",
        ringCd: 0, ringN: 0,
      };
    });
    this.target = 0;
    this.heroDead = false;

    // ---- 序章状态带来的战斗联动
    const link = [];
    const pg = G.progress();
    if (pg.lv >= 1) { this.hero.maxHp += 2; this.hero.hp += 2; }
    if (pg.lv >= 2) { this.hero.mp += 2; this.hero.maxMp += 2; }
    if (pg.lv >= 3) { this.hero.maxHp += 2; this.hero.hp += 2; }
    let guardOn = false;
    if (pg.lv >= 4) {
      this.applyStatus(this.hero, "guard");
      guardOn = true;
    }
    if (G.side && G.side.charmGiven) { this.hero.maxHp += 6; this.hero.hp += 6; }
    if (G.side && G.side.aqueDone) { this.hero.atk += 1; link.push("风车·攻+1"); }
    if (G.side && G.side.warm) {
      if (!guardOn) this.applyStatus(this.hero, "guard");
      G.side.warm = false; G.side.warmUsed = true;
      link.push("姜汤·防升");
    }
    if (G.flags.perfectNext) {
      for (const e of this.foes) this.applyStatus(e, "vuln");
      G.flags.perfectNext = false;
      link.push("观察·破绽");
    }
    if (link.length && !this.retry) this.note = { text: "开场：" + link.join("｜"), t: 3.2 };

    if (def.bg === "bgWild" || def.bg === "bgWildBattle") Snd.vault(false);
    else if (def.bg === "bgTownNight" || def.bg === "bgWell") Snd.office(false);
    else Snd.tower(false);
    if (def.music === "boss") Snd.boss(true); else Snd.battle(true);

    if (this.retry) {
      this.msg = "光点晃了一下，把你从地上拽了起来。";
      this.phase = "fight";
    } else {
      this.dlg = new Dialog(def.intro, { onDone: () => { this.dlg = null; this.phase = "fight"; } });
    }
  },

  // ------------------------------------------------------------ 基础工具
  heroDrawY() { return BASE_Y - 30; },
  foeDrawY(e) {
    const d = e.d;
    const bob = d.hover ? Math.round(Math.sin(this.t * 2.6 + e.bob) * 1.5) : 0;
    return BASE_Y - d.base - (d.hover || 0) + bob;
  },
  firstAlive() { return this.foes.find((e) => e.alive) || null; },
  targetFoe() {
    const t = this.foes[this.target];
    return t && t.alive ? t : this.firstAlive();
  },
  nearestFoe() {
    let best = null, bd = 1e9;
    for (const e of this.foes) {
      if (!e.alive) continue;
      const d = Math.abs(e.x - this.hero.x);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  hasSt(u, k) { return !!(u.st[k] && u.st[k].t > 0); },
  applyStatus(u, k) {
    const n = BC.status[k] ? BC.status[k].n : 2;
    u.st[k] = { n: Math.max(n, (u.st[k] ? u.st[k].n : 0) + 1), t: ST_DUR[k] || 4 };
  },
  heroAtk() { return Math.round(this.hero.atk * (this.hasSt(this.hero, "up") ? BC.status.up.mul : 1)); },
  setMsg(s) { this.msg = s; this.note = null; },
  flashNote(s) { this.note = { text: s, t: 1.6 }; Snd.fail(); },
  addFx(x, y, text, color, opt = {}) {
    this.fx.push({ x, y, text: String(text), color, t: 0, dur: opt.dur || 0.9, vy: opt.vy ?? -18, big: !!opt.big });
  },
  addVfx(n, x, y, color, dur = 0.36, scale = 1) {
    this.vfx.push({ n, x, y, color, t: 0, dur, scale });
  },
  spark(x, y, color, n = 8, spd = 60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random() * 0.8);
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18, t: 0, dur: 0.25 + Math.random() * 0.25, c: color, s: Math.random() < 0.4 ? 2 : 1 });
    }
  },
  dust(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      this.parts.push({ x: x + (Math.random() * 8 - 4), y, vx: (Math.random() - 0.5) * 24, vy: -8 - Math.random() * 14, t: 0, dur: 0.25 + Math.random() * 0.2, c: "#b9a8c4", s: 1 });
    }
  },
  shakeIt(a = 3) { this.shake = Math.max(this.shake, a); },
  animUnit(u, n, dur = 0.3) { u.anim = { n, t: 0, dur }; },
  tickFx(dt) {
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.dur);
    for (const v of this.vfx) v.t += dt;
    this.vfx = this.vfx.filter((v) => v.t < v.dur);
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; }
    this.parts = this.parts.filter((p) => p.t < p.dur);
    for (const g of this.ghosts) g.t += dt;
    this.ghosts = this.ghosts.filter((g) => g.t < g.dur);
    this.shake = Math.max(0, this.shake - dt * 16);
    if (this.note) { this.note.t -= dt; if (this.note.t <= 0) this.note = null; }
    if (this.press) { this.press.t -= dt; if (this.press.t <= 0) this.press = null; }
    const units = [this.hero, this.ally, ...this.foes];
    for (const u of units) {
      if (!u) continue;
      if (u.anim) { u.anim.t += dt; if (u.anim.t >= u.anim.dur) u.anim = null; }
      if (u.flashT > 0) u.flashT = Math.max(0, u.flashT - dt);
    }
    for (const e of this.foes) if (!e.alive) e.deadT += dt;
  },

  // ------------------------------------------------------------ 主角动作
  canActCancel() {
    const h = this.hero;
    if (h.state === "idle" || h.state === "guard" || h.state === "charge") return true;
    if ((h.state === "light1" || h.state === "light2") && h.t >= 0.14) return true;
    if (h.state === "heavy" && h.t >= 0.24) return true;
    return false;
  },
  setHeroState(state, dur = 0) {
    const h = this.hero;
    h.state = state; h.t = 0; h.dur = dur; h.hitDone = false; h.buffered = null;
  },
  heroAction(name) {
    if (this.phase !== "fight" || this.dlg) return;
    const h = this.hero;
    if (h.state === "down" || this.heroDead) return;
    this.press = { btn: name, t: 0.16 };
    // 闪避 / 招架可取消攻击后摇
    if ((name === "shift" || name === "l") && this.canActCancel() && h.state !== "idle") {
      if (h.state === "charge") h.chargeT = 0;
    } else if (h.state === "hurt") {
      if (h.t < 0.12) return;
    } else if (h.state !== "idle" && h.state !== "guard" && h.state !== "charge") {
      if (name !== "j" && name !== "l" && name !== "shift") return;
      if (h.t < h.dur - 0.14) { h.buffered = name; return; }
    }
    if (name === "j") this.startLight();
    else if (name === "k") this.startCharge();
    else if (name === "l") this.startGuard();
    else if (name === "shift") this.startDodge();
    else if (name === "q") this.startSkill();
    else if (name === "e") this.doProve();
    else if (name === "1" || name === "2") this.useItem(name === "1" ? "potion" : "ether");
    else if (name === "esc") this.cycleTarget(1);
  },
  startLight() {
    const h = this.hero;
    const step = h.combo >= 2 ? 3 : h.combo + 1;
    const dur = step === 3 ? 0.42 : 0.27;
    this.setHeroState("light" + step, dur);
    h.combo = step === 3 ? 0 : step;
    h.comboT = 0.62;
    Snd.slash();
  },
  startCharge() {
    const h = this.hero;
    this.setHeroState("charge", 0.8);
    h.chargeT = 0;
  },
  releaseHeavy() {
    const h = this.hero;
    const ch = clamp(h.chargeT, 0, 0.8);
    h.heavyCharge = ch;
    this.setHeroState("heavy", 0.42);
    Snd.slash();
    this.addFx(h.x, this.heroDrawY() - 8, ch >= 0.35 ? "蓄力斩！" : "重击", "#ffe2a6", { dur: 0.65 });
  },
  startGuard() {
    const h = this.hero;
    this.setHeroState("guard", 99);
    h.parryT = PARRY_WIN;
    Snd.ward();
  },
  startDodge() {
    const h = this.hero;
    if (h.dodgeCd > 0) return;
    const dir = this.moveDir() || 1;
    h.dodgeDir = dir;
    h.dodgeCd = 0.78;
    h.invuln = Math.max(h.invuln, 0.24);
    this.setHeroState("dodge", 0.3);
    Snd.move();
    this.dust(h.x, BASE_Y, 4);
  },
  startSkill() {
    const h = this.hero, sk = this.skill;
    if (h.skillCd > 0) { this.flashNote("亲和术还在回气。"); return; }
    if (h.mp < sk.cost) { this.flashNote("念不足：" + sk.n + " 需要 " + sk.cost + " 念。"); return; }
    h.mp -= sk.cost;
    h.skillCd = 3.0;
    this.setHeroState("skill", 0.4);
    Snd.cast(420 + (G.chosen || 0) * 18);
    this.setMsg("亲和术 · " + sk.n);
    this.addVfx(11, h.x - 16, this.heroDrawY() + 2, this.aff.c, 0.42, 1.1);
  },
  doProve() {
    const h = this.hero;
    if (h.proveCd > 0) return;
    // 优先：打断蓄势 / 全鸣
    const ch = this.foes.find((e) => e.alive && e.charging && (e.state === "windup" || e.state === "recover"));
    if (ch) {
      if (this.pool <= 0) { this.flashNote("手记里的证据已经用尽了。"); return; }
      this.pool--;
      G.ch1.duizheng++; if (G.s0) G.s0.purifies++;
      h.proveCd = 0.9;
      this.setHeroState("prove", 0.3);
      Snd.prove();
      const wasRing = ch.phase === "ring";
      this.interruptFoe(ch, wasRing ? 1.6 : 1.3);
      this.addVfx(9, ch.x - 16, this.foeDrawY(ch) + 4, "#fff2c8", 0.5, 1.3);
      this.addVfx(14, ch.x - 16, this.foeDrawY(ch) - 6, "#ffd98a", 0.5, 1.1);
      this.addFx(ch.x, this.foeDrawY(ch) - 8, "净化！", "#ffe39a", { big: true, dur: 1.1, vy: -10 });
      this.hitFoe(ch, BC.duizhengDmg + (wasRing ? 2 : 0), { color: "#ffe39a", heavy: true, pierce: true });
      this.setMsg("净化 · 打断它的蓄势！");
      return;
    }
    // 破绽处决
    const vuln = this.nearestFoe() && this.hasSt(this.nearestFoe(), "vuln") ? this.nearestFoe() : null;
    if (vuln && this.pool > 0) {
      this.pool--;
      G.ch1.duizheng++; if (G.s0) G.s0.purifies++;
      h.proveCd = 0.9;
      this.setHeroState("prove", 0.3);
      Snd.prove();
      this.addVfx(9, vuln.x - 16, this.foeDrawY(vuln) - 2, "#fff2c8", 0.5, 1.3);
      this.addFx(vuln.x, this.foeDrawY(vuln) - 8, "净化·处决", "#ffe39a", { big: true, dur: 1.0 });
      this.hitFoe(vuln, BC.duizhengDmg + 5, { color: "#ffe39a", heavy: true });
      vuln.staggerT = Math.max(vuln.staggerT, 0.8);
      this.setMsg("净化 · 剥掉它的魔气！");
      return;
    }
    // 取证：不消耗证据，开破绽
    const tgt = this.targetFoe();
    if (!tgt) return;
    if (tgt.proven) { this.flashNote("这一份已经取过样了——等它蓄势，用【净化】打断。"); return; }
    tgt.proven = true;
    h.proveCd = 1.0;
    this.setHeroState("prove", 0.3);
    Snd.prove();
    this.applyStatus(tgt, "vuln");
    this.addVfx(9, tgt.x - 16, this.foeDrawY(tgt) + tgt.fh * 0.4 - 14, "#fff2c8", 0.5, 1.2);
    this.addVfx(14, tgt.x - 16, this.foeDrawY(tgt) - 2, "#ff9ad4", 0.5);
    this.addFx(tgt.x, this.foeDrawY(tgt) - 10, "破绽！", "#ff9ad4", { dur: 0.9 });
    this.setMsg("取样 · 看穿 " + tgt.name + " 的破绽");
  },
  useItem(kind) {
    const h = this.hero;
    if (h.itemCd > 0) return;
    if (this.items[kind] <= 0) { this.flashNote("行囊里没有这个了。"); return; }
    if (kind === "potion" && h.hp >= h.maxHp) { this.flashNote("生命已满，不必浪费红药。"); return; }
    if (kind === "ether" && h.mp >= h.maxMp) { this.flashNote("念已满，不必浪费蓝药。"); return; }
    this.items[kind]--;
    h.itemCd = 0.7;
    this.setHeroState("item", 0.36);
    Snd.ok();
    if (kind === "potion") this.healHero(BC.items.potion.heal);
    else {
      const before = h.mp;
      h.mp = Math.min(h.maxMp, h.mp + BC.items.ether.mp);
      this.addFx(h.x, this.heroDrawY() - 8, "+" + (h.mp - before) + "念", "#8ac6ff");
      this.addVfx(4, h.x - 16, this.heroDrawY() - 4, "#8ac6ff", 0.5);
      Snd.cast(700);
    }
  },
  moveDir() {
    const held = G.held;
    let d = 0;
    if (held.has("KeyA") || held.has("ArrowLeft")) d -= 1;
    if (held.has("KeyD") || held.has("ArrowRight")) d += 1;
    if (d) return d;
    if (this.moveTargetX !== null && this.moveTargetT > 0) {
      const dx = this.moveTargetX - this.hero.x;
      if (Math.abs(dx) > 3) return dx > 0 ? 1 : -1;
      this.moveTargetX = null;
    }
    return 0;
  },
  cycleTarget(dir = 1) {
    const alive = this.foes.filter((e) => e.alive);
    if (alive.length < 2) return;
    for (let n = 1; n <= this.foes.length; n++) {
      const i = (this.target + dir * n + this.foes.length * 4) % this.foes.length;
      if (this.foes[i] && this.foes[i].alive) { this.target = i; Snd.move(); return; }
    }
  },

  // ------------------------------------------------------------ 伤害 / 治疗
  hitFoe(e, raw, opt = {}) {
    if (!e.alive) return 0;
    let dmg = raw;
    if (this.hasSt(e, "vuln")) dmg = Math.round(dmg * BC.status.vuln.mul);
    let absorbed = 0;
    if (e.shield > 0 && !opt.pierce) {
      absorbed = Math.min(e.shield, dmg);
      e.shield -= absorbed;
      dmg -= absorbed;
    } else if (e.shield > 0 && opt.pierce) {
      this.addFx(e.x, this.foeDrawY(e) - 10, "破盾", "#ffe2a6", { dur: 0.7 });
      e.shield = 0;
    }
    e.hp = Math.max(0, e.hp - dmg);
    const cy = this.foeDrawY(e) + e.fh * 0.45;
    if (absorbed > 0 && dmg === 0) this.addFx(e.x, cy - 12, "盾挡 " + absorbed, "#9fd6ff");
    else this.addFx(e.x + (Math.random() * 10 - 5), cy - 10, "-" + dmg, "#fff0c8", { big: dmg >= 14 || !!opt.heavy });
    this.animUnit(e, "hurt", 0.24);
    e.flashT = 0.12;
    e.kb = (opt.heavy ? 46 : 22) + (opt.knock || 0);
    this.spark(e.x, cy, opt.color || "#ffd9c0", opt.heavy ? 12 : 7, opt.heavy ? 82 : 56);
    this.addVfx(2, e.x - 16, cy - 16, opt.color || "#ffd9c0", 0.28);
    if (opt.heavy) { this.shakeIt(4); Snd.hit(true); this.hitstop = Math.max(this.hitstop, 0.075); }
    else { this.shakeIt(2); Snd.hit(false); this.hitstop = Math.max(this.hitstop, 0.045); }
    if (opt.interrupt && e.alive && e.state === "windup" && e.phase !== "ring") {
      e.staggerT = Math.max(e.staggerT, 1.0);
      e.state = "stagger"; e.charging = false;
      e.intent = this.nextIntent(e, e.phase === "ring");
      this.addFx(e.x, this.foeDrawY(e) - 10, "打断！", "#ffe39a", { dur: 0.8 });
    }
    if (e.hp <= 0) {
      e.alive = false; e.deadT = 0; e.charging = false; e.shield = 0; e.state = "dead";
      this.addVfx(15, e.x - 16, cy - 16, "#e0c8ff", 0.55, 1.3);
      this.spark(e.x, cy, "#e0c8ff", 16, 90);
      Snd.knock();
      this.setMsg(e.name + " 倒下了！");
      if (!this.targetFoe()) this.target = Math.max(0, this.foes.findIndex((f) => f.alive));
    }
    return dmg;
  },
  interruptFoe(e, sec = 1.3) {
    const ring = e.phase === "ring";
    e.state = "stagger";
    e.staggerT = sec;
    e.charging = false;
    e.shield = 0;
    this.applyStatus(e, "vuln");
    this.shakeIt(4);
    if (ring) {
      e.phase = "p1";
      e.ringCd = e.d.ring.cd;
      e.ringN = 0;
    }
    e.intent = this.nextIntent(e, true);
  },
  // 闪避 / 招架 / 格挡 / 护盾 / 减伤
  hitHero(raw, opt = {}) {
    const h = this.hero;
    if (this.heroDead) return 0;
    const hy = this.heroDrawY() + 14;
    if (h.state === "dodge") {
      this.addFx(h.x, hy - 20, "闪避", "#bfe8d0", { dur: 0.6 });
      this.spark(h.x, hy - 10, "#bfe8d0", 5, 40);
      return 0;
    }
    if (h.invuln > 0) return 0;
    const foe = opt.foe || null;
    if (h.state === "guard" && h.parryT > 0) {
      h.parryT = 0;
      h.invuln = 0.25;
      h.mp = Math.min(h.maxMp, h.mp + 2);
      Snd.ward(); Snd.hit(true);
      this.shakeIt(3); this.hitstop = 0.09; this.slowmo = 0.2;
      this.addFx(h.x, hy - 24, "招架！", "#ffe39a", { big: true, dur: 0.9, vy: -10 });
      this.addVfx(2, h.x + 8, hy - 16, "#ffe39a", 0.34, 1.1);
      this.spark(h.x + 10, hy - 10, "#ffe39a", 12, 90);
      if (foe && foe.alive) {
        this.animUnit(foe, "hurt", 0.3);
        foe.staggerT = Math.max(foe.staggerT, 1.25);
        foe.state = "stagger";
        foe.charging = false;
        this.applyStatus(foe, "vuln");
        this.addFx(foe.x, this.foeDrawY(foe) - 8, "失衡", "#ff9ad4", { dur: 0.8 });
      }
      return 0;
    }
    let dmg = raw;
    if (h.state === "guard") dmg = Math.round(dmg * 0.35);
    if (this.hasSt(h, "guard")) dmg = Math.round(dmg * BC.status.guard.mul);
    let absorbed = 0;
    if (h.shield > 0) {
      absorbed = Math.min(h.shield, dmg);
      h.shield -= absorbed;
      dmg -= absorbed;
    }
    h.hp = Math.max(0, h.hp - dmg);
    h.invuln = 0.38;
    h.flashT = 0.14;
    if (absorbed > 0 && dmg === 0) this.addFx(h.x, hy - 16, "盾挡 " + absorbed, "#9fd6ff");
    else this.addFx(h.x + (Math.random() * 8 - 4), hy - 22, "-" + dmg, opt.dot ? "#ffb47a" : "#ff8a7a", { big: dmg >= 14 });
    this.spark(h.x, hy - 10, "#ffb0a0", 9, 70);
    this.addVfx(2, h.x - 16, hy - 18, "#ffb0a0", 0.3);
    this.shakeIt(opt.heavy ? 5 : 3);
    if (h.state !== "guard") {
      this.setHeroState("hurt", 0.22);
      h.kb = -(opt.heavy ? 64 : 36);
    }
    if (opt.heavy) Snd.hurt(); else Snd.hit(false);
    if (h.hp <= 0) {
      if (h.reviveLeft > 0) {
        h.reviveLeft--;
        h.hp = Math.round(h.maxHp * 0.4);
        this.addVfx(6, h.x - 16, hy - 20, "#ff9a6a", 0.6, 1.2);
        this.addFx(h.x, hy - 28, "余烬复燃", "#ffb47a");
        this.setMsg("胸口的火星炸开——余烬复燃！");
        Snd.heal();
      } else this.onHeroZero();
    }
    return dmg;
  },
  onHeroZero() {
    if (this.heroDead) return;
    this.hero.hp = 0;
    this.heroDead = true;
    this.setHeroState("down", 99);
    Snd.lose();
  },
  healHero(n, silent = false) {
    const h = this.hero;
    if (h.hp <= 0) return;
    const before = h.hp;
    h.hp = Math.min(h.maxHp, h.hp + n);
    const got = h.hp - before;
    if (got > 0) this.addFx(h.x, this.heroDrawY() - 8, "+" + got, "#8fe79a");
    if (!silent) { this.addVfx(6, h.x - 16, this.heroDrawY() - 4, "#8fe79a", 0.5); Snd.heal(); }
  },
  healAlly(n) {
    const a = this.ally;
    if (!a || !a.alive) return;
    const before = a.hp;
    a.hp = Math.min(a.maxHp, a.hp + n);
    const got = a.hp - before;
    if (got > 0) this.addFx(a.x, BASE_Y - 42, "+" + got, "#8fe79a");
    this.addVfx(6, a.x - 16, BASE_Y - 48, "#bfe8d0", 0.5);
  },
  hitAlly(raw) {
    const a = this.ally;
    if (!a || !a.alive) return;
    let dmg = raw;
    if (this.hasSt(a, "guard")) dmg = Math.round(dmg * BC.status.guard.mul);
    a.hp = Math.max(0, a.hp - dmg);
    a.flashT = 0.14;
    this.addFx(a.x, BASE_Y - 40, "-" + dmg, "#ffb0a0");
    this.animUnit(a, "hurt", 0.3);
    if (a.hp <= 0) {
      a.alive = false;
      this.setMsg((a.name || "同行者") + "被击倒了！");
      this.addVfx(15, a.x - 16, BASE_Y - 50, "#bfe8d0", 0.55, 1.2);
    }
  },

  // ------------------------------------------------------------ 模拟主循环
  update(dt) {
    this.t += dt;
    if (this.dlg) {
      if (this.dlg.open) this.dlg.update(dt);
      return;
    }
    this.acc += Math.min(dt, 0.05);
    let guard = 0;
    while (this.acc >= STEP && guard++ < 5) {
      this.acc -= STEP;
      this.step(STEP);
    }
  },
  step(dt) {
    if (this.phase === "victory") {
      this.tickFx(dt);
      this.winT += dt;
      if (this.winT > 0.85 && !this.dlg) {
        Snd.stopBgm();
        const next = this.def.next || { scene: "cover", params: {} };
        this.dlg = new Dialog(this.def.win, {
          boxed: true,
          onDone: () => { this.dlg = null; G.goto(next.scene, next.params || {}); },
        });
      }
      return;
    }
    if (this.phase === "lose") {
      this.tickFx(dt);
      this.loseT += dt;
      if (this.loseT > 2.1 && !this.over) {
        this.over = true;
        G.ch1.downs = (G.ch1.downs || 0) + 1;
        G.goto("battle", { id: this.bid, retry: true });
      }
      return;
    }
    if (this.phase !== "fight") return;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    let sd = dt;
    if (this.slowmo > 0) { this.slowmo -= dt; sd = dt * 0.35; }
    this.tickFx(sd);
    this.tickStatus(sd);
    this.stepHero(sd);
    this.stepAlly(sd);
    for (const e of this.foes) this.stepFoe(e, sd);
    this.separateFoes();
    if (this.heroDead) { this.defeat(); return; }
    if (!this.firstAlive()) { this.victory(); return; }
  },
  tickStatus(dt) {
    const units = [this.hero, this.ally, ...this.foes];
    for (const u of units) {
      if (!u) continue;
      for (const k in u.st) {
        u.st[k].t -= dt;
        if (u.st[k].t <= 0) delete u.st[k];
      }
    }
    this.dotT += dt;
    if (this.dotT < 1.0) return;
    this.dotT -= 1.0;
    for (const u of units) {
      if (!u || (u !== this.hero && u !== this.ally && !u.alive) || (u === this.ally && !u.alive)) continue;
      for (const k of ["spore", "burn"]) {
        if (!this.hasSt(u, k)) continue;
        const d = BC.status[k].dot;
        const cx = u === this.hero ? u.x : u.x;
        const cy = u === this.hero ? this.heroDrawY() + 10 : (u === this.ally ? BASE_Y - 30 : this.foeDrawY(u) + u.fh * 0.4);
        if (u === this.hero) {
          u.hp = Math.max(0, u.hp - d);
          this.addFx(cx, cy - 8, "-" + d, k === "burn" ? "#ff9a4a" : "#9be08a");
          if (u.hp <= 0) this.onHeroZero();
        } else if (u === this.ally) {
          u.hp = Math.max(0, u.hp - d);
          this.addFx(cx, cy - 8, "-" + d, "#ffb0a0");
          if (u.hp <= 0) { u.alive = false; this.setMsg((u.name || "同行者") + "被击倒了！"); }
        } else {
          u.hp = Math.max(0, u.hp - d);
          this.addFx(cx, cy - 8, "-" + d, k === "burn" ? "#ff9a4a" : "#9be08a");
          this.addVfx(k === "burn" ? 5 : 13, cx - 16, cy, k === "burn" ? "#ff9a4a" : "#9be08a", 0.36);
          if (u.hp <= 0) {
            u.alive = false; u.deadT = 0; u.charging = false; u.state = "dead";
            this.addVfx(15, u.x - 16, cy - 16, "#e0c8ff", 0.55, 1.3);
            this.setMsg(u.name + " 被" + (k === "burn" ? "灼烧" : "孢子") + "耗尽了。");
          }
        }
      }
    }
  },
  stepHero(dt) {
    const h = this.hero;
    for (const k of ["invuln", "dodgeCd", "skillCd", "proveCd", "itemCd", "parryT"]) if (h[k] > 0) h[k] = Math.max(0, h[k] - dt);
    if (h.comboT > 0) { h.comboT -= dt; if (h.comboT <= 0) h.combo = 0; }
    h.mp = Math.min(h.maxMp, h.mp + 0.75 * dt);
    if (h.regen && h.hp > 0) {
      h.regenT = (h.regenT || 0) + dt;
      if (h.regenT >= 2.5) { h.regenT = 0; this.healHero(h.regen, true); }
    }
    if (this.moveTargetT > 0) this.moveTargetT -= dt;
    const dir = this.moveDir();
    h.t += dt;

    if (h.state === "charge") {
      h.chargeT += dt;
      if (h.chargeT >= 0.16 && !G.held.has("KeyK")) { this.releaseHeavy(); return; }
      h.chargeT = Math.min(0.8, h.chargeT);
      if (dir) h.x = clamp(h.x + dir * 32 * dt, HERO_MIN, HERO_MAX);
      if (Math.random() < 0.18) this.spark(h.x + 12, this.heroDrawY() + 14, this.aff.c, 1, 18);
      return;
    }
    if (h.state === "guard") {
      if (h.t >= 0.22 && !G.held.has("KeyL")) { this.setHeroState("idle"); return; }
      if (dir) h.x = clamp(h.x + dir * 30 * dt, HERO_MIN, HERO_MAX);
      return;
    }
    if (h.state === "dodge") {
      if (h.t < 0.2) h.x = clamp(h.x + h.dodgeDir * 235 * dt, HERO_MIN, HERO_MAX);
      if (Math.random() < 0.5) this.ghosts.push({ x: h.x, y: this.heroDrawY(), fi: spriteFrame(IMG.heroBattle, 32, "idleA"), t: 0, dur: 0.2 });
      if (h.t >= h.dur) this.setHeroState("idle");
      return;
    }
    if (h.state === "hurt" || h.state === "down") {
      if (h.kb) { h.x = clamp(h.x + h.kb * dt, HERO_MIN, HERO_MAX); h.kb *= 0.86; }
      if (h.state === "hurt" && h.t >= h.dur) this.setHeroState("idle");
      return;
    }
    if (h.state === "idle") {
      if (dir) {
        h.x = clamp(h.x + dir * 84 * dt, HERO_MIN, HERO_MAX);
        if (Math.random() < 0.08) this.dust(h.x - dir * 6, BASE_Y, 1);
      }
      return;
    }
    // 攻击 / 技能 / 道具 / 对证
    if (h.state === "light1" || h.state === "light2" || h.state === "light3" || h.state === "heavy" || h.state === "skill" || h.state === "item" || h.state === "prove") {
      const active = h.state === "light1" ? [0.09, 0.17]
        : h.state === "light2" ? [0.10, 0.19]
        : h.state === "light3" ? [0.14, 0.26]
        : h.state === "heavy" ? [0.16, 0.30]
        : h.state === "skill" ? [0.22, 0.26]
        : null;
      if (active && !h.hitDone && h.t >= active[0] && h.t <= active[1]) {
        h.hitDone = true;
        this.resolveHeroAttack(h.state);
      }
      if (h.t >= h.dur) {
        const buf = h.buffered;
        this.setHeroState("idle");
        if (buf) this.heroAction(buf);
      }
    }
  },
  resolveHeroAttack(state) {
    const h = this.hero;
    let dmg = this.heroAtk(), reach = 42, heavy = false, pierce = false, interrupt = false;
    let color = this.aff.c, fx = 0, multi = false, knock = 0;
    if (state === "light2") { dmg = Math.round(dmg * 1.2); reach = 44; h.x = clamp(h.x + 5, HERO_MIN, HERO_MAX); }
    else if (state === "light3") { dmg = Math.round(dmg * 1.7); reach = 48; heavy = true; multi = true; knock = 16; h.x = clamp(h.x + 10, HERO_MIN, HERO_MAX); }
    else if (state === "heavy") {
      const ch = h.heavyCharge || 0;
      dmg = Math.round(dmg * (1.4 + ch * 1.4));
      reach = 50; heavy = true; pierce = true; interrupt = ch >= 0.35; knock = 20; color = "#ffe2a6";
      h.x = clamp(h.x + 8, HERO_MIN, HERO_MAX);
      this.shakeIt(3);
    } else if (state === "skill") {
      const sk = this.skill;
      reach = 180;
      if (sk.kind === "shield") {
        h.shield += sk.pow; this.applyStatus(h, "guard");
        this.addVfx(7, h.x - 16, this.heroDrawY() + 2, color, 0.5, 1.2);
        this.addFx(h.x, this.heroDrawY() - 8, "盾+" + sk.pow, "#9fd6ff");
        Snd.ward();
        return;
      }
      if (sk.kind === "heal") {
        this.healHero(sk.pow);
        if (sk.cleanse) { delete h.st.spore; delete h.st.burn; this.addFx(h.x + 12, this.heroDrawY() - 16, "净化", "#a8f0b8", { dur: 0.8 }); }
        return;
      }
      dmg = sk.kind === "random" ? sk.pow + Math.floor(Math.random() * (sk.pow2 - sk.pow + 1)) : sk.pow;
      heavy = dmg >= 15; pierce = !!sk.pierce; fx = sk.fx ?? 0;
      if (sk.buff) { this.applyStatus(h, sk.buff); this.addFx(h.x, this.heroDrawY() - 16, BC.statusNames[sk.buff] || "强化", "#ffd98a", { dur: 0.8 }); }
      if (sk.heal) this.healHero(sk.heal);
      if (sk.mpBack) { h.mp = Math.min(h.maxMp, h.mp + sk.mpBack); this.addFx(h.x + 12, this.heroDrawY() - 16, "+" + sk.mpBack + "念", "#8ac6ff"); }
      if (sk.selfDmg) { h.hp = Math.max(1, h.hp - sk.selfDmg); this.addFx(h.x, this.heroDrawY() - 4, "-" + sk.selfDmg, "#ffb47a"); }
    }
    // 斩击弧
    this.addVfx(state === "skill" ? fx : (heavy ? 1 : 0), h.x + 16, this.heroDrawY() + 10, color, 0.26, heavy ? 1.25 : 1);
    const targets = this.foes.filter((e) => e.alive && e.x >= h.x - 6 && e.x <= h.x + reach);
    if (!targets.length) {
      if (state === "skill") this.addFx(h.x + 22, this.heroDrawY() - 6, "落空", "#c9bde6", { dur: 0.55 });
      return;
    }
    const list = multi && state === "light3" ? targets : [targets[0]];
    for (const e of list) {
      let base = dmg;
      if (this.skill && this.skill.darkBonus && e.d.dark && state === "skill") base = Math.round(base * this.skill.darkBonus);
      this.hitFoe(e, base, { color, heavy, pierce, interrupt, knock, silentAnim: false });
      if (state === "skill" && this.skill && this.skill.debuff && e.alive) {
        this.applyStatus(e, this.skill.debuff);
        this.addFx(e.x, this.foeDrawY(e) - 8, BC.statusNames[this.skill.debuff] || "异常", "#ff9ad4", { dur: 0.7 });
      }
    }
  },
  stepAlly(dt) {
    const a = this.ally;
    if (!a || !a.alive) return;
    const tx = clamp(this.hero.x - 36, 24, 156);
    a.x += clamp(tx - a.x, -66 * dt, 66 * dt);
    a.cd -= dt;
    if (a.healCd > 0) a.healCd -= dt;
    if (a.cd > 0) return;
    a.cd = 2.6;
    if (a.healCd <= 0 && this.hero.hp > 0 && this.hero.hp < this.hero.maxHp * 0.45) {
      a.healCd = 6.5;
      this.animUnit(a, "cast", 0.5);
      Snd.cast(720);
      this.setMsg(a.name + " · 风之愈合");
      this.healHero(a.heal || BC.ally.heal);
      return;
    }
    const foe = this.firstAlive();
    if (!foe) return;
    this.animUnit(a, "cast", 0.4);
    Snd.cast(640);
    this.addVfx(1, foe.x - 30, this.foeDrawY(foe) + foe.fh * 0.45 - 16, "#bfe8d0", 0.3);
    this.hitFoe(foe, a.atk, { color: "#bfe8d0" });
  },

  // ------------------------------------------------------------ 敌人 AI
  nextIntent(e, noRing = false) {
    const d = e.d;
    if (d.ring && !noRing) {
      if (e.phase === "ring") return { intent: "ring", n: 1, v: d.ring.waves[0] };
      if (e.hp / e.maxHp <= d.ring.threshold && e.ringCd <= 0) {
        e.phase = "ring"; e.ringN = 0;
        return { intent: "ring", n: 1, v: d.ring.waves[0] };
      }
    }
    if (e.ringCd > 0) e.ringCd--;
    const p = d.pattern[e.ai % d.pattern.length];
    e.ai++;
    return Object.assign({}, p);
  },
  startFoeWindup(e) {
    const it = e.intent;
    e.state = "windup";
    e.windupT = 0;
    e.charging = it.intent === "charge" || it.intent === "release" || it.intent === "ring";
    let dur = 0.62;
    if (it.intent === "charge") dur = 1.05;
    else if (it.intent === "release") dur = 0.55;
    else if (it.intent === "defend") dur = 0.55;
    else if (it.intent === "trick") dur = 0.7;
    else if (it.intent === "ring") dur = it.n >= 3 ? 1.45 : 0.9;
    if (this.hasSt(e, "slow")) dur *= 1.45;
    e.windupDur = dur;
    this.round++;
    if (it.intent === "charge") {
      Snd.knock();
      if (e.d.boss) { this.addVfx(15, e.x - 16, this.foeDrawY(e) + 8, "#b46ae8", 0.55, 1.4); this.addFx(e.x, this.foeDrawY(e) - 8, "重叩", "#e0a0ff"); }
      else this.addVfx(5, e.x - 16, this.foeDrawY(e) + 8, "#ffcf88", 0.5, 1.1);
      this.setMsg(e.name + " 蓄势：" + (it.label || "重击") + "（招架或【净化】打断）");
    } else if (it.intent === "ring") {
      Snd.bellHalf();
      const rn = e.d.ringName || "魔气全鸣";
      this.setMsg(it.n >= 3 ? rn + "！压下来了！" : rn + " " + it.n + "/3 —— 震波 " + it.v + "（【净化】打断）");
    }
  },
  executeFoeIntent(e) {
    const it = e.intent;
    const cy = this.foeDrawY(e) + e.fh * 0.45;
    const reach = 50 + e.fw * 0.25;
    const dist = Math.abs(e.x - this.hero.x);
    e.state = "recover";
    e.t = 0;
    e.charging = false;
    this.animUnit(e, "lunge", 0.28);
    if (it.intent === "attack") {
      Snd.slash();
      this.addVfx(0, e.x - 28, cy - 12, "#ffcfb0", 0.25);
      e.x = clamp(e.x - 10, FOE_MIN, FOE_MAX);
      if (dist <= reach) this.hitHero(it.v, { foe: e });
      e.intent = this.nextIntent(e);
      e.waitT = 0.5;
      return;
    }
    if (it.intent === "charge") {
      e.state = "windup";
      e.windupT = 0;
      e.windupDur = this.hasSt(e, "slow") ? 0.8 : 0.55;
      e.charging = true;
      e.intent = { intent: "release", v: it.v, label: it.label };
      this.setMsg(e.name + " · " + (it.label || "重击") + " 要落下来了！");
      return;
    }
    if (it.intent === "release") {
      Snd.hit(true);
      this.addVfx(1, e.x - 30, cy - 16, "#ffb14a", 0.32, 1.2);
      this.shakeIt(4);
      e.x = clamp(e.x - 14, FOE_MIN, FOE_MAX);
      if (dist <= reach + 10) this.hitHero(it.v, { heavy: true, foe: e });
      if (e.phase === "ring") e.intent = { intent: "ring", n: e.ringN + 1, v: e.d.ring.waves[Math.min(2, e.ringN)] };
      else e.intent = this.nextIntent(e);
      e.waitT = 0.62;
      return;
    }
    if (it.intent === "defend") {
      e.shield += it.v;
      Snd.ward();
      this.animUnit(e, "cast", 0.44);
      this.addVfx(7, e.x - 16, cy - 16, "#bfe0ff", 0.5, 1.1);
      this.addFx(e.x, this.foeDrawY(e) - 8, "盾+" + it.v, "#9fd6ff");
      this.setMsg(e.name + " 竖起护盾 +" + it.v);
      e.intent = this.nextIntent(e);
      e.waitT = 0.55;
      return;
    }
    if (it.intent === "trick") {
      Snd.cast(300);
      const st = it.st;
      const isV = st === "vuln", isS = st === "slow";
      const col = isV ? "#ff9ad4" : isS ? "#8fe6f0" : st === "burn" ? "#ff9a4a" : "#9be08a";
      this.addVfx(isV ? 14 : 13, this.hero.x - 16, this.heroDrawY() + 6, col, 0.5);
      if (dist <= 120) {
        this.applyStatus(this.hero, st);
        this.addFx(this.hero.x, this.heroDrawY() - 8, BC.statusNames[st] || "异常", col);
        this.setMsg(e.name + " · " + (it.label || "诡计") + "：" +
          ({ vuln: "乌然露出破绽", slow: "乌然迟缓了", burn: "乌然被灼烧", spore: "乌然被魔化" }[st] || "乌然中招"));
      }
      e.intent = this.nextIntent(e);
      e.waitT = 0.55;
      return;
    }
    if (it.intent === "ring") {
      const rg = e.d.ring, n = it.n;
      const dmg = rg.waves[n - 1];
      this.animUnit(e, "cast", 0.6);
      this.shakeIt(n >= 3 ? 6 : 3);
      this.addVfx(3, e.x - 48, cy - 40, "#c08aff", 0.6, 2.4);
      if (n >= 3) {
        Snd.bellHalf(); Snd.ring(); Snd.hit(true);
        this.setMsg(e.d.ringName ? e.d.ringName + "！" : "全鸣！");
        this.hitHero(dmg, { heavy: true, foe: e });
        if (this.ally && this.ally.alive) this.hitAlly(dmg);
        if (e.alive) {
          e.hp = Math.min(e.maxHp, e.hp + rg.heal);
          this.addFx(e.x, this.foeDrawY(e) + 8, "+" + rg.heal, "#8fe79a");
        }
        e.phase = "p1"; e.ringCd = rg.cd; e.ringN = 0;
        e.intent = this.nextIntent(e, true);
      } else {
        Snd.bellHalf(); Snd.knock();
        this.setMsg((e.d.ringName || "魔气全鸣") + " " + n + "/3 —— 震波 " + dmg + "（【净化】打断！）");
        this.hitHero(dmg, { heavy: false, foe: e });
        if (this.ally && this.ally.alive) this.hitAlly(dmg);
        e.ringN = n;
        e.intent = { intent: "ring", n: n + 1, v: rg.waves[n] };
      }
      e.waitT = 0.65;
      return;
    }
    e.intent = this.nextIntent(e);
    e.waitT = 0.5;
  },
  stepFoe(e, dt) {
    if (!e.alive) return;
    if (e.kb) { e.x = clamp(e.x + e.kb * dt, FOE_MIN, FOE_MAX); e.kb *= 0.85; }
    if (e.staggerT > 0) {
      e.staggerT -= dt;
      e.state = "stagger";
      e.charging = false;
      if (e.staggerT <= 0) { e.state = "idle"; e.waitT = 0.35; }
      return;
    }
    if (e.state === "recover") {
      e.t += dt;
      if (e.t >= 0.36) { e.state = "idle"; e.waitT = e.waitT ?? 0.45; }
      return;
    }
    if (e.state === "windup") {
      e.windupT += dt;
      const it = e.intent;
      if ((it.intent === "attack" || it.intent === "charge" || it.intent === "release") && Math.abs(e.x - this.hero.x) > 44) {
        e.x = clamp(e.x - 46 * dt, FOE_MIN, FOE_MAX);
      }
      // trick(vuln) 假动作：读条到 60% 时停半拍，骗招架
      let prog = e.windupT / e.windupDur;
      if (it.intent === "trick" && it.st === "vuln" && prog > 0.58 && prog < 0.78) prog = 0.58;
      if (e.windupT >= e.windupDur) this.executeFoeIntent(e);
      return;
    }
    // idle：向主角缓慢逼近，留出站位距离
    const desired = this.hero.x + 52;
    if (e.x > desired + 4) e.x = clamp(e.x - 24 * dt, FOE_MIN, FOE_MAX);
    else if (e.x < desired - 18) e.x = clamp(e.x + 12 * dt, FOE_MIN, FOE_MAX);
    e.waitT -= dt;
    if (e.waitT <= 0) this.startFoeWindup(e);
  },
  separateFoes() {
    const alive = this.foes.filter((e) => e.alive);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j];
        const dx = b.x - a.x;
        if (Math.abs(dx) < 34) {
          const push = (34 - Math.abs(dx)) / 2;
          const s = dx >= 0 ? 1 : -1;
          a.x = clamp(a.x - s * push, FOE_MIN, FOE_MAX);
          b.x = clamp(b.x + s * push, FOE_MIN, FOE_MAX);
        }
      }
    }
  },

  // ------------------------------------------------------------ 胜负
  victory() {
    if (this.phase === "victory") return;
    this.phase = "victory";
    this.winT = 0;
    Snd.win();
    if (!G.ch1.battles.includes(this.bid)) G.ch1.battles.push(this.bid);
    if (G.s0 && !G.s0.cleared.has(this.bid)) G.s0.cleared.add(this.bid);
    if (this.bid === "boss") G.flags.bossDone = true;
    if (G.s1b && G.s1b.flags) {
      if (this.bid === "otto") G.s1b.flags.ottoWin = true;
      if (this.bid === "nail") {
        G.s1b.flags.nailWin = true;
        G.s1b.flags.resonance = true;
        G.s1b.flags.letter = true;
      }
    }
    if (G.s1e && G.s1e.flags) {
      if (this.bid === "g1" || this.bid === "g2" || this.bid === "g3") G.s1e.flags[this.bid] = true;
      if (this.bid === "seal") G.s1e.flags.sealWin = true;
    }
  },
  defeat() {
    if (this.phase === "lose") return;
    this.phase = "lose";
    this.loseT = 0;
    this.over = false;
    Snd.stopBgm();
  },

  // ------------------------------------------------------------ 输入
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.phase !== "fight") return;
    if (k === "left" || k === "right") this.moveTargetX = null;
    if (ACT_KEYS.includes(k)) this.heroAction(k);
    else if (k === "esc") this.heroAction("esc");   // X / Esc 切目标（与 README 操作表一致；heroAction 内已实现 cycleTarget）
    else if (k === "enter") this.heroAction("j");
  },
  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (this.phase !== "fight") return;
    if (type === "move") return;
    if (y >= 136) {
      for (let i = 0; i < ACT_KEYS.length; i++) {
        if (hitR(BTN(i), x, y)) { this.heroAction(ACT_KEYS[i]); return; }
      }
      return;
    }
    for (const e of this.foes) {
      if (!e.alive) continue;
      const top = this.foeDrawY(e);
      if (x >= e.x - e.fw / 2 - 4 && x <= e.x + e.fw / 2 + 4 && y >= top && y <= BASE_Y + 6) {
        this.target = e.uid; Snd.move(); return;
      }
    }
    this.moveTargetX = clamp(x, HERO_MIN, HERO_MAX);
    this.moveTargetT = 2.5;
  },

  // ------------------------------------------------------------ 绘制
  draw(ctx) {
    const shx = this.shake > 0 ? Math.round(Math.sin(this.t * 78) * (1 + this.shake * 0.5)) : 0;
    const shy = this.shake > 0 ? Math.round(Math.cos(this.t * 63) * this.shake * 0.35) : 0;
    ctx.save();
    if (shx || shy) ctx.translate(shx, shy);

    const bg = IMG[this.bgKey] || IMG.tower;
    ctx.drawImage(bg, 0, 0);
    ctx.fillStyle = "rgba(6,5,16,0.26)";
    ctx.fillRect(0, 0, W, H);
    // 地平线：给单轴走位一个可读的地面
    ctx.fillStyle = "rgba(255,220,190,0.06)";
    ctx.fillRect(0, BASE_Y + 2, W, 1);
    const boss = this.foes.find((e) => e.d.boss);
    if (boss && boss.alive && boss.phase === "ring") {
      const p = 0.5 + 0.5 * Math.sin(this.t * 6);
      glow(ctx, boss.x, 96, 90, "#a05ae0", 0.22 + 0.16 * p);
    }

    // 敌人前摇预警圈
    for (const e of this.foes) {
      if (!e.alive || e.state !== "windup") continue;
      const p = clamp(e.windupT / e.windupDur, 0, 1);
      const it = e.intent;
      const col = it.intent === "ring" || it.intent === "release" || it.intent === "charge" ? "#ff6a8a"
        : it.intent === "defend" ? "#9fd6ff" : "#ffcf6a";
      ctx.globalAlpha = 0.25 + 0.45 * p;
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(e.x, BASE_Y + 1, 6 + p * (e.fw * 0.6), 2 + p * 3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // 影子
    const shadow = (x, w, a = 0.5) => {
      ctx.fillStyle = `rgba(4,3,12,${a})`;
      ctx.beginPath(); ctx.ellipse(x, BASE_Y + 1.5, w, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    };
    for (const e of this.foes) if (e.alive || e.deadT <= 0.35) shadow(e.x, e.d.shadow, e.d.hover ? 0.25 : 0.5);
    if (this.ally && this.ally.alive) shadow(this.ally.x, 9, 0.45);
    shadow(this.hero.x, 9, 0.45);

    // 闪避残影
    for (const g of this.ghosts) {
      ctx.globalAlpha = 0.4 * (1 - g.t / g.dur);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(IMG.heroBattle, g.fi * 32, 0, 32, 32, Math.round(g.x - 16), Math.round(g.y), 32, 32);
      ctx.globalAlpha = 1;
    }
    for (const e of this.foes) this.drawFoe(ctx, e);
    if (this.ally) this.drawAlly(ctx);
    this.drawHero(ctx);

    // 粒子
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.dur);
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
    }
    ctx.globalAlpha = 1;
    for (const v of this.vfx) {
      const k = v.t / v.dur;
      const im = tinted(v.n, v.color);
      const s = 32 * (v.scale || 1);
      ctx.globalAlpha = k < 0.25 ? k / 0.25 : 1 - Math.max(0, (k - 0.55) / 0.45);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, Math.round(v.x + 16 - s / 2), Math.round(v.y + 16 - s / 2) - k * 4, s, s);
      ctx.globalAlpha = 1;
    }
    for (const f of this.fx) {
      const k = f.t / f.dur;
      const yy = f.y + f.vy * k - (f.t < 0.08 ? 6 : 0);
      ctx.globalAlpha = Math.max(0, k > 0.7 ? (1 - k) / 0.3 : 1);
      useFont(ctx);
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillStyle = "rgba(14,10,24,0.9)"; ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(yy) + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, Math.round(f.x), Math.round(yy));
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = "left";

    this.drawFieldUI(ctx);
    if (this.phase === "lose") { ctx.restore(); this.drawLose(ctx); return; }
    if (this.dlg && this.dlg.open) { ctx.restore(); this.dlg.draw(ctx); return; }
    this.drawPanel(ctx);
    ctx.restore();
  },
  heroFrameName(h) {
    if (h.state === "light1" || h.state === "light2") return "slash";
    if (h.state === "light3" || h.state === "heavy") return h.t < h.dur * 0.45 ? "castA" : "slash";
    if (h.state === "charge") return h.chargeT < 0.4 ? "castA" : "castB";
    if (h.state === "skill" || h.state === "prove") return h.t < h.dur * 0.5 ? "castA" : "castB";
    if (h.state === "guard") return "guard";
    if (h.state === "hurt") return "hurt";
    if (h.state === "down") return "down";
    if (h.state === "dodge" || h.state === "item") return Math.floor(this.t * 14) % 2 ? "idleB" : "idleA";
    return Math.floor(this.t * 2.2) % 2 ? "idleB" : "idleA";
  },
  drawHero(ctx) {
    const h = this.hero;
    const y = this.heroDrawY();
    let ox = 0, oy = 0;
    if (h.state === "light1" || h.state === "light2" || h.state === "light3" || h.state === "heavy") {
      ox = Math.sin(clamp(h.t / h.dur, 0, 1) * Math.PI) * (h.state === "light1" ? 8 : 13);
    } else if (h.state === "hurt") {
      ox = Math.sin(this.t * 70) * 2;
    } else if (h.state === "dodge" || (h.state === "idle" && this.moveDir())) {
      oy = Math.abs(Math.sin(this.t * 14)) * -1;
      ox = this.moveDir() > 0 ? 2 : -2;
    }
    const fname = this.heroFrameName(h);
    const fi = spriteFrame(IMG.heroBattle, 32, fname);
    glow(ctx, h.x, y + 14, 22, h.state === "charge" ? "#ffe2a6" : this.aff.c, h.state === "charge" ? 0.24 : 0.10);
    ctx.imageSmoothingEnabled = false;
    const im = h.flashT > 0 ? whiteSprite(IMG.heroBattle, fi, 32, 32) : IMG.heroBattle;
    if (h.flashT > 0) ctx.drawImage(im, 0, 0, 32, 32, Math.round(h.x - 16 + ox), Math.round(y + oy), 32, 32);
    else ctx.drawImage(im, fi * 32, 0, 32, 32, Math.round(h.x - 16 + ox), Math.round(y + oy), 32, 32);
    if (h.shield > 0) this.drawShieldBubble(ctx, h.x, y + 10, h.shield);
    this.drawStatuses(ctx, h, h.x, y - 14);
    // 蓄力条
    if (h.state === "charge") {
      rect(ctx, h.x - 12, y - 9, 24, 3, "#1c1630");
      rect(ctx, h.x - 12, y - 9, Math.round(24 * clamp(h.chargeT / 0.8, 0, 1)), 3, h.chargeT >= 0.35 ? "#ffe39a" : "#ffcf6a");
    }
  },
  drawAlly(ctx) {
    const a = this.ally;
    const y = BASE_Y - 30;
    let ox = a.anim && a.anim.n === "cast" ? -4 : 0;
    if (a.anim && a.anim.n === "hurt") ox = Math.sin(this.t * 70) * 2;
    let fname = Math.floor(this.t * 2.0 + 1) % 2 ? "idleB" : "idleA";
    if (a.anim) fname = a.anim.n === "cast" ? "cast" : a.anim.n === "hurt" ? "hurt" : fname;
    const aimg = IMG[a.img] || IMG.ailaBattle;
    const fi = spriteFrame(aimg, 32, fname);
    ctx.imageSmoothingEnabled = false;
    if (!a.alive) {
      ctx.globalAlpha = 0.35;
      ctx.drawImage(aimg, 0, 0, 32, 32, Math.round(a.x - 16), Math.round(y + 10), 32, 32);
      ctx.globalAlpha = 1;
      return;
    }
    const im = a.flashT > 0 ? whiteSprite(aimg, fi, 32, 32) : aimg;
    if (a.flashT > 0) ctx.drawImage(im, 0, 0, 32, 32, Math.round(a.x - 16 + ox), Math.round(y), 32, 32);
    else ctx.drawImage(im, fi * 32, 0, 32, 32, Math.round(a.x - 16 + ox), Math.round(y), 32, 32);
    this.drawStatuses(ctx, a, a.x, y - 14);
  },
  drawFoe(ctx, e) {
    if (!e.alive && e.deadT > 0.55) return;
    const im = IMG[e.d.img];
    if (!im || !im.width) return;
    let y = this.foeDrawY(e), x = e.x;
    const fw = e.fw;
    // 首领体型放大（脚底对齐、血条/读条跟着抬高）
    const sc = e.d.boss ? 1.16 : 1;
    const dw = Math.round(fw * sc), dh = Math.round(e.fh * sc);
    let topOff = Math.round(y - (dh - e.fh));
    let fname = Math.floor(this.t * 2.1 + e.bob) % 2 ? "idleB" : "idleA";
    if (e.d.boss && (e.phase === "ring" || (e.anim && e.anim.n === "cast"))) fname = "cast";
    if (e.anim) {
      if (e.anim.n === "hurt") fname = "hurt";
      else if (e.anim.n === "lunge") x -= Math.sin(clamp(e.anim.t / e.anim.dur, 0, 1) * Math.PI) * 12;
    }
    if (e.state === "stagger") { fname = "hurt"; x += Math.round(Math.sin(this.t * 60) * 1.5); }
    const fi = spriteFrame(im, fw, fname);
    let alpha = 1;
    if (!e.alive) { alpha = Math.max(0, 1 - e.deadT / 0.55); y -= e.deadT * 18; topOff = Math.round(y - (dh - e.fh)); }
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    if (e.d.boss && e.phase === "ring") glow(ctx, e.x, y + e.fh * 0.45, e.fh * 0.75, "#b46ae8", 0.22 + 0.1 * Math.sin(this.t * 6));
    if (e.flashT > 0) {
      const w = whiteSprite(im, fi, fw, e.fh);
      ctx.drawImage(w, 0, 0, fw, e.fh, Math.round(x - dw / 2), topOff, dw, dh);
    } else ctx.drawImage(im, fi * fw, 0, fw, e.fh, Math.round(x - dw / 2), topOff, dw, dh);
    ctx.globalAlpha = 1;
    if (!e.alive) return;
    if (e.shield > 0) this.drawShieldBubble(ctx, e.x, y + e.fh * 0.45, e.shield);
    const bx = Math.round(e.x - 16), by = Math.round(topOff - 7);
    ctx.fillStyle = "rgba(10,8,20,0.85)"; ctx.fillRect(bx - 1, by - 1, 33, 5);
    ctx.fillStyle = e.d.boss ? "#c06ae0" : "#e05a52";
    ctx.fillRect(bx, by, Math.max(0, Math.round(32 * clamp(e.hp / e.maxHp, 0, 1))), 3);
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(bx, by, Math.max(0, Math.round(32 * clamp(e.hp / e.maxHp, 0, 1))), 1);
    if (this.targetFoe() === e) {
      const p = 0.6 + 0.4 * Math.sin(this.t * 6);
      ctx.globalAlpha = p; ctx.fillStyle = "#ffd98a";
      ctx.fillRect(bx - 3, by - 1, 2, 5); ctx.fillRect(bx + 33, by - 1, 2, 5);
      ctx.globalAlpha = 1;
    }
    const statusKeys = Object.keys(e.st).filter((k) => e.st[k].t > 0);
    let cx = Math.round(e.x - (statusKeys.length * 13) / 2);
    const ry = Math.round(topOff - 23);
    for (const k of statusKeys) {
      icon(ctx, IMG.uiStatus, BC.statusIcons[k], 12, cx, ry);
      cx += 13;
    }
    // 头顶实时读条
    this.drawFoeWindup(ctx, e, Math.round(e.x - 20), Math.round(topOff - 22 - (statusKeys.length ? 13 : 0)));
  },
  drawFoeWindup(ctx, e, x, y) {
    if (e.state !== "windup") return;
    const p = clamp(e.windupT / e.windupDur, 0, 1);
    const it = e.intent;
    const col = it.intent === "ring" || it.intent === "release" || it.intent === "charge" ? "#ff6a8a"
      : it.intent === "defend" ? "#9fd6ff" : "#ffcf6a";
    rect(ctx, x, y, 40, 4, "rgba(10,8,20,0.85)");
    rect(ctx, x + 1, y + 1, Math.max(1, Math.round(38 * p)), 2, col);
    if (p > 0.72) {
      ctx.fillStyle = col; ctx.fillRect(x + 19, y - 3, 2, 2);
    }
  },
  tinyNum(ctx, s, x, y) {
    useFont(ctx);
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(12,9,22,0.95)"; ctx.fillText(s, x + 1, y + 1);
    ctx.fillStyle = "#ffe8b0"; ctx.fillText(s, x, y);
  },
  drawStatuses(ctx, u, cx, y) {
    const keys = Object.keys(u.st).filter((k) => u.st[k].t > 0 && k !== "up");
    if (!keys.length) return;
    let x = Math.round(cx - (keys.length * 13) / 2);
    for (const k of keys) { icon(ctx, IMG.uiStatus, BC.statusIcons[k], 12, x, y); x += 13; }
  },
  drawShieldBubble(ctx, cx, cy, amount) {
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#9fd6ff"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    useFont(ctx); ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(12,9,22,0.95)"; ctx.fillText("盾" + amount, cx + 1, cy - 34);
    ctx.fillStyle = "#9fd6ff"; ctx.fillText("盾" + amount, cx, cy - 35);
  },
  intentInfo(e) {
    const it = e.intent;
    if (it.intent === "attack") return { ic: "attack", t: (it.label || "攻击") + " " + it.v, c: "#ff8a7a" };
    if (it.intent === "charge") return { ic: "charge", t: (it.label || "蓄势") + " " + it.v, c: "#ffcf6a" };
    if (it.intent === "release") return { ic: "release", t: (it.label || "重击") + " " + it.v, c: "#ffb14a" };
    if (it.intent === "defend") return { ic: "defend", t: "盾+" + it.v, c: "#9fd6ff" };
    if (it.intent === "trick") return { ic: "trick", t: it.st === "spore" ? "孢子" : "低语", c: "#d6a0ff" };
    if (it.intent === "ring") {
      const rn = e.d.ringName;
      return { ic: "ring", t: it.n >= 3 ? (rn ? "共鸣！" : "全鸣！") : (rn ? "震波" + it.v : "钟波" + it.v), c: "#e0a0ff" };
    }
    if (it.intent === "stagger") return { ic: null, t: "硬直", c: "#ffe39a" };
    return { ic: null, t: "", c: "#fff" };
  },
  drawFieldUI(ctx) {
    const tgt = this.targetFoe();
    box(ctx, 6, 5, 104, 29, "rgba(10,9,22,0.82)", "rgba(120,108,170,0.55)");
    if (tgt) {
      txt(ctx, tgt.name, 12, 8, "#f3ead4");
      txt(ctx, tgt.hp + "/" + tgt.maxHp, 104, 8, tgt.hp / tgt.maxHp < 0.35 ? "#ff9a8a" : "#e8dcc0", "right");
      const bw = 94;
      rect(ctx, 11, 23, bw, 6, "#2a1c2e");
      rect(ctx, 12, 24, Math.max(0, Math.round((bw - 2) * clamp(tgt.hp / tgt.maxHp, 0, 1))), 4, tgt.d.boss ? "#c06ae0" : "#e05a52");
      if (tgt.shield > 0) txt(ctx, "盾" + tgt.shield, 102, 21, "#9fd6ff", "right");
      let sx = 10;
      for (const k of Object.keys(tgt.st).filter((k) => tgt.st[k].t > 0)) {
        icon(ctx, IMG.uiStatus, BC.statusIcons[k], 12, sx, 36); sx += 14;
      }
      if (tgt.proven) { icon(ctx, IMG.uiCommands, 2, 16, sx - 1, 34); sx += 16; }
    }
    // 右上：敌人意图与实时读条（最多两项）
    box(ctx, 114, 5, 202, 29, "rgba(10,9,22,0.82)", "rgba(120,108,170,0.55)");
    const alive = this.foes.filter((e) => e.alive).slice(0, 2);
    if (!alive.length) txt(ctx, "……", 119, 8, "#c9bde6");
    alive.forEach((e, i) => {
      const y = 7 + i * 13;
      const info = this.intentInfo(e);
      if (info.ic) icon(ctx, IMG.uiIntent, INTENT_ICON[info.ic] ?? 0, 12, 118, y);
      txt(ctx, e.name.slice(0, 6), 132, y, "#e8dcc0");
      txt(ctx, info.t, 195, y, info.c);
      if (e.state === "windup") {
        const p = clamp(e.windupT / e.windupDur, 0, 1);
        rect(ctx, 252, y + 4, 58, 4, "#2a1c2e");
        rect(ctx, 253, y + 5, Math.round(56 * p), 2, info.c);
      } else if (e.state === "stagger") txt(ctx, "失衡", 256, y, "#ffe39a");
      else txt(ctx, "逼近", 256, y, "#8d8078");
    });
    if (this.note) {
      box(ctx, 6, 40, Math.min(300, 12 + this.note.text.length * 11), 16, "rgba(24,16,36,0.9)", "rgba(255,217,138,0.6)");
      txt(ctx, this.note.text, 12, 42, "#ffe2a6");
    } else if (this.msg) {
      txt(ctx, this.msg, 8, 42, "#d0c4e8");
    }
  },
  drawPanel(ctx) {
    rect(ctx, 0, 134, W, 46, "rgba(9,7,20,0.94)");
    ctx.fillStyle = "rgba(255,217,138,0.8)"; ctx.fillRect(0, 134, W, 1);
    ctx.fillStyle = "rgba(90,70,120,0.5)"; ctx.fillRect(0, 135, W, 1);
    const h = this.hero;
    // 左栏四行：HP / MP + 净化池 / 亲和 / 同行者，宽度压在按钮区（x=113）以内
    rect(ctx, 4, 139, 40, 7, "#221a30");
    rect(ctx, 4, 139, Math.max(0, Math.round(40 * clamp(h.hp / h.maxHp, 0, 1))), 7, h.hp / h.maxHp < 0.3 ? "#ff6a5a" : "#8fe08a");
    txt(ctx, h.hp + "/" + h.maxHp, 46, 136, h.hp / h.maxHp < 0.3 ? "#ff9a8a" : "#e8dcc0");
    txt(ctx, "净×" + this.pool, 82, 136, this.pool > 0 ? "#ffe2a6" : "#6a607a");
    const mpw = 40;
    rect(ctx, 4, 151, mpw, 7, "#141c30");
    rect(ctx, 4, 151, Math.max(0, Math.round(mpw * clamp(h.mp / h.maxMp, 0, 1))), 7, "#6fb0ff");
    txt(ctx, h.mp + "/" + h.maxMp, 46, 148, "#cfe0ff");
    affIcon(ctx, G.chosen || 0, 4, 160);
    txt(ctx, this.aff.s, 22, 162, "#ffd98a");
    if (this.ally && this.ally.alive) txt(ctx, this.ally.name + " " + this.ally.hp + "/" + this.ally.maxHp, 22, 170, "#bfe8d0");
    for (let i = 0; i < ACT_KEYS.length; i++) {
      const r = BTN(i), key = BTN_LABEL[i][0], label = BTN_LABEL[i][1];
      let cd = 0, dis = false;
      if (i === 3) cd = h.dodgeCd / 0.78;
      else if (i === 4) { cd = h.skillCd / 3.0; dis = h.mp < this.skill.cost; }
      else if (i === 5) cd = h.proveCd / 1.0;
      else if (i === 6) { cd = h.itemCd / 0.7; dis = this.items.potion <= 0; }
      else if (i === 7) { cd = h.itemCd / 0.7; dis = this.items.ether <= 0; }
      const pressed = this.press && this.press.btn === ACT_KEYS[i];
      rect(ctx, r.x, r.y, r.w, r.h, pressed ? "#4a386e" : "#1c1630", pressed ? "#ffe2a6" : (dis ? "#2a223c" : "#473b68"));
      txt(ctx, key, r.x + 3, r.y + 3, "#ffd98a");
      const lab = i === 6 ? "红×" + this.items.potion : i === 7 ? "蓝×" + this.items.ether : label;
      txt(ctx, lab, r.x + (key.length > 1 ? 20 : 14), r.y + 3, dis || cd > 0 ? "#6a607a" : (i === 6 ? "#8fe79a" : i === 7 ? "#8ac6ff" : "#ded3f0"));
      if (cd > 0) {
        ctx.fillStyle = "rgba(8,6,16,0.6)";
        ctx.fillRect(r.x + 1, r.y + r.h - 3, Math.round((r.w - 2) * clamp(cd, 0, 1)), 2);
      }
    }
  },
  drawLose(ctx) {
    ctx.fillStyle = `rgba(7,6,13,${clamp(this.loseT / 1.1, 0, 0.88)})`;
    ctx.fillRect(0, 0, W, H);
    if (this.loseT > 0.5) {
      ctx.globalAlpha = clamp((this.loseT - 0.5) / 0.4, 0, 1);
      bigTxt(ctx, "眼前一黑……", 160, 76, "#f3ead4", 2);
      txt(ctx, "光点晃了一下，把你从地上拽了起来。", 160, 116, "#b9a9d8", "center");
      ctx.globalAlpha = 1;
    }
  },
};

// 量文字宽度用的临时离屏 ctx
let _mctxCache = null;
function _mctx() {
  if (!_mctxCache) {
    const c = document.createElement("canvas");
    c.width = 8; c.height = 8;
    _mctxCache = c.getContext("2d");
  }
  return _mctxCache;
}
