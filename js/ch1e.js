// 第一章终幕「根下的星」场景运行器（v0.14.0）
// c1shelter 收容所：理线索 → 大阿尔卡夏「星」现身指路（王立魔法学院地下）→ 出发
// c1wall 学院后墙潜行长图：巡卫灯光 / 暗影 / Shift 潜行 / 察觉条；被发现退回起点重来 → 栅口 → 三场卫兵战
// c1vault 地下封印区：6 证物 / 4 推证 → 罐前读推证 → 世界之根低语（拒绝）→ 封印实验体（星加入）→ c1exit
// c1exit 星利诱被拒 → 墙外：芙蕾雅以灯作饵受伤，比口型「东西拿到了吗？」→ c1end5
// c1end5 终幕章末卡（收尾钩子只在卡上）
import { S1E, CASE5, ENDING1E } from "./story1e.js?v=150";
import { G } from "./state.js?v=150";
import { Snd } from "./audio.js?v=150";
import { IMG } from "./assets.js?v=150";
import { W, H, INK, INK2, INK3, RED, txt, wrap, box, bigTxt, glow, tri, Dialog, rgba } from "./ui.js?v=150";
import { drawHero } from "./ch0.js?v=150";
import { CardNav } from "./endnav.js?v=150";

const BUBBLE = "rgba(10,8,20,0.72)";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EV_TOTAL = CASE5.evidence.length, DER_TOTAL = CASE5.deductions.length;
const evDef = (id) => CASE5.evidence.find((e) => e.id === id);
const allDerived = () => CASE5.deductions.every((d) => G.s1e.derived.has(d.key));

function topBar(c, place, tagText) {
  const p = S1E.places[place];
  if (!p) return;
  c.fillStyle = "#0a0816";
  c.fillRect(0, 0, W, 30);
  c.fillStyle = "rgba(255,217,138,0.35)";
  c.fillRect(0, 30, W, 1);
  txt(c, p.name, 8, 2, "#ffe2a6");
  txt(c, p.sub, 312, 2, "#cbbde6", "right");
  txt(c, tagText || p.tag, 312, 15, "#8e80ae", "right");
}

function strip(c, text, right = "Tab 手记") {
  c.fillStyle = "rgba(8,6,18,0.82)";
  c.fillRect(0, 166, W, 14);
  c.fillStyle = "rgba(255,217,138,0.28)";
  c.fillRect(0, 166, W, 1);
  if (text) {
    txt(c, text, 8, 168, "#ffe2a6");
    if (right) txt(c, right, 312, 168, "#9c8dbb", "right");
  } else {
    txt(c, "WASD 行走 · E 交互 · Tab 手记 · P 帮助", 8, 168, "#9c8dbb");
    if (right) txt(c, right, 312, 168, "#9c8dbb", "right");
  }
}

function drawLabel(c, x, y, s) {
  c.font = "12px 'Fusion Pixel 12', monospace";
  const w = Math.ceil(c.measureText(s).width) + 10;
  const bx = clamp(Math.round(x - w / 2), 3, W - w - 3);
  c.fillStyle = BUBBLE;
  c.fillRect(bx, Math.round(y - 12), w, 13);
  txt(c, s, bx + 5, Math.round(y - 11), "#e8dcff");
}

// ------------------------------------------------------------------ 长地图探索模板（相机横向滚动）
const Base1e = {
  place: "c1shelter",
  bgKey: "bgShelter",
  mapW: 320,
  bounds: { x0: 28, x1: 294, y0: 144, y1: 166 },
  spawn: { x: 78, y: 160 },
  spawnRight: null,
  camX: 0,
  objs: [],
  npcs: [],
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.busy = false;
    G.s1e.place = this.place;
    if (!p.keep) this.looked = new Set();
    if (!this.looked) this.looked = new Set();
    this.h = p.keep && this.h ? this.h : { ...this.spawn, dir: "down", face: "right", animT: 0, idleT: 0, moving: false };
    if (p.at === "right" && this.spawnRight) { this.h.x = this.spawnRight.x; this.h.y = this.spawnRight.y; }
    if (this.h.face == null) this.h.face = "right";
    if (this.h.idleT == null) this.h.idleT = 0;
    this.h.x = clamp(this.h.x, this.bounds.x0, this.bounds.x1);
    this.h.y = clamp(this.h.y, this.bounds.y0, this.bounds.y1);
    this.camX = this.camTarget();
    this.near = null;
    this.auto = null;
    if (!G.s1e.intro.has(this.place)) {
      G.s1e.intro.add(this.place);
      if (S1E.intro[this.place]) this.show(S1E.intro[this.place]);
    }
  },
  camTarget() { return clamp(this.h.x - W / 2, 0, Math.max(0, this.mapW - W)); },
  show(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone.call(this); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  lookAt(key, onFirst = null) {
    if (this.looked.has(key)) {
      const again = S1E.look[key + ":again"];
      this.show([{ who: "", t: again }]);
      return;
    }
    this.looked.add(key);
    this.show(S1E.look[key], () => { if (onFirst) onFirst.call(this); });
  },
  collectEv(id) {
    G.s1e.ev.add(id);
    Snd.paper();
    Snd.stamp();
    G.toastMsg("证物 " + G.s1e.ev.size + "/" + EV_TOTAL + " · " + evDef(id).short, 2.8);
  },
  evObj(id, o) {
    return Object.assign({
      id,
      label() { return (G.s1e.ev.has(id) ? "再看" : "搜查：") + evDef(id).name; },
      mark() { return !G.s1e.ev.has(id); },
      on() {
        if (G.s1e.ev.has(id)) { this.show([{ who: "", t: S1E.look["ev:" + id + ":again"] }]); return; }
        this.show(S1E.look["ev:" + id], () => this.collectEv(id));
      },
    }, o);
  },
  activeObjs() { return this.objs.filter((o) => !(o.hidden && o.hidden.call(this))); },
  findNear() {
    let best = null, bd = 1e9;
    for (const o of this.activeObjs()) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.15);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    return best;
  },
  findAt(wx, y) {
    let best = null, bd = 18;
    for (const o of this.activeObjs()) {
      const d = Math.hypot(wx - o.mx, y - o.my);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  },
  interact(id) {
    if (this.dlg && this.dlg.open) { this.dlg.advance(); return; }
    if (this.busy) return;
    const n = id ? this.activeObjs().find((o) => o.id === id) : this.findNear();
    if (!n) return;
    Snd.ok();
    if (n.on) n.on.call(this);
  },
  update(dt) {
    this.t += dt;
    const tg = this.camTarget();
    this.camX += (tg - this.camX) * Math.min(1, dt * 6.5);
    if (Math.abs(tg - this.camX) < 0.4) this.camX = tg;
    if (this.dlg && this.dlg.open) { this.dlg.update(dt); this.h.moving = false; return; }
    let dx = 0, dy = 0;
    if (G.held.has("KeyA") || G.held.has("ArrowLeft")) dx -= 1;
    if (G.held.has("KeyD") || G.held.has("ArrowRight")) dx += 1;
    if (G.held.has("KeyW") || G.held.has("ArrowUp")) dy -= 1;
    if (G.held.has("KeyS") || G.held.has("ArrowDown")) dy += 1;

    if (this.auto && !(dx || dy)) {
      const a = this.auto;
      const o = a.id ? this.activeObjs().find((k) => k.id === a.id) : null;
      const tx = o ? o.ax : a.x, ty = o ? o.ay : a.y;
      const ax = tx - this.h.x, ay = ty - this.h.y;
      const d = Math.hypot(ax, ay);
      const reach = o ? Math.min(o.r * 0.55, 22) : 3;
      a.t += dt;
      if (d <= reach) {
        this.auto = null;
        this.h.moving = false;
        this.near = this.findNear();
        if (o) this.interact(o.id);
        return;
      }
      if (a.t > 9) { this.auto = null; return; }
      const step = Math.min(d, 86 * dt);
      this.h.x = clamp(this.h.x + ax / d * step, this.bounds.x0, this.bounds.x1);
      this.h.y = clamp(this.h.y + ay / d * step, this.bounds.y0, this.bounds.y1);
      this.h.moving = true;
      this.h.animT += dt;
      this.h.idleT = 0;
      if (Math.abs(ax) > 0.5) this.h.face = ax > 0 ? "right" : "left";
      this.near = this.findNear();
      return;
    }
    if (dx || dy) { this.auto = null; this.h.idleT = 0; }
    this.h.moving = !!(dx || dy);
    if (this.h.moving) {
      const l = Math.hypot(dx, dy);
      const sp = 66;
      this.h.x = clamp(this.h.x + dx / l * sp * dt, this.bounds.x0, this.bounds.x1);
      this.h.y = clamp(this.h.y + dy / l * sp * dt, this.bounds.y0, this.bounds.y1);
      this.h.animT += dt;
      if (dx) this.h.face = dx > 0 ? "right" : "left";
      if (Math.abs(dx) >= Math.abs(dy)) this.h.dir = dx > 0 ? "right" : "left";
      else this.h.dir = dy > 0 ? "down" : "up";
    } else {
      this.h.idleT += dt;
    }
    this.near = this.findNear();
  },
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (k === "enter" || k === "e") { this.interact(); return; }
    if (k === "tab") { Snd.open(); G.goto("journal", { from: this.place }); }
  },
  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) { if (type === "down") this.dlg.advance(); return; }
    if (type !== "down") return;
    const wx = x + this.camX;
    if (this.near) {
      const o = this.near;
      if (Math.hypot(wx - o.mx, y - o.my) < 22 || y > 166) { this.interact(); return; }
    }
    const hit = this.findAt(wx, y);
    if (hit) { this.auto = { id: hit.id, t: 0 }; Snd.ok(); return; }
    if (y > 112 && y < 166) {
      this.auto = { x: clamp(wx, this.bounds.x0, this.bounds.x1), y: clamp(y, this.bounds.y0, this.bounds.y1), t: 0 };
    }
  },
  drawFx() {},
  drawOverlay() {},
  tagText() { return null; },
  draw(c) {
    const bg = IMG[this.bgKey];
    const cam = Math.round(this.camX);
    c.save();
    c.translate(-cam, 0);
    if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0); }
    this.drawFx(c);
    for (const n of this.npcs) {
      if (n.hidden && n.hidden()) continue;
      const im = IMG[n.img];
      if (im && im.width) {
        const w = n.w || 16, h = n.h || 28;
        c.imageSmoothingEnabled = false;
        c.drawImage(im, 0, 0, w, h, Math.round(n.x - w / 2), Math.round(n.y - h), w, h);
      }
    }
    drawHero(c, this.h);
    for (const o of this.activeObjs()) {
      const mk = typeof o.mark === "function" ? o.mark.call(this) : o.mark;
      if (!mk) continue;
      const bob = Math.sin(this.t * 4 + o.mx) * 1.6;
      glow(c, o.mx, o.my + bob, 9, "#ffd98a", 0.22);
      tri(c, o.mx, o.my + bob, "down", 4.2, "#ffe2a6");
    }
    c.restore();
    this.drawOverlay(c, cam);
    topBar(c, this.place, this.tagText ? this.tagText() : null);
    const n = this.near;
    const lt = n ? (typeof n.label === "function" ? n.label.call(this) : n.label) : "";
    strip(c, lt ? "[ E ] " + lt : null);
    if (n && n.nid) {
      const npc = this.npcs.find((k) => k.id === n.nid);
      if (npc && npc.label) drawLabel(c, npc.x - cam, npc.y - (npc.h || 28) - 3, npc.label);
    }
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 收容所（320）· 整理线索 + 星现身
export const C1Shelter = Object.assign({}, Base1e, {
  place: "c1shelter",
  bgKey: "bgShelter",
  mapW: 320,
  bounds: { x0: 28, x1: 294, y0: 146, y1: 166 },
  spawn: { x: 84, y: 160 },
  enter(p = {}) {
    Base1e.enter.call(this, p);
    Snd.office(true);
    this.dim = 0;
    this.starAlpha = 0;
    this.starT = 0;
    this.starOpened = false;
    this.starPhase = "idle";
    this.starPending = false;
    this.starWait = 0;
  },
  npcs: [
    { id: "freya", img: "npcFreya", x: 214, y: 156, label: "芙蕾雅 · 守灯者" },
  ],
  objs: [
    { id: "brief", ax: 162, ay: 158, r: 32, mx: 162, my: 122,
      label() {
        if (G.s1e.flags.star) return "再看桌上的线索";
        return G.s1e.flags.brief ? "桌上的线索" : "整理桌上的线索";
      },
      mark() { return !G.s1e.flags.brief; },
      on() {
        if (G.s1e.flags.brief) {
          this.show([{ who: "", t: "三张纸已经理清了：树海的年代、学院地下的共鸣、世界之根的预支。红线画到一半，停在纸角。" }]);
          return;
        }
        Snd.paper();
        this.show(S1E.talk["shelter:brief"], () => {
          G.s1e.flags.brief = true;
          Snd.stamp();
          G.toastMsg("线索整理完：树海 · 学院地下 · 世界之根", 3.2);
        });
      } },
    { id: "freya", nid: "freya", ax: 214, ay: 158, r: 24, mx: 214, my: 142, label: "和芙蕾雅说话", mark: false,
      on() {
        const f = G.s1e.flags;
        const pages = f.done ? S1E.talk["shelter:freya_done"]
          : f.star ? S1E.talk["shelter:freya_star"]
          : f.brief ? S1E.talk["shelter:freya_brief"] : S1E.talk["shelter:freya_none"];
        this.show(pages);
      } },
    { id: "window", ax: 256, ay: 154, r: 24, mx: 250, my: 96, label: "看窗外的千塔夜", mark: false,
      on() { this.lookAt("shelter:window"); } },
    { id: "door", ax: 44, ay: 158, r: 26, mx: 42, my: 108,
      label() { return G.s1e.flags.star ? "推门出发 · 去王立魔法学院" : "门口"; },
      mark() { return !!G.s1e.flags.star; },
      on() {
        if (!G.s1e.flags.star) { this.show(S1E.talk["shelter:locked"]); return; }
        Snd.back();
        G.goto("c1wall", {});
      } },
  ],
  tagText() {
    const f = G.s1e.flags;
    if (f.star) return "星已留下一句话";
    if (f.brief) return "灯暗了半截……";
    return "把线索理一理";
  },
  update(dt) {
    this.t += dt;
    if (this.dlg && this.dlg.open) {
      // 星在对话中出场时，背景光效仍保持
      if (this.starPhase === "in") this.starAlpha = Math.min(1, Math.max(0, (this.starT - 0.25) / 0.6));
      this.dlg.update(dt);
      this.h.moving = false;
      return;
    }
    if (this.starPhase === "in") {
      this.starT += dt;
      this.dim = Math.min(1, this.starT / 0.8);
      this.starAlpha = Math.min(1, Math.max(0, (this.starT - 0.25) / 0.6));
      if (this.starT >= 1.15 && !this.starOpened) {
        this.starOpened = true;
        Snd.open();
        this.show(S1E.cut["shelter:star"], () => {
          this.starOpened = false;
          this.starPhase = "out";
          this.starT = 0;
          G.s1e.flags.star = true;
          Snd.star();
          G.toastMsg("星已离去 · 门外的风向变了", 3.0);
        });
      }
      return;
    }
    if (this.starPhase === "out") {
      this.starT += dt;
      const k = Math.min(1, this.starT / 0.7);
      this.dim = 1 - k;
      this.starAlpha = 1 - k;
      if (k >= 1) { this.starPhase = "idle"; this.dim = 0; this.starAlpha = 0; }
      return;
    }
    Base1e.update.call(this, dt);
    if (G.s1e.flags.brief && !G.s1e.flags.star) {
      if (!this.starPending && !(this.dlg && this.dlg.open)) { this.starPending = true; this.starWait = 0.55; }
      if (this.starPending) {
        this.starWait -= dt;
        if (this.starWait <= 0) {
          this.starPending = false;
          this.starPhase = "in";
          this.starT = 0;
          this.starOpened = false;
          Snd.ring();
        }
      }
    }
  },
  drawFx(c) {
    // 桌面灯光的呼吸
    glow(c, 162, 116, 34, "#ffc46a", 0.12 + 0.04 * Math.sin(this.t * 2.1));
    // 细小微尘
    for (let i = 0; i < 8; i++) {
      const x = 96 + ((i * 47 + this.t * (4 + (i % 3) * 2)) % 150);
      const y = 78 + ((i * 29 + this.t * (3 + (i % 2) * 2)) % 56);
      c.fillStyle = i % 2 ? "rgba(255,224,160,0.30)" : "rgba(255,238,200,0.22)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
  drawOverlay(c) {
    if (this.dim > 0.01) {
      c.fillStyle = `rgba(4,6,16,${(0.64 * this.dim).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
    if (this.starAlpha > 0.01) {
      const a = this.starAlpha, x = 250, base = 154;
      c.save();
      c.globalAlpha = a;
      c.fillStyle = "rgba(4,4,12,0.5)";
      c.beginPath(); c.ellipse(x, base, 24, 5, 0, 0, Math.PI * 2); c.fill();
      glow(c, x, base - 42, 56, "#ffd98a", 0.20);
      glow(c, x, base - 48, 26, "#8f7bff", 0.24);
      const im = IMG.npcStar;
      if (im && im.width) {
        c.imageSmoothingEnabled = false;
        c.drawImage(im, 0, 0, 22, 34, Math.round(x - 22), Math.round(base - 68), 44, 68);
      }
      // 环绕的星屑
      for (let i = 0; i < 8; i++) {
        const ang = this.t * 0.9 + i * 0.785;
        const rx = x + Math.cos(ang) * (28 + (i % 3) * 4);
        const ry = base - 44 + Math.sin(ang) * 20;
        const tw = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(this.t * 4 + i));
        c.fillStyle = i % 3 === 0 ? `rgba(255,240,190,${tw.toFixed(3)})` : `rgba(200,180,255,${(tw * 0.8).toFixed(3)})`;
        c.fillRect(Math.round(rx), Math.round(ry), i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }
      c.restore();
    }
    // 星走后留在窗台的八芒星金屑
    if (G.s1e.flags.star && this.starAlpha < 0.5) {
      glow(c, 250, 106, 9, "#ffd98a", 0.34);
      c.fillStyle = "#ffe6a8";
      c.fillRect(250, 102, 1, 9); c.fillRect(246, 106, 9, 1);
      c.fillStyle = "#fff6d8";
      c.fillRect(250, 106, 1, 1);
    }
  },
  draw(c) {
    Base1e.draw.call(this, c);
  },
});

// ------------------------------------------------------------------ 学院后墙 · 潜行长图（960）
const WALL_GUARDS = [
  { id: "w1", x0: 160, x1: 222, y: 152, speed: 26, range: 86, frac: 0.15, dir: 1 },
  { id: "w2", x0: 372, x1: 458, y: 162, speed: 30, range: 92, frac: 0.80, dir: -1 },
  { id: "w3", x0: 596, x1: 694, y: 150, speed: 34, range: 96, frac: 0.35, dir: 1 },
];
const WALL_COVERS = [
  { x0: 238, x1: 276, name: "墙龛暗影" },
  { x0: 470, x1: 516, name: "货箱暗影" },
  { x0: 706, x1: 750, name: "侧门暗影" },
];
const WALL_GATE = 906;

export const C1Wall = {
  place: "c1wall",
  mapW: 960,
  bounds: { x0: 26, x1: 934, y0: 142, y1: 166 },
  spawn: { x: 40, y: 160 },
  camX: 0,
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.phase = "play";       // play / caught / clear
    this.detect = 0;
    this.caughtT = 0;
    this.caughtFlash = 0;
    this.inCover = false;
    this.seenNow = false;
    this.auto = null;
    G.s1e.place = "c1wall";
    this.h = p.keep && this.h ? this.h : { ...this.spawn, dir: "right", face: "right", animT: 0, idleT: 0, moving: false };
    this.h.x = clamp(this.h.x, this.bounds.x0, this.bounds.x1);
    this.h.y = clamp(this.h.y, this.bounds.y0, this.bounds.y1);
    this.resetGuards();
    this.camX = this.camTarget();
    Snd.vault(true);
    if (!G.s1e.intro.has("c1wall")) {
      G.s1e.intro.add("c1wall");
      this.say(S1E.intro.c1wall);
    }
  },
  resetGuards() {
    this.guards = WALL_GUARDS.map((g) => ({
      ...g, x: g.x0 + (g.x1 - g.x0) * g.frac, dir: g.dir, seen: false,
    }));
  },
  resetStealth() {
    this.h = { ...this.spawn, dir: "right", face: "right", animT: 0, idleT: 0, moving: false };
    this.detect = 0;
    this.phase = "play";
    this.caughtT = 0;
    this.auto = null;
    this.resetGuards();
    this.camX = this.camTarget();
    Snd.back();
  },
  camTarget() { return clamp(this.h.x - W / 2, 0, Math.max(0, this.mapW - W)); },
  say(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone.call(this); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  gateNear() { return Math.abs(this.h.x - WALL_GATE) < 30; },
  enterGate() {
    if (this.phase !== "play" || this.dlg) return;
    this.phase = "clear";
    this.h.moving = false;
    G.s1e.flags.stealth = true;
    Snd.open();
    this.say(S1E.cut["wall:gate"], () => G.goto("battle", { id: "g1" }));
  },
  triggerCaught() {
    if (this.phase !== "play") return;
    this.phase = "caught";
    this.caughtT = 0;
    this.caughtFlash = 0.35;
    G.s1e.caught = (G.s1e.caught || 0) + 1;
    this.auto = null;
    this.h.moving = false;
    Snd.fail();
    Snd.ring();
  },
  update(dt) {
    this.t += dt;
    if (this.caughtFlash > 0) this.caughtFlash = Math.max(0, this.caughtFlash - dt);
    const tg = this.camTarget();
    this.camX += (tg - this.camX) * Math.min(1, dt * 6.5);
    if (Math.abs(tg - this.camX) < 0.4) this.camX = tg;
    if (this.dlg && this.dlg.open) { this.dlg.update(dt); this.h.moving = false; return; }
    if (this.phase === "caught") {
      this.caughtT += dt;
      if (this.caughtT >= 1.25) this.resetStealth();
      return;
    }
    if (this.phase !== "play") return;

    // 巡逻卫兵往返
    for (const g of this.guards) {
      g.x += g.dir * g.speed * dt;
      if (g.x >= g.x1) { g.x = g.x1; g.dir = -1; }
      else if (g.x <= g.x0) { g.x = g.x0; g.dir = 1; }
    }
    // 移动
    let dx = 0, dy = 0;
    if (G.held.has("KeyA") || G.held.has("ArrowLeft")) dx -= 1;
    if (G.held.has("KeyD") || G.held.has("ArrowRight")) dx += 1;
    if (G.held.has("KeyW") || G.held.has("ArrowUp")) dy -= 1;
    if (G.held.has("KeyS") || G.held.has("ArrowDown")) dy += 1;
    const sneak = G.held.has("ShiftLeft") || G.held.has("ShiftRight");
    if (this.auto && !(dx || dy)) {
      const a = this.auto;
      const ax = a.x - this.h.x, ay = a.y - this.h.y;
      const d = Math.hypot(ax, ay);
      a.t += dt;
      if (d <= 3 || a.t > 6) { this.auto = null; }
      else {
        const step = Math.min(d, 42 * dt);
        this.h.x = clamp(this.h.x + ax / d * step, this.bounds.x0, this.bounds.x1);
        this.h.y = clamp(this.h.y + ay / d * step, this.bounds.y0, this.bounds.y1);
        this.h.moving = true; this.h.animT += dt; this.h.idleT = 0;
        if (Math.abs(ax) > 0.5) this.h.face = ax > 0 ? "right" : "left";
      }
    } else if (dx || dy) {
      this.auto = null; this.h.idleT = 0;
      this.h.moving = true;
      const l = Math.hypot(dx, dy);
      const sp = sneak ? 38 : 60;
      this.h.x = clamp(this.h.x + dx / l * sp * dt, this.bounds.x0, this.bounds.x1);
      this.h.y = clamp(this.h.y + dy / l * sp * dt, this.bounds.y0, this.bounds.y1);
      this.h.animT += dt;
      if (dx) this.h.face = dx > 0 ? "right" : "left";
      if (Math.abs(dx) >= Math.abs(dy)) this.h.dir = dx > 0 ? "right" : "left";
      else this.h.dir = dy > 0 ? "down" : "up";
    } else {
      this.h.moving = false;
      this.h.idleT += dt;
    }

    // 暗影与灯光
    this.inCover = WALL_COVERS.some((r) => this.h.x >= r.x0 && this.h.x <= r.x1);
    let seen = false, nearest = 1e9;
    for (const g of this.guards) {
      const dxg = this.h.x - g.x;
      const dist = Math.abs(dxg);
      const sameLane = Math.abs(this.h.y - g.y) < 24;
      const range = g.range * (sneak ? 0.72 : 1);
      const inBeam = sameLane && ((g.dir > 0 && dxg > 0) || (g.dir < 0 && dxg < 0)) && dist < range;
      const bump = sameLane && dist < 13;
      g.seen = !this.inCover && (inBeam || bump) && this.h.x < WALL_GATE - 18;
      if (g.seen) { seen = true; nearest = Math.min(nearest, dist); }
      // 被照到时给卫兵一点红晕
      g.lit = g.seen ? 1 : 0;
    }
    this.seenNow = seen;
    if (seen) {
      this.detect += dt * (sneak ? 0.95 : 1.75) * (0.85 + 0.35 * (1 - Math.min(1, nearest / 90)));
      if (this.detect >= 1) { this.detect = 1; this.triggerCaught(); return; }
    } else {
      this.detect = Math.max(0, this.detect - dt * 1.55);
    }
  },
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.phase !== "play") return;
    if (k === "enter" || k === "e") {
      if (this.gateNear()) this.enterGate();
      else G.toastMsg("栅口还在前面。贴着暗影，别让灯扫到。", 2.0);
      return;
    }
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "c1wall" }); }
  },
  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) { if (type === "down") this.dlg.advance(); return; }
    if (type !== "down" || this.phase !== "play") return;
    const wx = x + this.camX;
    if (this.gateNear() && Math.abs(wx - WALL_GATE) < 34) { this.enterGate(); return; }
    if (y > 100 && y < 166) {
      this.auto = { x: clamp(wx, this.bounds.x0, this.bounds.x1), y: clamp(y, this.bounds.y0, this.bounds.y1), t: 0 };
    }
  },
  draw(c) {
    const bg = IMG.bgAcadWall;
    const cam = Math.round(this.camX);
    c.save();
    c.translate(-cam, 0);
    if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0); }

    // 暗影掩体（墙根阴影带）
    for (const r of WALL_COVERS) {
      const g = c.createLinearGradient(0, 124, 0, 172);
      g.addColorStop(0, "rgba(4,6,18,0)");
      g.addColorStop(0.35, "rgba(4,6,18,0.42)");
      g.addColorStop(1, "rgba(4,6,18,0.66)");
      c.fillStyle = g;
      c.fillRect(r.x0, 124, r.x1 - r.x0, 48);
      c.fillStyle = "rgba(150,180,230,0.14)";
      c.fillRect(r.x0, 124, 1, 40); c.fillRect(r.x1 - 1, 124, 1, 40);
      txt(c, "暗影", Math.round((r.x0 + r.x1) / 2) - 12, 132, "rgba(190,206,240,0.55)");
    }

    // 巡卫的灯光（扇形）
    for (const g of this.guards) {
      const oy = g.y - 13;
      const len = g.range * ((G.held.has("ShiftLeft") || G.held.has("ShiftRight")) ? 0.72 : 1);
      const ex = g.x + g.dir * len;
      const half0 = 4, half1 = 22;
      c.beginPath();
      c.moveTo(g.x + g.dir * 4, oy - half0);
      c.lineTo(ex, oy - half1);
      c.lineTo(ex, oy + half1);
      c.lineTo(g.x + g.dir * 4, oy + half0);
      c.closePath();
      if (g.seen) c.fillStyle = "rgba(255,110,86,0.28)";
      else c.fillStyle = "rgba(255,214,120,0.13)";
      c.fill();
      c.strokeStyle = g.seen ? "rgba(255,140,110,0.40)" : "rgba(255,224,150,0.18)";
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(g.x + g.dir * 4, oy - half0); c.lineTo(ex, oy - half1); c.stroke();
      c.beginPath(); c.moveTo(g.x + g.dir * 4, oy + half0); c.lineTo(ex, oy + half1); c.stroke();
      // 灯
      glow(c, g.x + g.dir * 7, oy, 16, g.seen ? "#ff9a7a" : "#ffcf80", g.seen ? 0.34 : 0.24 + 0.05 * Math.sin(this.t * 5 + g.x));
      c.fillStyle = "#ffd98a"; c.fillRect(Math.round(g.x + g.dir * 7) - 1, Math.round(oy) - 2, 3, 4);
      c.fillStyle = "#fff6d8"; c.fillRect(Math.round(g.x + g.dir * 7), Math.round(oy) - 1, 1, 2);
    }
    // 卫兵本人
    for (const g of this.guards) {
      const im = IMG.npcWarden;
      const bob = Math.floor(this.t * 4 + g.x) % 2;
      c.fillStyle = "rgba(4,3,12,0.5)";
      c.beginPath(); c.ellipse(g.x, g.y + 1, 9, 3, 0, 0, Math.PI * 2); c.fill();
      if (im && im.width) {
        c.imageSmoothingEnabled = false;
        c.save();
        if (g.dir < 0) { c.translate(Math.round(g.x), 0); c.scale(-1, 1); c.drawImage(im, 0, 0, 16, 28, -8, Math.round(g.y - 27 - bob), 16, 28); }
        else c.drawImage(im, 0, 0, 16, 28, Math.round(g.x - 8), Math.round(g.y - 27 - bob), 16, 28);
        c.restore();
      }
    }

    // 主角（暗影里半隐）
    const sneaking = G.held.has("ShiftLeft") || G.held.has("ShiftRight");
    c.save();
    c.globalAlpha = this.inCover ? 0.58 : 1;
    drawHero(c, this.h);
    c.restore();

    // 栅口标记
    const bob = Math.sin(this.t * 4) * 1.6;
    glow(c, WALL_GATE, 124 + bob, 12, "#9fe8ff", 0.28);
    tri(c, WALL_GATE, 124 + bob, "down", 4.4, "#bff2ff");
    if (this.seenNow && this.phase === "play") {
      const bx = Math.round(this.h.x), by = Math.round(this.h.y - 38);
      c.fillStyle = "#ffe2a6"; c.fillRect(bx - 1, by, 3, 8); c.fillRect(bx - 1, by + 9, 3, 2);
    }
    c.restore();

    // 顶栏（第三行右侧写「潜行规则」状态）
    const tag = this.phase === "clear" ? "栅口已开"
      : this.inCover ? "暗影里 · 灯光照不进来"
      : sneaking ? "潜行中 · 脚步压轻" : "巡逻线 · 别让灯光扫到";
    topBar(c, "c1wall", tag);

    // 察觉条
    if (this.detect > 0.015 && this.phase === "play") {
      const p = clamp(this.detect, 0, 1);
      txt(c, "察觉", 228, 34, p > 0.7 ? "#ff9a86" : "#ffe2a6");
      c.fillStyle = "rgba(8,6,18,0.78)"; c.fillRect(258, 35, 54, 7);
      c.fillStyle = p > 0.7 ? "#ff6a56" : p > 0.4 ? "#ffb066" : "#ffe39a";
      c.fillRect(259, 36, Math.max(1, Math.round(52 * p)), 5);
      c.strokeStyle = "rgba(255,217,138,0.5)"; c.lineWidth = 1; c.strokeRect(257.5, 34.5, 55, 8);
    }

    // 底栏
    let tip = "Shift 潜行 · 贴暗影避灯 · E 进栅口";
    if (this.inCover) tip = "暗影中 · 灯光照不进 · 等巡卫转身再走";
    else if (sneaking) tip = "潜行中 · 灯光范围缩了 · 继续贴边";
    if (this.gateNear()) tip = "到了栅口 · [ E ] 进去";
    strip(c, tip, "Tab 手记");
    if (this.gateNear() && this.phase === "play") drawLabel(c, WALL_GATE - cam, 110, "排水栅口 · 通往地下");

    // 被发现遮罩
    if (this.phase === "caught") {
      const k = clamp(this.caughtT / 0.25, 0, 1);
      c.fillStyle = `rgba(22,4,8,${(0.58 * k).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
      const sh = Math.round(Math.sin(this.t * 46) * 2 * (1 - clamp(this.caughtT / 0.8, 0, 1)));
      bigTxt(c, "被发现了！", 160 + sh, 58, "#ffd9c8", 2);
      txt(c, "巡逻卫兵的灯光扫满了你的影子。", 160, 92, "#ffd9c8", "center");
      txt(c, "退回墙根，重新潜入……", 160, 108, "#f2b9ac", "center");
      txt(c, "已被发现 " + G.s1e.caught + " 次", 160, 128, "#c98e86", "center");
    }
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 地下封印区（520）· 6 证物 / 4 推证 → 低语 → 封印体
export const C1Vault = Object.assign({}, Base1e, {
  place: "c1vault",
  bgKey: "bgAcadVault",
  mapW: 520,
  bounds: { x0: 26, x1: 498, y0: 146, y1: 166 },
  spawn: { x: 44, y: 160 },
  enter(p = {}) {
    Base1e.enter.call(this, p);
    Snd.vault(true);
  },
  tagText() {
    const s = G.s1e;
    if (s.flags.sealWin) return "封印罐已空";
    if (s.flags.whisper) return "封印罐在震 · 去罐前";
    if (allDerived()) return "四条推证齐了 · 去封印罐前";
    return "证物 " + s.ev.size + "/" + EV_TOTAL + " · 推证 " + s.derived.size + "/" + DER_TOTAL;
  },
  objs: [
    // 六件证物
    { id: "meter", ax: 64, ay: 156, r: 24, mx: 64, my: 114,
      label() { return (G.s1e.ev.has("meter") ? "再看" : "搜查：") + evDef("meter").name; },
      mark() { return !G.s1e.ev.has("meter"); },
      on() {
        if (G.s1e.ev.has("meter")) { this.show([{ who: "", t: S1E.look["ev:meter:again"] }]); return; }
        this.show(S1E.look["ev:meter"], () => this.collectEv("meter"));
      } },
    { id: "log", ax: 112, ay: 158, r: 24, mx: 112, my: 126,
      label() { return (G.s1e.ev.has("log") ? "再看" : "搜查：") + evDef("log").name; },
      mark() { return !G.s1e.ev.has("log"); },
      on() {
        if (G.s1e.ev.has("log")) { this.show([{ who: "", t: S1E.look["ev:log:again"] }]); return; }
        this.show(S1E.look["ev:log"], () => this.collectEv("log"));
      } },
    { id: "bill", ax: 182, ay: 158, r: 24, mx: 182, my: 130,
      label() { return (G.s1e.ev.has("bill") ? "再看" : "搜查：") + evDef("bill").name; },
      mark() { return !G.s1e.ev.has("bill"); },
      on() {
        if (G.s1e.ev.has("bill")) { this.show([{ who: "", t: S1E.look["ev:bill:again"] }]); return; }
        this.show(S1E.look["ev:bill"], () => this.collectEv("bill"));
      } },
    // 可选看处：导管编号
    { id: "pipes", ax: 372, ay: 154, r: 18, mx: 366, my: 144, label: "看导管上的编号", mark: false,
      on() { this.lookAt("vault:pipes"); } },
    { id: "residue", ax: 330, ay: 156, r: 24, mx: 330, my: 110,
      label() { return (G.s1e.ev.has("residue") ? "再看" : "搜查：") + evDef("residue").name; },
      mark() { return !G.s1e.ev.has("residue"); },
      on() {
        if (G.s1e.ev.has("residue")) { this.show([{ who: "", t: S1E.look["ev:residue:again"] }]); return; }
        this.show(S1E.look["ev:residue"], () => this.collectEv("residue"));
      } },
    { id: "drain", ax: 408, ay: 158, r: 28, mx: 406, my: 124,
      label() { return (G.s1e.ev.has("drain") ? "再看" : "搜查：") + evDef("drain").name; },
      mark() { return !G.s1e.ev.has("drain"); },
      on() {
        if (G.s1e.ev.has("drain")) { this.show([{ who: "", t: S1E.look["ev:drain:again"] }]); return; }
        this.show(S1E.look["ev:drain"], () => this.collectEv("drain"));
      } },
    { id: "sap", ax: 478, ay: 156, r: 24, mx: 476, my: 104,
      label() { return (G.s1e.ev.has("sap") ? "再看" : "搜查：") + evDef("sap").name; },
      mark() { return !G.s1e.ev.has("sap"); },
      on() {
        if (G.s1e.ev.has("sap")) { this.show([{ who: "", t: S1E.look["ev:sap:again"] }]); return; }
        this.show(S1E.look["ev:sap"], () => this.collectEv("sap"));
      } },
    // 封印罐
    { id: "core", ax: 258, ay: 158, r: 34, mx: 258, my: 76,
      label() {
        const s = G.s1e;
        if (s.flags.sealWin) return "看空了的封印罐";
        if (allDerived()) return s.flags.whisper ? "去封印罐前" : "走到封印罐前";
        return "看封印罐";
      },
      mark() { return allDerived() && !G.s1e.flags.whisper && !G.s1e.flags.sealWin; },
      on() {
        if (G.s1e.flags.sealWin) { this.show(S1E.hints.coreOpen); return; }
        if (!allDerived()) { this.show(S1E.hints.coreLocked); return; }
        if (G.s1e.flags.whisper) { this.startBoss(); return; }
        this.show(S1E.cut["vault:whisper"], () => {
          G.s1e.flags.whisper = true;
          Snd.paper();
          G.toastMsg("已拒绝低语 · 带走了证据", 2.8);
          this.startBoss();
        });
      } },
  ],
  startBoss() {
    this.show(S1E.cut["vault:boss"], () => G.goto("battle", { id: "seal" }));
  },
  drawFx(c) {
    // 罐体冷光呼吸
    const p = 0.5 + 0.5 * Math.sin(this.t * 1.7);
    glow(c, 258, 88, 64 + p * 8, "#7fd8ff", 0.13 + 0.05 * p);
    glow(c, 258, 116, 26, "#c8f6ff", 0.10 + 0.05 * p);
    if (!allDerived()) {
      // 六件证物附近各自一点微光
      for (const [x, y] of [[64, 112], [112, 124], [182, 128], [330, 108], [406, 122], [476, 102]]) {
        glow(c, x, y, 10, "#9fe8ff", 0.08 + 0.04 * Math.sin(this.t * 2.2 + x));
      }
    } else {
      // 四证齐全：罐顶红灯轻闪
      glow(c, 258, 52, 16, "#ff9a7a", 0.14 + 0.10 * Math.sin(this.t * 4));
    }
    // 上浮的冷尘
    for (let i = 0; i < 18; i++) {
      const x = (i * 61 + Math.sin(this.t * 0.6 + i) * 18 + 260) % 520;
      const y = 150 - ((i * 17 + this.t * (4 + (i % 4) * 2)) % 120);
      c.fillStyle = i % 3 ? "rgba(160,232,255,0.26)" : "rgba(210,250,255,0.34)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 处决余波：星利诱（拒）→ 墙外芙蕾雅
export const C1Exit = {
  enter() {
    this.t = 0;
    this.dlg = null;
    this.phase = "star";
    G.s1e.place = "c1exit";
    Snd.vault(true);
    this.say(S1E.cut["exit:star"], () => {
      G.s1e.flags.tempted = true;
      G.s1e.flags.refused = true;
      this.phase = "wall";
      this.t = 0;
      Snd.office(true);
      this.say(S1E.cut["exit:wall"], () => {
        G.s1e.flags.freyaHurt = true;
        G.s1e.flags.done = true;
        G.goto("c1end5", {});
      });
    });
  },
  say(pages, onDone) {
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  update(dt) {
    this.t += dt;
    if (this.dlg && this.dlg.open) this.dlg.update(dt);
  },
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
    }
  },
  pointer(type) {
    if (this.dlg && this.dlg.open && type === "down") this.dlg.advance();
  },
  draw(c) {
    const star = this.phase === "star";
    const fi = Math.floor(this.t / 0.62) % 2;
    const heroImg = IMG.heroBattle;
    if (star) {
      // 地下封印区：尘埃落定，星没有走（两人 2 倍立绘，头肩露在对话框之上）
      const bg = IMG.bgAcadVault;
      if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0, 320, 180, 0, 0, 320, 180); }
      c.fillStyle = "rgba(4,6,16,0.34)";
      c.fillRect(0, 0, W, H);
      // 罐影冷却后的暗
      glow(c, 160, 92, 96, "#2a4a6e", 0.18);
      // 乌然（左）
      c.fillStyle = "rgba(4,3,12,0.42)";
      c.beginPath(); c.ellipse(84, 147, 22, 5, 0, 0, Math.PI * 2); c.fill();
      c.imageSmoothingEnabled = false;
      if (heroImg && heroImg.width) c.drawImage(heroImg, fi * 32, 0, 32, 32, 84 - 32, 80, 64, 64);
      // 星（右）
      glow(c, 248, 106, 48, "#ffd98a", 0.16 + 0.04 * Math.sin(this.t * 2.4));
      glow(c, 248, 112, 26, "#8f7bff", 0.18);
      c.fillStyle = "rgba(4,3,12,0.42)";
      c.beginPath(); c.ellipse(248, 147, 24, 5, 0, 0, Math.PI * 2); c.fill();
      const im = IMG.npcStar;
      if (im && im.width) {
        c.imageSmoothingEnabled = false;
        c.drawImage(im, 0, 0, 22, 34, 248 - 22, 78, 44, 68);
      }
      for (let i = 0; i < 7; i++) {
        const ang = this.t * 0.8 + i * 0.9;
        const rx = 248 + Math.cos(ang) * 28, ry = 106 + Math.sin(ang) * 16;
        c.fillStyle = i % 2 ? "rgba(255,230,170,0.55)" : "rgba(190,170,255,0.5)";
        c.fillRect(Math.round(rx), Math.round(ry), 1 + (i % 3 === 0 ? 1 : 0), 1);
      }
      topBar(c, "c1vault", "地字库 · 尘埃落定");
    } else {
      // 墙外：切 bg_acad_wall 的一段（从 x=600 起，含砖墙与侧门）；天将未明的冷蓝天光
      const bg = IMG.bgAcadWall;
      if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 600, 0, 320, 180, 0, 0, 320, 180); }
      const g = c.createLinearGradient(0, 0, 0, 140);
      g.addColorStop(0, "rgba(78,104,160,0.28)");
      g.addColorStop(0.5, "rgba(40,62,110,0.10)");
      g.addColorStop(1, "rgba(8,10,24,0)");
      c.fillStyle = g; c.fillRect(0, 0, W, 150);
      // 芙蕾雅：靠墙坐着（2 倍立绘，头肩露在对话框之上）
      const FX = 94, FY = 80;
      c.fillStyle = "rgba(4,3,12,0.45)";
      c.beginPath(); c.ellipse(FX, 130, 20, 4, 0, 0, Math.PI * 2); c.fill();
      const fr = IMG.npcFreya;
      if (fr && fr.width) {
        c.imageSmoothingEnabled = false;
        c.drawImage(fr, 0, 0, 16, 26, FX - 16, FY, 32, 52);
      }
      // 应急绷带（额角、左肩）与洇开的血色（领口、肩头）
      c.fillStyle = "#ece2cc"; c.fillRect(FX - 10, FY + 8, 6, 2); c.fillRect(FX - 6, FY + 10, 2, 1);
      c.fillRect(FX + 2, FY + 22, 7, 3); c.fillRect(FX + 4, FY + 25, 4, 1);
      c.fillStyle = "#9a2a2a"; c.fillRect(FX - 8, FY + 9, 2, 1); c.fillRect(FX + 8, FY + 22, 3, 2); c.fillRect(FX + 6, FY + 24, 2, 2);
      c.fillStyle = "#6e1c1e"; c.fillRect(FX + 9, FY + 24, 3, 1); c.fillRect(FX + 1, FY + 24, 2, 1);
      // 掉在手边的铜灯（悬在对话框上沿附近，暖光一跳一跳）
      const lx = FX + 36, ly = 103;
      const flick = 0.20 + 0.06 * Math.sin(this.t * 6.5) + 0.03 * Math.sin(this.t * 13.1);
      glow(c, lx, ly, 28, "#ffc46a", flick);
      c.fillStyle = "#8a6a3a"; c.fillRect(lx - 3, ly - 4, 7, 8);
      c.fillStyle = "#ffd98a"; c.fillRect(lx - 1, ly - 2, 3, 4);
      c.fillStyle = "#fff6d8"; c.fillRect(lx, ly - 1, 1, 2);
      c.fillStyle = "#5a4024"; c.fillRect(lx - 1, ly - 6, 3, 2); c.fillRect(lx - 2, ly - 5, 1, 1); c.fillRect(lx + 2, ly - 5, 1, 1);
      // 乌然（右，面向她）
      c.fillStyle = "rgba(4,3,12,0.42)";
      c.beginPath(); c.ellipse(214, 147, 22, 5, 0, 0, Math.PI * 2); c.fill();
      if (heroImg && heroImg.width) {
        c.imageSmoothingEnabled = false;
        c.save();
        c.translate(214 + 32, 0); c.scale(-1, 1);
        c.drawImage(heroImg, fi * 32, 0, 32, 32, 0, 80, 64, 64);
        c.restore();
      }
      // 她说「东西拿到了吗？」时呼出的白气（无声口型的提示）
      const br = (this.t * 0.55) % 1;
      for (let i = 0; i < 3; i++) {
        const k = (br + i * 0.33) % 1;
        c.fillStyle = `rgba(236,240,255,${(0.5 * (1 - k)).toFixed(3)})`;
        c.fillRect(Math.round(FX - 2 + k * 9), Math.round(FY + 17 - k * 6) + (i % 2), 2, 1);
      }
      topBar(c, "c1exit", "墙根 · 她还在等");
    }
    strip(c, "Enter / E / 点击 继续", "");
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 终幕章末卡（第一章 · 完）
function rule(c, y) {
  c.fillStyle = "rgba(42,36,48,0.42)"; c.fillRect(36, y, 248, 1);
  c.fillStyle = "rgba(42,36,48,0.15)"; c.fillRect(36, y + 2, 248, 1);
}

const endNav = new CardNav([
  { id: "cover", label: "回封面", kind: "primary", run: () => {
    G.reset();
    Snd.ambient(false);
    G.goto("cover", {});
  } },
  { id: "replay", label: "重走本节", kind: "ghost", run: () => {
    G.goto("c1shelter", { keep: true });
  } },
], { focus: 0, x: 14 });

export const Ending1e = {
  enter() {
    Snd.stopBgm();
    Snd.ambient(false);
    Snd.star();
    endNav.reset();
  },
  key(k) {
    endNav.key(k);
  },
  pointer(type, x, y) {
    endNav.pointer(type, x, y);
  },
  draw(c) {
    c.drawImage(IMG.paper, 0, 0);
    bigTxt(c, ENDING1E.big, 160, 0, INK, 2);
    rule(c, 26);
    const LX = 14, VX = 62;
    const RY = [29, 41, 53, 65, 77, 89];
    const s = G.s1e;

    const rows = [
      ["潜入", "学院后墙潜行 · 被发现重来 " + (s.caught || 0) + " 次", INK],
      ["三战", "卫兵三场：2小 · 2小1大 · 2大1特大", INK],
      ["调查", "证物 " + s.ev.size + "/" + EV_TOTAL + " · 推证 " + s.derived.size + "/" + DER_TOTAL + " → 指向浮空都市", INK],
      ["交手", "封印实验体 · 星加入战斗 · 利诱被拒", INK],
      ["墙外", "芙蕾雅以灯作饵受伤 ·「东西拿到了吗？」", INK2],
      ["带出", "树枯非自然 · 是从地下被抽走 · 证据带出", INK2],
    ];
    for (let i = 0; i < rows.length; i++) {
      txt(c, rows[i][0], LX, RY[i], INK3);
      txt(c, rows[i][1], VX, RY[i], rows[i][2]);
    }

    rule(c, 102);
    for (let i = 0; i < ENDING1E.hooks.length; i++) {
      txt(c, ENDING1E.hooks[i], 18, 104 + i * 12, i === 0 ? INK : INK2);
    }
    txt(c, ENDING1E.next, 310, 163, INK3, "right");
    endNav.draw(c);
  },
};
