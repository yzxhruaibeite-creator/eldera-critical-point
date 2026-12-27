// 第一章第三节「迷途之雾」场景运行器：咨询所 → 精灵边境·迷途之雾 → 树海林缘·守雾人的树屋 → 世界树内圈 → 第三节章末卡
// 沿用探索模板（行走、观察点、NPC、Tab 手记往返、底栏提示、点击目标自动走过去）。
import { CASE3, ENDING1C } from "./story1c.js?v=145";
import { G, FRESH_S1D } from "./state.js?v=145";
import { Snd } from "./audio.js?v=145";
import { IMG, drawNpc } from "./assets.js?v=145";
import { W, H, INK, INK2, INK3, RED, txt, wrap, bigTxt, glow, tri, Dialog, rgba } from "./ui.js?v=145";
import { drawHero } from "./ch0.js?v=145";
import { CardNav } from "./endnav.js?v=145";

const BUBBLE = "rgba(10,8,20,0.72)";
const REC_TOTAL = 9;                         // 记事 9 条（JOURNAL3.records）
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOOKED = new Set();                    // 非记事的可选观察点（只看过与否，不计入手记条数）

function topBar(c, place, tagText) {
  const p = CASE3.places[place];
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

const Base1c = {
  place: "c1off",
  bgKey: "office",
  bounds: { x0: 30, x1: 292, y0: 132, y1: 168 },
  spawn: { x: 190, y: 156 },
  objs: [],
  npcs: [],
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.busy = false;
    G.s1c.place = this.place;
    this.h = p.keep && this.h ? this.h : { ...this.spawn, dir: "down", face: "right", animT: 0, idleT: 0, moving: false };
    if (this.h.face == null) this.h.face = "right";
    if (this.h.idleT == null) this.h.idleT = 0;
    this.near = null;
    this.auto = null;
    if (!G.s1c.intro.has(this.place)) {
      G.s1c.intro.add(this.place);
      if (CASE3.intro[this.place]) this.show(CASE3.intro[this.place]);
    }
  },
  show(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone.call(this); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  cut(key, onDone = null) {
    if (!CASE3.cut[key]) { if (onDone) onDone.call(this); return; }
    this.show(CASE3.cut[key], onDone);
  },
  // 可选观察点：第一次播完整页，之后只给一句短话
  lookAt(key, onFirst = null) {
    if (LOOKED.has(key)) {
      const again = CASE3.look[key + ":again"];
      this.show([{ who: "", t: again }]);
      return;
    }
    LOOKED.add(key);
    this.show(CASE3.look[key], () => { if (onFirst) onFirst.call(this); });
  },
  // 记入手记：seen.add + 翻纸声 + toast
  record(key, toast) {
    G.s1c.seen.add(key);
    Snd.paper();
    G.toastMsg("记事 " + G.s1c.seen.size + "/" + REC_TOTAL + " · " + toast, 2.8);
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
  findAt(x, y) {
    let best = null, bd = 18;
    for (const o of this.activeObjs()) {
      const d = Math.hypot(x - o.mx, y - o.my);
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
      if (a.t > 6) { this.auto = null; return; }
      const step = Math.min(d, 78 * dt);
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
      const sp = 62;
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
    if (this.near) {
      const o = this.near;
      if (Math.hypot(x - o.mx, y - o.my) < 22 || y > 166) { this.interact(); return; }
    }
    const hit = this.findAt(x, y);
    if (hit) { this.auto = { id: hit.id, t: 0 }; Snd.ok(); return; }
    if (y > 112 && y < 166) {
      this.auto = { x: clamp(x, this.bounds.x0, this.bounds.x1), y: clamp(y, this.bounds.y0, this.bounds.y1), t: 0 };
    }
  },
  drawFx() {},
  draw(c) {
    const bg = IMG[this.bgKey];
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
      if (n.label && this.near && this.near.nid === n.id) drawLabel(c, n.x, n.y - 31, n.label);
    }
    drawHero(c, this.h);
    for (const o of this.activeObjs()) {
      const mk = typeof o.mark === "function" ? o.mark.call(this) : o.mark;
      if (!mk) continue;
      const bob = Math.sin(this.t * 4 + o.mx) * 1.6;
      glow(c, o.mx, o.my + bob, 9, "#ffd98a", 0.22);
      tri(c, o.mx, o.my + bob, "down", 4.2, "#ffe2a6");
    }
    topBar(c, this.place, this.tagText ? this.tagText() : null);
    const n = this.near;
    const lt = n ? (typeof n.label === "function" ? n.label.call(this) : n.label) : "";
    strip(c, lt);
    if (this.dlg && this.dlg.open) this.dlg.draw(c);
  },
};

// ------------------------------------------------------------------ 弗雷吉亚 · 异世界人咨询所（第三节开篇）
export const C1Office = Object.assign({}, Base1c, {
  place: "c1off",
  bgKey: "office",
  bounds: { x0: 30, x1: 292, y0: 132, y1: 168 },
  spawn: { x: 190, y: 156 },
  enter(p = {}) {
    Base1c.enter.call(this, p);
    Snd.office(true);
  },
  tagText() {
    const f = G.s1c.flags;
    if (f.route) return "晨 · 账本背面记好了路";
    if (f.forged) return "晨 · 签名是描的";
    return null;
  },
  npcs: [
    { id: "freya", img: "npcFreya", x: 142, y: 156, label: "芙蕾雅 · 守灯者" },
  ],
  objs: [
    { id: "letter", ax: 246, ay: 148, r: 34, mx: 244, my: 104,
      label() { return G.s1c.flags.letter ? "再看委托纸" : "看柜台上的委托纸"; },
      mark() { return !G.s1c.flags.letter; },
      on() {
        if (G.s1c.flags.letter) {
          this.show([{ who: "", t: CASE3.look["off:letter:again"] }]);
          return;
        }
        this.show(CASE3.look["off:letter"], () => {
          G.s1c.flags.letter = true;
          this.record("off:letter", "丙级的委托");
        });
      } },
    { id: "archive", ax: 252, ay: 146, r: 30, mx: 264, my: 60,
      hidden() { return !G.s1c.flags.letter; },
      label() { return G.s1c.flags.forged ? "再看柜台旧卷" : "翻柜台旧卷 · 比对签名"; },
      mark() { return !G.s1c.flags.forged; },
      on() {
        if (G.s1c.flags.forged) {
          this.show([{ who: "", t: CASE3.look["off:archive:again"] }]);
          return;
        }
        this.show(CASE3.look["off:archive"], () => {
          G.s1c.flags.forged = true;
          this.record("off:archive", "签名是描的");
        });
      } },
    { id: "freya", nid: "freya", ax: 142, ay: 154, r: 24, mx: 142, my: 140,
      label() {
        const f = G.s1c.flags;
        if (!f.forged) return "和芙蕾雅说话";
        if (!f.route) return "让芙蕾雅把路线记下";
        return "和芙蕾雅说话";
      },
      mark() { return G.s1c.flags.forged && !G.s1c.flags.route; },
      on() {
        const f = G.s1c.flags;
        if (!f.forged) {
          this.show([
            { who: "芙蕾雅", t: "“路线我随时能记。可你先告诉我——那张委托纸，到底哪里不对？”" },
            { who: "", t: "（先看柜台上的委托纸，再翻旧卷比对签名。）" },
          ]);
          return;
        }
        if (!f.route) {
          Snd.paper();
          this.cut("c1off:route", () => {
            f.route = true;
            this.record("off:route", "灯油账本的背面");
          });
          return;
        }
        this.show(CASE3.talk.freya_off.done);
      } },
    { id: "gate", ax: 46, ay: 152, r: 30, mx: 30, my: 116,
      label() { return (G.s1c.flags.forged && G.s1c.flags.route) ? "出发 · 去精灵边境" : "出门 · 去精灵边境"; },
      mark() { return G.s1c.flags.forged && G.s1c.flags.route; },
      on() {
        const f = G.s1c.flags;
        if (!(f.forged && f.route)) { this.show(CASE3.hint["c1off:gate"]); return; }
        Snd.back();
        this.cut("c1off:go", () => G.goto("c1mist", {}));
      } },
  ],
  drawFx(c) {
    // 灯下浮尘
    for (let i = 0; i < 9; i++) {
      const x = 190 + ((i * 29 + this.t * (4 + (i % 3) * 2)) % 112);
      const y = 74 + ((i * 17 + Math.sin(this.t + i) * 6) % 44);
      c.fillStyle = this.t % 6 > 3 ? "rgba(255,236,190,0.32)" : "rgba(255,236,190,0.22)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // 柜台的台灯（灯罩裂纹里透出暖光）
    glow(c, 286, 100, 30, "#ffc46a", 0.2 + 0.06 * Math.sin(this.t * 2.6));
    // 委托纸在灯下泛着一层淡淡的纸光
    if (!G.s1c.flags.letter) glow(c, 244, 102, 12, "#fff0c8", 0.16 + 0.05 * Math.sin(this.t * 3.2));
  },
});

// ------------------------------------------------------------------ 精灵边境 · 迷途之雾
export const C1Mist = Object.assign({}, Base1c, {
  place: "c1mist",
  bgKey: "bgElfMist",
  bounds: { x0: 26, x1: 294, y0: 142, y1: 168 },
  spawn: { x: 164, y: 164 },
  enter(p = {}) {
    Base1c.enter.call(this, p);
    Snd.vault(true);
    if (!G.s1c.flags.crossed) {
      // 初见：牵手穿雾 → 血光 → 精灵血统假设 → 芙蕾雅打开心扉
      this.h.x = this.spawn.x; this.h.y = this.spawn.y; this.h.face = "right";
      this.cut("c1mist:enter", () => {
        const f = G.s1c.flags;
        f.crossed = true;
        f.blood = true;
        f.freyaOpen = true;
        G.s1c.seen.add("mist:blood");
        G.s1c.seen.add("mist:freya");
        Snd.star();
        G.toastMsg("记事 " + G.s1c.seen.size + "/" + REC_TOTAL + " · 雾里的血光 · 从雾里来的孩子", 3.4);
      });
    }
  },
  tagText() {
    return G.s1c.flags.crossed ? "雾 · 铜灯亮了些" : "雾 · 看不见十步外";
  },
  npcs: [
    { id: "freya", img: "npcFreya", x: 180, y: 162, label: "芙蕾雅 · 守灯者" },
  ],
  objs: [
    { id: "thorn", ax: 220, ay: 154, r: 26, mx: 214, my: 143,
      label() { return LOOKED.has("mist:thorn") ? "再看路边的荆棘" : "看路边的荆棘"; },
      mark() { return !LOOKED.has("mist:thorn"); },
      on() { this.lookAt("mist:thorn"); } },
    { id: "bloom", ax: 106, ay: 156, r: 24, mx: 100, my: 145,
      label() { return LOOKED.has("mist:bloom") ? "再看雾里的小白花" : "看雾里的小白花"; },
      mark() { return !LOOKED.has("mist:bloom"); },
      on() { this.lookAt("mist:bloom"); } },
    { id: "freya", nid: "freya", ax: 180, ay: 162, r: 22, mx: 180, my: 148, label: "和芙蕾雅说话",
      on() { this.show(CASE3.talk.freya_mist.after); } },
    { id: "deep", ax: 158, ay: 142, r: 22, mx: 158, my: 128,
      hidden() { return !G.s1c.flags.crossed; },
      label: "往雾的更深处走",
      mark() { return G.s1c.flags.crossed; },
      on() {
        Snd.back();
        this.cut("c1mist:on", () => G.goto("c1grove", {}));
      } },
  ],
  drawFx(c) {
    // 流动的雾带（前后两层，来回慢慢漂）
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 ? 1 : -1;
      const w = 110 + (i % 3) * 26;
      const x = ((i * 67 + this.t * (5 + (i % 3) * 2) * dir) % 460 + 460) % 460 - 70;
      const y = 86 + i * 13;
      c.fillStyle = i % 2 ? "rgba(196,224,214,0.05)" : "rgba(170,206,198,0.055)";
      c.fillRect(Math.round(x), y, w, 9);
    }
    // 雾里浮着的水汽微粒
    for (let i = 0; i < 16; i++) {
      const x = (i * 43 + this.t * (6 + (i % 4) * 2)) % 320;
      const y = 70 + ((i * 29 + Math.sin(this.t * 0.9 + i) * 14) % 92);
      c.fillStyle = i % 3 ? "rgba(200,230,220,0.26)" : "rgba(255,236,190,0.28)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // 芙蕾雅的铜灯（穿过雾之后灯芯亮了些）
    const f = G.s1c.flags;
    const lamp = f.crossed ? 0.36 : 0.2;
    glow(c, 174, 148, f.crossed ? 24 : 17, "#ffc06a", lamp + 0.06 * Math.sin(this.t * 3.1));
    // 指间残留的一点血光（只在她身边，很淡）
    if (f.blood) {
      const a = 0.12 + 0.06 * Math.sin(this.t * 2.4);
      c.fillStyle = "rgba(236,246,240," + a.toFixed(3) + ")";
      c.fillRect(171, 151, 1, 1);
    }
    // 雾更深处那一点召唤似的微光
    glow(c, 158, 126, 22, "#cfe8dc", 0.12 + 0.04 * Math.sin(this.t * 1.7));
  },
});

// ------------------------------------------------------------------ 树海林缘 · 守雾人的树屋
export const C1Grove = Object.assign({}, Base1c, {
  place: "c1grove",
  bgKey: "bgElfGrove",
  bounds: { x0: 28, x1: 296, y0: 140, y1: 168 },
  spawn: { x: 56, y: 160 },
  enter(p = {}) {
    Base1c.enter.call(this, p);
    Snd.office(true);
  },
  tagText() {
    const f = G.s1c.flags;
    if (f.permit) return "晨光 · 杖灯指向林深处";
    if (f.elder) return "晨光 · 雾认得她";
    return null;
  },
  npcs: [
    { id: "freya", img: "npcFreya", x: 96, y: 156, label: "芙蕾雅 · 守灯者" },
    { id: "elder", img: "npcElder", x: 216, y: 150, label: "守雾长老 · 艾尔薇" },
  ],
  objs: [
    { id: "tree", ax: 170, ay: 152, r: 28, mx: 236, my: 88,
      label() { return G.s1c.seen.has("grove:tree") ? "再看树上的镇子" : "抬头看树上的镇子"; },
      mark() { return !G.s1c.seen.has("grove:tree"); },
      on() {
        if (G.s1c.seen.has("grove:tree")) {
          this.show([{ who: "", t: CASE3.look["grove:tree:again"] }]);
          return;
        }
        this.show(CASE3.look["grove:tree"], () => this.record("grove:tree", "树上的镇子"));
      } },
    { id: "elder", nid: "elder", ax: 214, ay: 152, r: 26, mx: 216, my: 136,
      label() { return G.s1c.flags.elder ? "和守雾长老说话" : "与守雾长老说话"; },
      mark() { return !G.s1c.flags.elder; },
      on() {
        const f = G.s1c.flags;
        if (f.elder) { this.show(CASE3.talk.elder.done); return; }
        this.cut("c1grove:confirm", () => {
          f.elder = true;
          f.permit = true;
          Snd.star();
          this.record("grove:elder", "雾认得她");
        });
      } },
    { id: "exit", ax: 266, ay: 156, r: 28, mx: 284, my: 112,
      hidden() { return !G.s1c.flags.permit; },
      label: "顺着杖灯的光 · 去世界树内圈",
      mark() { return G.s1c.flags.permit; },
      on() {
        if (!G.s1c.flags.permit) { this.show(CASE3.hint["c1grove:exit"]); return; }
        Snd.back();
        this.cut("c1grove:go", () => G.goto("c1inner", {}));
      } },
  ],
  drawFx(c) {
    // 树屋窗里的暖光
    const fl = 0.16 + 0.05 * Math.sin(this.t * 2.2);
    glow(c, 236, 112, 30, "#ffc46a", fl);
    glow(c, 84, 92, 16, "#ffc46a", fl * 0.8);
    glow(c, 242, 72, 14, "#ffc46a", fl * 0.7);
    glow(c, 300, 90, 13, "#ffc46a", fl * 0.7);
    // 藤桥上的灯串一点点亮
    for (let i = 0; i < 7; i++) {
      const x = 118 + i * 14;
      const y = 88 + Math.round(Math.sin((x - 102) / 106 * Math.PI) * 10) - 2;
      const a = 0.4 + 0.35 * Math.sin(this.t * 3 + i * 1.3);
      c.fillStyle = "rgba(255,214,140," + a.toFixed(3) + ")";
      c.fillRect(x, y, 1, 1);
    }
    // 晨光里飘的花瓣与荧光
    for (let i = 0; i < 10; i++) {
      const x = (i * 53 + this.t * (4 + (i % 3) * 3)) % 320;
      const y = 70 + ((i * 37 + this.t * (6 + (i % 4) * 2)) % 90);
      c.fillStyle = i % 2 ? "rgba(255,226,170,0.42)" : "rgba(214,244,206,0.36)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // 主树左半边的枯色：给一丝灰暗的雾
    const a = 0.05 + 0.02 * Math.sin(this.t * 1.3);
    c.fillStyle = "rgba(60,44,30," + a.toFixed(3) + ")";
    c.fillRect(206, 60, 22, 66);
  },
});

// ------------------------------------------------------------------ 世界树内圈 · 第七长老的眠所
export const C1Inner = Object.assign({}, Base1c, {
  place: "c1inner",
  bgKey: "bgElfInner",
  bounds: { x0: 100, x1: 290, y0: 148, y1: 164 },
  spawn: { x: 150, y: 160 },
  enter(p = {}) {
    Base1c.enter.call(this, p);
    Snd.tower(true);
  },
  tagText() {
    const f = G.s1c.flags;
    if (f.suspect) return "树脉暗下 · 根门被堵死";
    if (f.seraphin) return "叶脉发光 · 塞拉芬伏在眠台";
    return null;
  },
  npcs: [
    { id: "seraphin", img: "npcSeraphin", x: 220, y: 140, label: "第七长老 · 塞拉芬" },
    { id: "freya", img: "npcFreya", x: 182, y: 160, label: "芙蕾雅 · 守灯者" },
  ],
  objs: [
    { id: "seraphin", nid: "seraphin", ax: 216, ay: 148, r: 30, mx: 220, my: 128,
      label() { return G.s1c.flags.seraphin ? "看眠台上的塞拉芬" : "与第七长老塞拉芬说话"; },
      mark() { return !G.s1c.flags.seraphin; },
      on() {
        const f = G.s1c.flags;
        if (f.seraphin) {
          this.show([
            { who: "", t: "塞拉芬睡在眠台上，呼吸很浅。腕上那圈青白咒纹还亮着，像一排没合拢的齿。" },
            { who: "", t: "树卫的枝杖横在根门前。这里的声音，只剩树脉偶尔的一声轻响。" },
          ]);
          return;
        }
        this.cut("c1inner:oath", () => {
          f.seraphin = true;
          f.curse = true;
          f.suspect = true;
          G.s1c.seen.add("inner:seraphin");
          G.s1c.seen.add("inner:curse");
          Snd.fail();
          G.toastMsg("记事 " + G.s1c.seen.size + "/" + REC_TOTAL + " · 偷走你们的年代 · 人类的咒痕", 3.4);
          G.goto("c1end3", {});
        });
      } },
    { id: "dry", ax: 116, ay: 154, r: 20, mx: 92, my: 136,
      label() { return LOOKED.has("inner:dry") ? "再看左边的枯枝" : "看左边的枯枝与落叶"; },
      mark() { return !LOOKED.has("inner:dry"); },
      on() {
        if (LOOKED.has("inner:dry")) {
          this.show([{ who: "", t: "枯叶又落下一片。根须底下的那点青色，比刚才退得更远了。" }]);
          return;
        }
        LOOKED.add("inner:dry");
        this.show([
          { who: "", t: "左边的枝干枯了大半。叶子一碰就碎，落在根须上，像一层旧纸灰。" },
          { who: "", t: "不是火烧的，也不是旱的。枯是从里往外走的——像有什么东西，把这一侧的活气一点点抽走了。" },
        ]);
      } },
    { id: "guards", ax: 140, ay: 162, r: 24, mx: 100, my: 142,
      hidden() { return !G.s1c.flags.suspect; },
      label: "看堵在根门的树卫",
      mark() { return G.s1c.flags.suspect; },
      on() {
        this.show([
          { who: "", t: "十几个树卫堵在根门前，枝杖横成一道栅栏。没有人说话，也没有人让开。" },
          { who: "", t: "为首的女卫盯着你们的手，像在等谁先动一下。" },
        ], () => G.goto("c1end3", {}));
      } },
  ],
  drawFx(c) {
    const f = G.s1c.flags;
    const dim = f.curse ? 0.32 : 1;      // 咒术发作后树脉一根根暗下去
    // 天光光柱
    const a = (0.1 + 0.03 * Math.sin(this.t * 1.4)) * dim;
    c.fillStyle = "rgba(236,232,180," + a.toFixed(3) + ")";
    c.beginPath();
    c.moveTo(166, 18); c.lineTo(198, 18); c.lineTo(252, 148); c.lineTo(196, 148);
    c.closePath(); c.fill();
    // 树脉的呼吸
    glow(c, 120, 74, 26, "#6fe0c8", (0.1 + 0.05 * Math.sin(this.t * 2.1)) * dim);
    glow(c, 286, 92, 24, "#6fe0c8", (0.09 + 0.04 * Math.sin(this.t * 2.4 + 1)) * dim);
    // 眠台柔光 / 咒纹的冷光
    if (!f.curse) {
      glow(c, 218, 136, 30, "#c8f2d8", 0.12 + 0.04 * Math.sin(this.t * 1.8));
    } else {
      glow(c, 218, 134, 22, "#d8f4ff", 0.2 + 0.1 * Math.sin(this.t * 5.2));
    }
    // 萤火般的光粒
    for (let i = 0; i < 14; i++) {
      const x = (i * 41 + Math.sin(this.t * 0.7 + i) * 12 + 320) % 320;
      const y = 40 + ((i * 23 + this.t * (5 + (i % 3) * 2)) % 110);
      if (f.curse && i % 2) continue;
      c.fillStyle = i % 2 ? "rgba(150,236,210,0.4)" : "rgba(255,236,180,0.36)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 第三节章末卡
function rule(c, y) {
  c.fillStyle = "rgba(42,36,48,0.42)"; c.fillRect(36, y, 248, 1);
  c.fillStyle = "rgba(42,36,48,0.15)"; c.fillRect(36, y + 2, 248, 1);
}

const endNav = new CardNav([
  { id: "next", label: "继续下一节 · 第四节", kind: "primary", run: () => {
    G.s1d = FRESH_S1D();
    G.goto("c1court", {});
  } },
  { id: "replay", label: "重走本节", kind: "ghost", run: () => {
    G.goto("c1inner", { keep: true });
  } },
  { id: "cover", label: "回封面", kind: "ghost", run: () => {
    G.reset();
    Snd.ambient(false);
    G.goto("cover", {});
  } },
]);

export const Ending1c = {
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
    bigTxt(c, ENDING1C.big, 160, 0, INK, 2);
    rule(c, 26);
    const LX = 14, VX = 62;
    const RY = [29, 41, 53, 65, 77, 89];

    txt(c, "落点", LX, RY[0], INK3);
    txt(c, "咨询所 → 迷途之雾 → 树海 → 世界树内圈", VX, RY[0], INK);

    txt(c, "委托", LX, RY[1], INK3);
    txt(c, "丙级事由 · 甲级价 · 签名伪造", VX, RY[1], INK);

    txt(c, "去程", LX, RY[2], INK3);
    txt(c, "牵手穿雾 · 血在雾中发光 · 精灵血统", VX, RY[2], INK);

    txt(c, "树海", LX, RY[3], INK3);
    txt(c, "祖上入过内圈 · 血脉与异界之魂 · 获准面见", VX, RY[3], INK);

    txt(c, "内圈", LX, RY[4], INK3);
    txt(c, "呓语「偷走你们的年代」· 人类咒痕 · 长眠", VX, RY[4], INK2);

    txt(c, "疑云", LX, RY[5], INK3);
    txt(c, "树卫堵门 · 乌然一行成最大嫌疑人", VX, RY[5], INK2);

    rule(c, 102);
    const cl = wrap(c, ENDING1C.conclusion, 284).slice(0, 2);
    cl.forEach((ln, i) => txt(c, ln, 18, 104 + i * 12, RED));
    const cs = wrap(c, ENDING1C.closing, 284).slice(0, 2);
    cs.forEach((ln, i) => txt(c, ln, 18, 104 + cl.length * 12 + i * 12, INK));
    endNav.draw(c);
  },
};
