// 第一章第四节「树海之缚」场景运行器
// 长地图滚动探索：验誓庭（根庭 840px）→ 根桥驿道（900px）→ 枯林 · 记岁丘（900px）
// → 验誓台 · 树心镜（特写：芙蕾雅以血验誓）→ 归途马车（芙蕾雅讲世界形势 · 两人猜世界之根）→ 第四节章末卡
import { CASE4, ENDING1D } from "./story1d.js?v=150";
import { G, FRESH_S1E } from "./state.js?v=150";
import { Snd } from "./audio.js?v=150";
import { IMG, drawNpc } from "./assets.js?v=150";
import { W, H, INK, INK2, INK3, RED, txt, wrap, box, bigTxt, glow, tri, Dialog, rgba } from "./ui.js?v=150";
import { drawHero } from "./ch0.js?v=150";
import { CardNav } from "./endnav.js?v=150";

const BUBBLE = "rgba(10,8,20,0.72)";
const EV_TOTAL = 9, DER_TOTAL = 6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOOKED = new Set();
const allDerived = () => CASE4.deductions.every((d) => G.s1d.derived.has(d.key));
const evDef = (id) => CASE4.evidence.find((e) => e.id === id);

function topBar(c, place, tagText) {
  const p = CASE4.places[place];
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
    txt(c, "[ E ] " + text, 8, 168, "#ffe2a6");
    txt(c, right, 312, 168, "#9c8dbb", "right");
  } else {
    txt(c, "WASD 行走 · E 交互 · Tab 手记 · P 帮助", 8, 168, "#9c8dbb");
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
const Base1d = {
  place: "c1court",
  bgKey: "bgElfCourt",
  mapW: 320,
  bounds: { x0: 30, x1: 808, y0: 142, y1: 166 },
  spawn: { x: 72, y: 158 },
  spawnRight: null,
  camX: 0,
  objs: [],
  npcs: [],
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.busy = false;
    G.s1d.place = this.place;
    this.h = p.keep && this.h ? this.h : { ...this.spawn, dir: "down", face: "right", animT: 0, idleT: 0, moving: false };
    if (p.at === "right" && this.spawnRight) { this.h.x = this.spawnRight.x; this.h.y = this.spawnRight.y; }
    if (this.h.face == null) this.h.face = "right";
    if (this.h.idleT == null) this.h.idleT = 0;
    this.h.x = clamp(this.h.x, this.bounds.x0, this.bounds.x1);
    this.h.y = clamp(this.h.y, this.bounds.y0, this.bounds.y1);
    this.camX = this.camTarget();
    this.near = null;
    this.auto = null;
    if (!G.s1d.intro.has(this.place)) {
      G.s1d.intro.add(this.place);
      if (CASE4.intro[this.place]) this.show(CASE4.intro[this.place]);
    }
  },
  camTarget() {
    return clamp(this.h.x - W / 2, 0, Math.max(0, this.mapW - W));
  },
  show(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone.call(this); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  cut(key, onDone = null) {
    if (!CASE4.cut[key]) { if (onDone) onDone.call(this); return; }
    this.show(CASE4.cut[key], onDone);
  },
  lookAt(key, onFirst = null) {
    if (LOOKED.has(key)) {
      const again = CASE4.look[key + ":again"];
      this.show([{ who: "", t: again }]);
      return;
    }
    LOOKED.add(key);
    this.show(CASE4.look[key], () => { if (onFirst) onFirst.call(this); });
  },
  // 搜到证物：记入 G.s1d.ev + 翻纸声 + toast
  collectEv(id) {
    G.s1d.ev.add(id);
    Snd.paper();
    Snd.stamp();
    G.toastMsg("证物 " + G.s1d.ev.size + "/" + EV_TOTAL + " · " + evDef(id).short, 2.8);
  },
  // 可搜证物对象（九件里的六件实证 / 三件旁证证言里，证言走 NPC）
  evObj(id, o) {
    return Object.assign({
      id,
      label() { return (G.s1d.ev.has(id) ? "再看" : "搜查：") + evDef(id).name; },
      mark() { return !G.s1d.ev.has(id); },
      on() {
        if (G.s1d.ev.has(id)) { this.show([{ who: "", t: CASE4.look["ev:" + id + ":again"] }]); return; }
        this.show(CASE4.look["ev:" + id], () => this.collectEv(id));
      },
    }, o);
  },
  // 旁证：听 NPC 说
  talkEv(id, o) {
    return Object.assign({
      id,
      label() { return (G.s1d.ev.has(id) ? "和" : "听") + evDef(id).short.replace(/证言$/, "") + (G.s1d.ev.has(id) ? "说话" : "说那一夜"); },
      mark() { return !G.s1d.ev.has(id); },
      on() {
        const who = id;
        if (G.s1d.ev.has(id)) { this.show(CASE4.talk[who + "_done"] || [{ who: "", t: "该问的都问过了。" }]); return; }
        this.show(evDef(id).look, () => this.collectEv(id));
      },
    }, o);
  },
  activeObjs() {
    return this.objs.filter((o) => !(o.hidden && o.hidden.call(this)));
  },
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
      this.auto = {
        x: clamp(wx, this.bounds.x0, this.bounds.x1),
        y: clamp(y, this.bounds.y0, this.bounds.y1), t: 0,
      };
    }
  },
  drawFx() {},
  draw(c) {
    const bg = IMG[this.bgKey];
    const cam = Math.round(this.camX);
    c.save();
    c.translate(-cam, 0);
    if (bg && bg.width) {
      c.imageSmoothingEnabled = false;
      c.drawImage(bg, 0, 0);
    }
    this.drawFx(c);
    for (const n of this.npcs) {
      if (n.hidden && n.hidden()) continue;
      if (n.img) {
        const im = IMG[n.img];
        if (im && im.width) {
          c.imageSmoothingEnabled = false;
          c.drawImage(im, 0, 0, 16, 28, Math.round(n.x - 8), Math.round(n.y - 27), 16, 28);
        }
      } else drawNpc(c, n.idx, n.x, n.y);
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
    topBar(c, this.place, this.tagText ? this.tagText() : null);
    const n = this.near;
    const lt = n ? (typeof n.label === "function" ? n.label.call(this) : n.label) : "";
    strip(c, lt);
    // 靠近的 NPC 名牌（屏幕坐标画在相机之外）
    if (n && n.nid) {
      const npc = this.npcs.find((k) => k.id === n.nid);
      if (npc && npc.label) drawLabel(c, npc.x - cam, npc.y - 31, npc.label);
    }
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 验誓庭 · 根庭（长地图 840）
export const C1Court = Object.assign({}, Base1d, {
  place: "c1court",
  bgKey: "bgElfCourt",
  mapW: 840,
  bounds: { x0: 34, x1: 806, y0: 142, y1: 166 },
  spawn: { x: 78, y: 158 },
  spawnRight: { x: 786, y: 158 },
  enter(p = {}) {
    Base1d.enter.call(this, p);
    Snd.tower(true);
  },
  tagText() {
    const f = G.s1d.flags;
    if (f.rebut) return "伊瑟恩已认罪 · 验誓台在等";
    if (allDerived()) return "六条推证齐了 · 去找伊瑟恩";
    return null;
  },
  npcs: [
    { id: "freya", img: "npcFreya", x: 150, y: 158, label: "芙蕾雅 · 守灯者" },
    { id: "isen", img: "npcIsen", x: 468, y: 158, label: "执枝者 · 伊瑟恩" },
    { id: "alfu", img: "npcAlfu", x: 604, y: 158, label: "验誓者 · 阿尔芙" },
    { id: "guard", img: "npcGuard", x: 96, y: 156, label: "九界树卫" },
  ],
  objs: [
    Object.assign({ id: "gate", ax: 44, ay: 150, r: 28, mx: 44, my: 116, label: "出根门 · 去根桥驿道", mark: false,
      on() { Snd.back(); G.goto("c1bridge", {}); } }),
    // 根门叶铃（实证）
    { id: "bell", ax: 62, ay: 148, r: 24, mx: 60, my: 98,
      label() { return G.s1d.ev.has("bell") ? "再看叶铃" : "搜查：根门的叶铃"; },
      mark() { return !G.s1d.ev.has("bell"); },
      on() {
        if (G.s1d.ev.has("bell")) { this.show([{ who: "", t: CASE4.look["ev:bell:again"] }]); return; }
        this.show(CASE4.look["ev:bell"], () => this.collectEv("bell"));
      } },
    { id: "sleep", ax: 156, ay: 152, r: 30, mx: 154, my: 134,
      label() { return LOOKED.has("court:sleep") ? "再看眠龛里的塞拉芬" : "看眠龛里的塞拉芬"; },
      mark: false,
      on() { this.lookAt("court:sleep"); } },
    // 树泪台（实证）
    { id: "tear", ax: 266, ay: 150, r: 24, mx: 265, my: 112,
      label() { return G.s1d.ev.has("tear") ? "再看树泪台" : "搜查：树泪台的银瓶"; },
      mark() { return !G.s1d.ev.has("tear"); },
      on() {
        if (G.s1d.ev.has("tear")) { this.show([{ who: "", t: CASE4.look["ev:tear:again"] }]); return; }
        this.show(CASE4.look["ev:tear"], () => this.collectEv("tear"));
      } },
    // 值夜牌架（实证）
    { id: "rolls", ax: 340, ay: 150, r: 24, mx: 340, my: 114,
      label() { return G.s1d.ev.has("rolls") ? "再看值夜牌架" : "搜查：值夜牌架"; },
      mark() { return !G.s1d.ev.has("rolls"); },
      on() {
        if (G.s1d.ev.has("rolls")) { this.show([{ who: "", t: CASE4.look["ev:rolls:again"] }]); return; }
        this.show(CASE4.look["ev:rolls"], () => this.collectEv("rolls"));
      } },
    // 验证台（可选看处）
    { id: "oathstand", ax: 642, ay: 150, r: 26, mx: 644, my: 122,
      label() { return LOOKED.has("court:oathstand") ? "再看验誓台 · 树心镜" : "看验誓台 · 树心镜"; },
      mark: false,
      on() { this.lookAt("court:oathstand"); } },
    // 枯林小径
    { id: "toDead", ax: 792, ay: 148, r: 26, mx: 796, my: 104, label: "沿枯林小径 · 去记岁丘", mark: false,
      on() { Snd.back(); G.goto("c1dead", {}); } },
    // 芙蕾雅
    { id: "freya", nid: "freya", ax: 150, ay: 154, r: 22, mx: 150, my: 140, label: "和芙蕾雅说话", mark: false,
      on() {
        const t = G.s1d.ev.size < EV_TOTAL ? CASE4.talk.freya_court.none
          : !allDerived() ? CASE4.talk.freya_court.partial : CASE4.talk.freya_court.ready;
        this.show(t);
      } },
    // 树卫
    { id: "guard", nid: "guard", ax: 96, ay: 154, r: 22, mx: 96, my: 140, label: "与树卫说话", mark: false,
      on() { this.show(CASE4.talk.guard_court); } },
    // 阿尔芙（旁证）
    { id: "alfu", nid: "alfu", ax: 604, ay: 154, r: 24, mx: 604, my: 140,
      label() { return G.s1d.ev.has("alfu") ? "和验誓者阿尔芙说话" : "与验誓者阿尔芙交谈"; },
      mark() { return !G.s1d.ev.has("alfu"); },
      on() {
        if (G.s1d.ev.has("alfu")) { this.show(CASE4.talk.alfu_done); return; }
        this.show(evDef("alfu").look, () => this.collectEv("alfu"));
      } },
    // 伊瑟恩（对质）
    { id: "isen", nid: "isen", ax: 468, ay: 154, r: 26, mx: 468, my: 140,
      label() { return allDerived() ? "与执枝者伊瑟恩对质" : "与执枝者伊瑟恩说话"; },
      mark() { return allDerived() && !G.s1d.flags.rebut; },
      on() {
        if (G.s1d.flags.rebut) { this.show([{ who: "伊瑟恩", t: "“该认的，我都认了。”" }]); return; }
        if (!allDerived()) {
          this.show(G.s1d.ev.size < EV_TOTAL ? CASE4.talk.isen.none : CASE4.talk.isen.partial);
          return;
        }
        this.cut("court:confront", () => G.goto("rebut4", {}));
      } },
  ],
  drawFx(c) {
    // 廊灯（世界坐标）
    for (const lx of [206, 380, 498, 748]) {
      glow(c, lx, 70, 28, "#ffc46a", 0.15 + 0.05 * Math.sin(this.t * 2.4 + lx));
    }
    // 验誓台树心镜的冷光 / 眠龛柔光
    glow(c, 644, 124, 30, "#9fe8d8", 0.13 + 0.05 * Math.sin(this.t * 1.9));
    glow(c, 154, 132, 26, "#bfe9c8", 0.09 + 0.03 * Math.sin(this.t * 1.5 + 1));
    // 萤火与落瓣
    for (let i = 0; i < 16; i++) {
      const x = (i * 53 + this.t * (6 + (i % 4) * 2)) % 840;
      const y = 56 + ((i * 37 + Math.sin(this.t * 0.8 + i) * 14 + 60) % 96);
      c.fillStyle = i % 2 ? "rgba(150,236,210,0.36)" : "rgba(255,236,190,0.32)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 树海外环 · 根桥驿道（长地图 900）
export const C1Bridge = Object.assign({}, Base1d, {
  place: "c1bridge",
  bgKey: "bgElfBridge",
  mapW: 900,
  bounds: { x0: 34, x1: 866, y0: 142, y1: 166 },
  spawn: { x: 836, y: 158 },
  enter(p = {}) {
    Base1d.enter.call(this, p);
    Snd.office(true);
  },
  npcs: [
    { id: "guard", img: "npcGuard", x: 74, y: 156, label: "守桩的九界树卫" },
    { id: "tia", img: "npcTia", x: 520, y: 156, label: "采露少女 · 缇娅" },
  ],
  objs: [
    { id: "toCourt", ax: 842, ay: 150, r: 28, mx: 842, my: 116, label: "进根门 · 回验誓庭", mark: false,
      on() { Snd.back(); G.goto("c1court", {}); } },
    { id: "post", ax: 50, ay: 152, r: 28, mx: 48, my: 134,
      label() { return LOOKED.has("bridge:post") ? "再看哨卡的藤绳" : "看哨卡的藤绳"; },
      mark: false,
      on() { this.lookAt("bridge:post"); } },
    { id: "guard", nid: "guard", ax: 74, ay: 154, r: 22, mx: 74, my: 140, label: "与守桩的树卫说话", mark: false,
      on() { this.show(CASE4.talk.guard_bridge); } },
    { id: "dew", ax: 494, ay: 154, r: 20, mx: 494, my: 150,
      label() { return LOOKED.has("bridge:dew") ? "再看银露草与露瓶" : "看银露草边的露瓶"; },
      mark: false,
      on() { this.lookAt("bridge:dew"); } },
    // 缇娅（旁证）
    { id: "tia", nid: "tia", ax: 520, ay: 152, r: 24, mx: 520, my: 138,
      label() { return G.s1d.ev.has("tia") ? "和缇娅说话" : "问缇娅那一早看见了什么"; },
      mark() { return !G.s1d.ev.has("tia"); },
      on() {
        if (G.s1d.ev.has("tia")) { this.show(CASE4.talk.tia_done); return; }
        this.show(evDef("tia").look, () => this.collectEv("tia"));
      } },
    // 哨亭焦痕（实证）
    { id: "char", ax: 680, ay: 152, r: 24, mx: 678, my: 142,
      label() { return G.s1d.ev.has("char") ? "再看哨亭长凳下" : "搜查：哨亭长凳下"; },
      mark() { return !G.s1d.ev.has("char"); },
      on() {
        if (G.s1d.ev.has("char")) { this.show([{ who: "", t: CASE4.look["ev:char:again"] }]); return; }
        this.show(CASE4.look["ev:char"], () => this.collectEv("char"));
      } },
  ],
  drawFx(c) {
    // 晨晖
    glow(c, 600, 100, 70, "#ffe2a0", 0.08 + 0.02 * Math.sin(this.t * 1.1));
    // 哨亭灯 / 右端根门冷光
    glow(c, 688, 112, 26, "#ffc46a", 0.16 + 0.05 * Math.sin(this.t * 2.6));
    glow(c, 842, 116, 34, "#8ec8b6", 0.12 + 0.04 * Math.sin(this.t * 1.8));
    // 飘过的晨露光点
    for (let i = 0; i < 16; i++) {
      const x = (i * 59 + this.t * (5 + (i % 3) * 2)) % 900;
      const y = 50 + ((i * 41 + Math.sin(this.t * 0.9 + i) * 12 + 80) % 100);
      c.fillStyle = i % 3 ? "rgba(214,244,206,0.34)" : "rgba(255,236,190,0.36)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 枯林 · 记岁丘（长地图 900）
export const C1Dead = Object.assign({}, Base1d, {
  place: "c1dead",
  bgKey: "bgElfDead",
  mapW: 900,
  bounds: { x0: 30, x1: 872, y0: 144, y1: 166 },
  spawn: { x: 62, y: 158 },
  enter(p = {}) {
    Base1d.enter.call(this, p);
    Snd.vault(true);
  },
  npcs: [
    { id: "woen", img: "npcWoen", x: 586, y: 158, label: "守灯老精灵 · 沃恩" },
  ],
  objs: [
    { id: "toCourt", ax: 44, ay: 152, r: 28, mx: 40, my: 112, label: "沿小径回验誓庭", mark: false,
      on() { Snd.back(); G.goto("c1court", { at: "right" }); } },
    // 岁轮台（实证）
    { id: "wheel", ax: 352, ay: 152, r: 30, mx: 352, my: 110,
      label() { return G.s1d.ev.has("wheel") ? "再看岁轮台" : "搜查：记岁丘的岁轮台"; },
      mark() { return !G.s1d.ev.has("wheel"); },
      on() {
        if (G.s1d.ev.has("wheel")) { this.show([{ who: "", t: CASE4.look["ev:wheel:again"] }]); return; }
        this.show(CASE4.look["ev:wheel"], () => this.collectEv("wheel"));
      } },
    { id: "hut", ax: 560, ay: 154, r: 20, mx: 562, my: 112,
      label() { return LOOKED.has("dead:hut") ? "再看守灯人的灯屋" : "看守灯人的灯屋"; },
      mark: false,
      on() { this.lookAt("dead:hut"); } },
    // 沃恩（旁证）
    { id: "woen", nid: "woen", ax: 586, ay: 154, r: 24, mx: 586, my: 140,
      label() { return G.s1d.ev.has("woen") ? "和守灯人沃恩说话" : "问沃恩那一夜"; },
      mark() { return !G.s1d.ev.has("woen"); },
      on() {
        if (G.s1d.ev.has("woen")) { this.show(CASE4.talk.woen_done); return; }
        this.show(evDef("woen").look, () => this.collectEv("woen"));
      } },
    // 枯根（实证）
    { id: "root", ax: 742, ay: 156, r: 22, mx: 744, my: 146,
      label() { return G.s1d.ev.has("root") ? "再看枯根背面" : "搜查：枯根背面"; },
      mark() { return !G.s1d.ev.has("root"); },
      on() {
        if (G.s1d.ev.has("root")) { this.show([{ who: "", t: CASE4.look["ev:root:again"] }]); return; }
        this.show(CASE4.look["ev:root"], () => this.collectEv("root"));
      } },
    { id: "deep", ax: 860, ay: 152, r: 26, mx: 862, my: 128,
      label() { return LOOKED.has("dead:deep") ? "再看枯林深处" : "看枯林深处"; },
      mark: false,
      on() { this.lookAt("dead:deep"); } },
  ],
  drawFx(c) {
    // 灯屋的暖光
    const fl = 0.16 + 0.05 * Math.sin(this.t * 2.3);
    glow(c, 544, 108, 26, "#ffc46a", fl);
    glow(c, 562, 130, 22, "#ffb85e", fl * 1.1);
    glow(c, 578, 98, 14, "#ffc46a", fl * 0.8);
    // 树皮符的青白微光
    glow(c, 742, 148, 12, "#bfe8ff", 0.14 + 0.06 * Math.sin(this.t * 2.9));
    // 飘落的枯叶
    for (let i = 0; i < 14; i++) {
      const x = (i * 71 + this.t * (8 + (i % 3) * 3) + Math.sin(this.t + i) * 10) % 900;
      const y = (i * 37 + this.t * (10 + (i % 4) * 2)) % 150 + 20;
      c.fillStyle = i % 2 ? "rgba(190,170,120,0.5)" : "rgba(150,130,90,0.45)";
      c.fillRect(Math.round(x), Math.round(y), 2, 1);
    }
    // 低处薄雾
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 ? 1 : -1;
      const w = 120 + (i % 3) * 30;
      const x = ((i * 167 + this.t * (5 + (i % 3) * 2) * dir) % 1000 + 1000) % 1000 - 60;
      c.fillStyle = i % 2 ? "rgba(200,206,190,0.05)" : "rgba(180,190,176,0.06)";
      c.fillRect(Math.round(x), 136 + i * 5, w, 7);
    }
  },
});

// ------------------------------------------------------------------ 验誓台 · 树心镜（特写）
export const C1Oath = {
  enter() {
    this.t = 0;
    this.dlg = null;
    this.phase = "begin";   // begin → ready（等滴血）→ drop（滴落）→ pass → free
    this.drop = 0;
    G.s1d.place = "c1oath";
    G.s1d.intro.add("c1oath");
    Snd.tower(true);
    this.say(CASE4.cut["oath:begin"], () => { this.phase = "ready"; Snd.open(); });
  },
  say(pages, onDone) {
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  drip() {
    this.phase = "drop";
    this.drop = 0;
    Snd.prove();
    if (Snd.cast) Snd.cast();
  },
  update(dt) {
    this.t += dt;
    if (this.dlg && this.dlg.open) { this.dlg.update(dt); return; }
    if (this.phase === "drop") {
      this.drop += dt;
      if (this.drop >= 1.3) {
        this.phase = "pass";
        G.s1d.flags.oath = true;
        Snd.star();
        G.toastMsg("验誓已过 · 树心镜认了她的血", 3.2);
        this.say(CASE4.cut["oath:pass"], () => {
          this.phase = "free";
          this.say(CASE4.cut["oath:free"], () => {
            G.s1d.flags.cleared = true;
            G.s1d.flags.released = true;
            G.goto("c1carriage", {});
          });
        });
      }
    }
  },
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.phase === "ready" && (k === "enter" || k === "e")) this.drip();
  },
  pointer(type) {
    if (this.dlg && this.dlg.open) { if (type === "down") this.dlg.advance(); return; }
    if (type === "down" && this.phase === "ready") this.drip();
  },
  draw(c) {
    const bg = IMG.bgElfOath;
    if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0); }
    // 树心镜的光：未滴时是冷白微光；滴落起涟漪；验过后满镜银青
    const lit = this.phase === "pass" || this.phase === "free";
    const base = lit ? 0.36 : 0.14;
    glow(c, 160, 82, lit ? 46 : 30, lit ? "#bfe8d8" : "#bfe4ee", base + 0.05 * Math.sin(this.t * 2.2));
    if (this.phase === "free" || this.phase === "pass") {
      // 根肋回光
      for (const rx of [34, 112, 208, 286]) glow(c, rx, 70, 30, "#8fe0c8", 0.10 + 0.04 * Math.sin(this.t * 1.7 + rx));
    }
    // 芙蕾雅（站在验誓台左侧阶前）
    const fr = IMG.npcFreya;
    if (fr && fr.width) { c.imageSmoothingEnabled = false; c.drawImage(fr, 0, 0, 16, 28, 120, 98, 16, 28); }
    // 花瓣与萤火
    for (let i = 0; i < 12; i++) {
      const x = (i * 47 + Math.sin(this.t * 0.7 + i) * 14 + 320) % 320;
      const y = 40 + ((i * 29 + this.t * (5 + (i % 3) * 2)) % 100);
      c.fillStyle = i % 2 ? "rgba(150,236,210,0.38)" : "rgba(255,236,180,0.34)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // 血滴动画
    if (this.phase === "drop") {
      const k = this.drop;
      if (k < 0.55) {
        const yy = 58 + (82 - 58) * (k / 0.55) * (k / 0.55);
        c.fillStyle = "#c0303a";
        c.fillRect(160, Math.round(yy), 2, 3);
        c.fillStyle = "#f08a7a";
        c.fillRect(160, Math.round(yy), 1, 1);
      } else {
        const r = (k - 0.55) / 0.75;
        c.strokeStyle = "rgba(190,240,232," + (0.7 * (1 - r * 0.6)).toFixed(3) + ")";
        c.lineWidth = 1;
        c.beginPath(); c.ellipse(160, 82, 4 + r * 22, 2 + r * 8, 0, 0, 6.3); c.stroke();
        glow(c, 160, 82, 18 + r * 26, "#d8fff2", 0.3 + 0.3 * (1 - r));
      }
    }
    // 顶栏 + 底栏
    c.fillStyle = "#0a0816";
    c.fillRect(0, 0, W, 30);
    c.fillStyle = "rgba(255,217,138,0.35)";
    c.fillRect(0, 30, W, 1);
    const p = CASE4.places.c1oath;
    txt(c, p.name, 8, 2, "#ffe2a6");
    txt(c, p.sub, 312, 2, "#cbbde6", "right");
    txt(c, lit ? "验誓已过 · 树海认了她" : p.tag, 312, 15, "#8e80ae", "right");
    c.fillStyle = "rgba(8,6,18,0.82)";
    c.fillRect(0, 166, W, 14);
    c.fillStyle = "rgba(255,217,138,0.28)";
    c.fillRect(0, 166, W, 1);
    const st = this.phase === "ready" ? "[ E ] 让血滴落进树心镜"
      : this.phase === "drop" ? "血落进树心镜……"
      : lit ? "树心镜亮了 · 树海认了她" : "听阿尔芙宣读验誓之法";
    txt(c, st, 8, 168, "#ffe2a6");
    if (this.phase === "ready") txt(c, "Enter / E / 点击", 312, 168, "#9c8dbb", "right");
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 归途马车（世界观话题）
export const C1Carriage = {
  enter() {
    this.t = 0;
    this.dlg = null;
    this.sel = 0;
    this.mode = "wait";
    G.s1d.place = "c1carriage";
    Snd.office(true);
    if (!G.s1d.intro.has("c1carriage")) {
      G.s1d.intro.add("c1carriage");
      this.say(CASE4.carriage.intro, () => { this.mode = "pick"; });
    } else {
      this.mode = "pick";
    }
  },
  topics() { return CASE4.carriage.topics; },
  heardCount() { return this.topics().filter((t) => G.s1d.flags[t.key]).length; },
  say(pages, onDone) {
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  play(i) {
    if (this.mode !== "pick") return;
    const list = this.topics();
    const tp = list[i];
    if (!tp) return;
    this.mode = "talk";
    Snd.open();
    this.say(tp.pages, () => {
      G.s1d.flags[tp.key] = true;
      Snd.paper();
      if (this.heardCount() >= list.length) {
        this.mode = "wait";
        G.s1d.flags.carriageDone = true;
        this.say(CASE4.cut["carriage:end"], () => G.goto("c1end4", {}));
      } else {
        this.mode = "pick";
        G.toastMsg("已听 " + this.heardCount() + "/" + list.length + " · " + tp.label, 2.4);
      }
    });
  },
  rowRect(i) {
    const col = i % 2, row = Math.floor(i / 2);
    return { x: 12 + col * 150, y: 110 + row * 18, w: 142, h: 16 };
  },
  moveSel(dx, dy) {
    const n = this.topics().length, rows = Math.ceil(n / 2);
    let col = this.sel % 2, row = Math.floor(this.sel / 2);
    if (dx) col = (col + dx + 2) % 2;
    if (dy) row = (row + dy + rows) % rows;
    let i = row * 2 + col;
    if (i >= n) i = row * 2;
    if (i !== this.sel) { this.sel = i; Snd.move(); }
  },
  update(dt) {
    this.t += dt;
    if (this.dlg && this.dlg.open) this.dlg.update(dt);
  },
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.mode !== "pick") return;
    const n = this.topics().length;
    if (k === "up") this.moveSel(0, -1);
    else if (k === "down") this.moveSel(0, 1);
    else if (k === "left") this.moveSel(-1, 0);
    else if (k === "right") this.moveSel(1, 0);
    else if (k === "enter" || k === "e") this.play(this.sel);
    else if (k >= "1" && k <= "5") { const i = +k - 1; if (i < n) { this.sel = i; this.play(i); } }
    else if (k === "tab") { Snd.open(); G.goto("journal", { from: "c1carriage" }); }
  },
  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) { if (type === "down") this.dlg.advance(); return; }
    if (this.mode !== "pick") return;
    const n = this.topics().length;
    for (let i = 0; i < n; i++) {
      const r = this.rowRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (type === "move") { if (this.sel !== i) { this.sel = i; Snd.move(); } }
        else { this.sel = i; this.play(i); }
        return;
      }
    }
  },
  draw(c) {
    const bg = IMG.bgElfCarriage;
    if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0); }
    // 车灯呼吸 + 窗光微尘
    glow(c, 262, 35, 30, "#ffc46a", 0.16 + 0.05 * Math.sin(this.t * 2.6));
    for (let i = 0; i < 10; i++) {
      const x = 40 + ((i * 31 + this.t * (4 + (i % 3) * 2)) % 90);
      const y = 44 + ((i * 17 + this.t * (5 + (i % 4) * 2)) % 70);
      c.fillStyle = i % 2 ? "rgba(255,226,170,0.4)" : "rgba(255,236,200,0.28)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // 芙蕾雅（对面座位上）
    const fr = IMG.npcFreya;
    if (fr && fr.width) { c.imageSmoothingEnabled = false; c.drawImage(fr, 0, 0, 16, 28, 148, 46, 32, 56); }
    // 顶栏
    c.fillStyle = "rgba(10,8,22,0.78)";
    c.fillRect(0, 0, W, 18);
    c.fillStyle = "rgba(255,217,138,0.3)";
    c.fillRect(0, 18, W, 1);
    const p = CASE4.places.c1carriage;
    txt(c, p.name, 8, 3, "#ffe2a6");
    txt(c, "话题 " + this.heardCount() + "/" + this.topics().length, 312, 3, "#cbbde6", "right");
    // 话题面板（两列三行）
    box(c, 8, 104, 304, 60, "rgba(10,8,22,0.80)", "rgba(255,217,138,0.42)", 1, "rgba(255,217,138,0.10)");
    const list = this.topics();
    for (let i = 0; i < list.length; i++) {
      const tp = list[i], r = this.rowRect(i), on = i === this.sel, heard = !!G.s1d.flags[tp.key];
      if (on) {
        c.fillStyle = rgba("#ffd98a", 0.16); c.fillRect(r.x, r.y, r.w, r.h);
        c.fillStyle = rgba("#ffd98a", 0.92); c.fillRect(r.x, r.y, 2, r.h);
      }
      txt(c, heard ? "◆" : "◇", r.x + 6, r.y + 2, heard ? "#8fd8b8" : "#b6a9c6");
      txt(c, tp.label, r.x + 20, r.y + 2, on ? "#fff4e0" : "#d9c8a6");
      if (heard) txt(c, "已听", r.x + r.w - 4, r.y + 2, "#8fd8b8", "right");
    }
    // 底栏
    c.fillStyle = "rgba(8,6,18,0.82)";
    c.fillRect(0, 166, W, 14);
    c.fillStyle = "rgba(255,217,138,0.28)";
    c.fillRect(0, 166, W, 1);
    if (this.mode === "pick") {
      txt(c, "↑↓←→ 选择 · Enter 听她讲 · 1-5 直选", 8, 168, "#ffe2a6");
      txt(c, "Tab 手记", 312, 168, "#9c8dbb", "right");
    } else {
      txt(c, "车灯晃了一下，窗外的千塔之城又近了一点。", 8, 168, "#9c8dbb");
    }
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 第四节章末卡
function rule(c, y) {
  c.fillStyle = "rgba(42,36,48,0.42)"; c.fillRect(36, y, 248, 1);
  c.fillStyle = "rgba(42,36,48,0.15)"; c.fillRect(36, y + 2, 248, 1);
}

const endNav = new CardNav([
  { id: "next", label: "继续下一节 · 终幕", kind: "primary", run: () => {
    G.s1e = FRESH_S1E();
    G.goto("c1shelter", {});
  } },
  { id: "replay", label: "重走本节", kind: "ghost", run: () => {
    G.goto("c1carriage", { keep: true });
  } },
  { id: "cover", label: "回封面", kind: "ghost", run: () => {
    G.reset();
    Snd.ambient(false);
    G.goto("cover", {});
  } },
]);

export const Ending1d = {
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
    bigTxt(c, ENDING1D.big, 160, 0, INK, 2);
    rule(c, 26);
    const LX = 14, VX = 62;
    const RY = [29, 41, 53, 65, 77, 89];
    const s = G.s1d;

    txt(c, "落点", LX, RY[0], INK3);
    txt(c, "根庭 → 根桥 → 枯林 → 验誓台 → 马车", VX, RY[0], INK);

    txt(c, "搜证", LX, RY[1], INK3);
    txt(c, "证物 " + s.ev.size + "/" + EV_TOTAL + " · 推证 " + s.derived.size + "/" + DER_TOTAL + " · 三轮驳斥", VX, RY[1], INK);

    txt(c, "驳斥", LX, RY[2], INK3);
    txt(c, "驳两段 · 完美对质 " + s.perfect + "/3 · 伊瑟恩认罪", VX, RY[2], INK);

    txt(c, "验誓", LX, RY[3], INK3);
    txt(c, "芙蕾雅以血入镜 · 树心镜认了她", VX, RY[3], INK);

    txt(c, "洗脱", LX, RY[4], INK3);
    txt(c, "乌然以推证洗脱嫌疑 · 树海放行离境", VX, RY[4], INK2);

    txt(c, "归途", LX, RY[5], INK3);
    txt(c, "世界形势 · 临界点暗线 · 猜世界之根", VX, RY[5], INK2);

    rule(c, 102);
    const cl = wrap(c, ENDING1D.conclusion, 284).slice(0, 2);
    cl.forEach((ln, i) => txt(c, ln, 18, 104 + i * 12, RED));
    let y = 104 + cl.length * 12;
    const cs = wrap(c, ENDING1D.closing, 284).slice(0, 1);
    cs.forEach((ln, i) => txt(c, ln, 18, y + 1 + i * 12, INK));
    y += 1 + cs.length * 12;
    txt(c, ENDING1D.next, 18, y + 1, INK3);
    endNav.draw(c);
  },
};
