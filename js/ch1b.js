// 第一章第二节「带纹的钉」场景运行器：二更 · 灰泉镇 / 泉眼井底（二下）/ 第二节章末卡
// 沿用第一章探索模板（行走、观察点、NPC、Tab 手记往返、底栏提示、点击目标自动走过去）。
import { CASE1, ENDING1B } from "./story1b.js?v=145";
import { G, FRESH_S1C } from "./state.js?v=145";
import { Snd } from "./audio.js?v=145";
import { IMG, drawNpc } from "./assets.js?v=145";
import { W, H, INK, INK2, INK3, RED, txt, wrap, bigTxt, glow, tri, Dialog, rgba } from "./ui.js?v=145";
import { drawHero } from "./ch0.js?v=145";
import { CardNav } from "./endnav.js?v=145";

const BUBBLE = "rgba(10,8,20,0.72)";
const EV_TOTAL = CASE1.evidence.length;       // 6
const DER_TOTAL = CASE1.deductions.length;    // 3
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const evById = (id) => CASE1.evidence.find((e) => e.id === id);

function topBar(c, place, tagText) {
  const p = CASE1.places[place];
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

const Base1b = {
  place: "c1town",
  bgKey: "bgTownNight",
  bounds: { x0: 24, x1: 300, y0: 140, y1: 168 },
  spawn: { x: 46, y: 164 },
  objs: [],
  npcs: [],
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.busy = false;
    this.h = p.keep && this.h ? this.h : { ...this.spawn, dir: "down", face: "right", animT: 0, idleT: 0, moving: false };
    if (this.h.face == null) this.h.face = "right";
    if (this.h.idleT == null) this.h.idleT = 0;
    this.near = null;
    this.auto = null;
    if (!G.s1b.intro.has(this.place)) {
      G.s1b.intro.add(this.place);
      this.show(CASE1.intro[this.place]);
    }
  },
  show(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone.call(this); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone.call(this); } });
  },
  cut(key, onDone = null) {
    if (!CASE1.cut[key]) { if (onDone) onDone.call(this); return; }
    this.show(CASE1.cut[key], onDone);
  },
  // 收证物：第一次看「look」并记入 G.s1b.ev，之后再看给一句短话
  collectEv(id, again) {
    if (G.s1b.ev.has(id)) { this.show([{ who: "", t: again }]); return; }
    const it = evById(id);
    this.show(it.look, () => {
      G.s1b.ev.add(id);
      Snd.paper();
      G.toastMsg("证物 " + G.s1b.ev.size + "/" + EV_TOTAL + " · " + it.short, 2.8);
    });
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

    // 点击远处目标：自动走过去并触发交互；按方向键随时接管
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

// ------------------------------------------------------------------ 二更 · 灰泉镇
export const C1Town = Object.assign({}, Base1b, {
  place: "c1town",
  bgKey: "bgTownNight",
  enter(p = {}) {
    Base1b.enter.call(this, p);
    Snd.office(true);
    const f = G.s1b.flags;
    if (p.after === "otto" && !f.reveal) {
      // 战胜奥托回来：井婆道破禁魔钉（reveal cut）→ 井底有动静 → 再下井即禁魔钉怪
      this.h.x = 232; this.h.y = 163; this.h.face = "right"; this.h.moving = false;
      G.s1b.intro.add("c1town");
      this.cut("reveal", () => {
        f.reveal = true;
        Snd.ring();
        G.toastMsg("手记 · 新钩子：禁魔钉 · 五条支流", 3.2);
      });
      return;
    }
    if (p.after === "well") {
      this.h.x = 260; this.h.y = 160; this.h.face = "left"; this.h.moving = false;
      G.s1b.intro.add("c1town");
      this.cut("c1town:back", () => {
        if (G.s1b.derived.size >= DER_TOTAL) G.toastMsg("三条推证齐了 · 去镇公所门口找奥托", 3.2);
        else if (G.s1b.ev.size >= EV_TOTAL) G.toastMsg("证物齐了 · 按 Tab 并置推演", 3.2);
      });
    }
  },
  tagText() {
    const f = G.s1b.flags;
    if (f.nailWin) return "后半夜 · 井口安静了";
    if (f.reveal) return "夜 · 井口冷光暴涨";
    return null;
  },
  npcs: [
    { id: "hagen", img: "npcHagen", x: 68, y: 152, label: "哈根 · 老猎人" },
    { id: "freya", img: "npcFreya", x: 112, y: 154, label: "芙蕾雅 · 烬边守灯者" },
    { id: "otto", img: "npcOtto", x: 142, y: 150, label: "奥托 · 镇公所文书代办", hidden: () => G.s1b.flags.reveal },
    { id: "marg", img: "npcMarg", x: 188, y: 150, label: "玛格 · 驿站掌柜" },
    { id: "tim", img: "npcTim", x: 222, y: 152, label: "提姆 · 药铺药童" },
    { id: "mata", img: "npcMata", x: 252, y: 150, label: "井婆 · 玛塔" },
  ],
  objs: [
    { id: "board", ax: 90, ay: 140, r: 28, mx: 90, my: 102,
      label() { return G.s1b.ev.has("receipt") ? "再看公告栏" : "看公告栏上的委托回执"; },
      mark() { return !G.s1b.ev.has("receipt"); },
      on() {
        this.collectEv("receipt", "回执上那个「魔」字还往左偏着半分，底下的压痕也还在：「泉脉异动」。");
      } },
    { id: "hagen", nid: "hagen", ax: 68, ay: 152, r: 24, mx: 68, my: 139, label: "和哈根说话",
      mark() { return !G.s1b.ev.has("hagen"); },
      on() { this.collectEv("hagen", "“该说的我都说了。我说的是人，不是魔物。”"); } },
    { id: "freya", nid: "freya", ax: 112, ay: 154, r: 22, mx: 112, my: 141, label: "和芙蕾雅说话",
      on() {
        const t = CASE1.talk.freya, f = G.s1b.flags;
        let pages;
        if (f.rebut) pages = t.done;
        else if (G.s1b.derived.size >= DER_TOTAL) pages = t.ready;
        else if (G.s1b.ev.size >= EV_TOTAL) pages = t.needDerive;
        else if (G.s1b.ev.size === 0) pages = t.start;
        else pages = t.needEv;
        this.show(pages);
      } },
    { id: "otto", nid: "otto", ax: 142, ay: 150, r: 25, mx: 142, my: 136,
      hidden() { return G.s1b.flags.reveal; },
      label: "找奥托对质",
      on() {
        if (G.s1b.derived.size < DER_TOTAL) {
          const left = DER_TOTAL - G.s1b.derived.size;
          this.show([
            { who: "", t: "奥托站在镇公所门口，笑吟吟地朝你点了点头。手里的推证还不够——现在过去，他一句话就能挡回来。" },
            { who: "", t: "（按 Tab 打开手记「搜证」：两条并排，三选一。还差 " + left + " 条推证。）" },
          ]);
          return;
        }
        Snd.paper();
        this.cut("c1town:confront", () => G.goto("rebut", {}));
      } },
    { id: "marg", nid: "marg", ax: 188, ay: 150, r: 25, mx: 188, my: 137, label: "和玛格说话",
      mark() { return !G.s1b.ev.has("marg"); },
      on() { this.collectEv("marg", "“单子改了七八回——这话全镇都知道，可不是我一个人说的。”"); } },
    { id: "tim", nid: "tim", ax: 222, ay: 152, r: 24, mx: 222, my: 139, label: "和提姆说话",
      mark() { return !G.s1b.ev.has("tim"); },
      on() { this.collectEv("tim", "“灯一灭，井口就亮，蓝汪汪的……我没骗人。”"); } },
    { id: "mata", nid: "mata", ax: 250, ay: 150, r: 25, mx: 250, my: 136, label: "和井婆说话",
      on() {
        const t = CASE1.talk.mata, f = G.s1b.flags;
        if (!f.rebut) this.show(t.first);
        else if (!f.reveal) this.show(t.after);
        else if (!f.nailWin) this.show([{ who: "玛塔", t: "“井底有东西在往外拧。你听——它在等有人下去。”" }]);
        else this.show([{ who: "玛塔", t: "“井口静了。可它记住你了，孩子。”" }]);
      } },
    { id: "well", ax: 276, ay: 146, r: 30, mx: 284, my: 108,
      mark() { const f = G.s1b.flags; return f.reveal && !f.nailWin; },
      label() {
        const f = G.s1b.flags;
        if (f.nailWin) return "看泉眼";
        if (f.reveal) return "下井 · 井底有动静";
        return "下井 · 去泉眼井底";
      },
      on() {
        const f = G.s1b.flags;
        if (f.nailWin) {
          this.show([{ who: "", t: "井口安静下来了。冷光落回水面，一圈一圈地散开，像什么都没有发生过。" }]);
          return;
        }
        if (f.reveal) {
          this.cut("c1town:nail", () => G.goto("battle", { id: "nail" }));
          return;
        }
        this.cut("c1town:down", () => G.goto("c1well", {}));
      } },
  ],
  drawFx(c) {
    const f = G.s1b.flags;
    const boost = f.reveal && !f.nailWin ? 1.7 : f.nailWin ? 0.55 : 1;
    // 泉眼冷光（呼吸）；揭示后暴涨，钉怪伏诛后回落
    const a = (0.36 + 0.14 * Math.sin(this.t * 2.4)) * boost;
    glow(c, 283, 128, 54 * Math.min(1.3, boost), "#7fd8e4", Math.min(0.72, a));
    glow(c, 283, 130, 22, "#c8f6fc", Math.min(0.5, a * 0.55));
    // 芙蕾雅腰间的灯
    glow(c, 112, 140, 28, "#ffc06a", 0.34 + 0.06 * Math.sin(this.t * 3.1));
    // 驿站窗里漏出的暖光
    glow(c, 179, 84, 24, "#ffb85e", 0.18);
    glow(c, 188, 116, 20, "#ffb85e", 0.16);
    // 从井口往上飘的冷光颗粒
    const pc = f.reveal && !f.nailWin ? "rgba(176,240,250,0.68)" : "rgba(150,232,240,0.5)";
    for (let i = 0; i < 10; i++) {
      const x = 268 + ((i * 17 + this.t * (4 + (i % 3) * 3)) % 30);
      const y = 128 - ((i * 11 + this.t * (9 + (i % 4) * 2)) % 46);
      c.fillStyle = pc;
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 泉眼 · 井底（二下）
export const C1Well = Object.assign({}, Base1b, {
  place: "c1well",
  bgKey: "bgWell",
  bounds: { x0: 46, x1: 284, y0: 142, y1: 164 },
  spawn: { x: 70, y: 156 },
  enter(p = {}) {
    Base1b.enter.call(this, p);
    Snd.vault(true);
  },
  objs: [
    { id: "oldwell", ax: 98, ay: 150, r: 28, mx: 98, my: 86,
      label() { return G.s1b.ev.has("rub") ? "看旧井壁上的钉" : "拓下钉帽上的纹"; },
      mark() { return !G.s1b.ev.has("rub"); },
      on() {
        this.collectEv("rub", "钉帽上的纹在冷光里亮了一线。你没有再碰它——拓样已经在袖里了。");
      } },
    { id: "water", ax: 164, ay: 152, r: 28, mx: 164, my: 134,
      label() { return G.s1b.ev.has("water") ? "再看泉水" : "打一桶泉水看看"; },
      mark() { return !G.s1b.ev.has("water"); },
      on() {
        this.collectEv("water", "灰水在桶里晃了一下。水珠不往下淌，倒往桶里缩。");
      } },
    { id: "back", ax: 272, ay: 150, r: 26, mx: 281, my: 96, label: "攀绳而上 · 回地面",
      mark() { return G.s1b.ev.has("rub") && G.s1b.ev.has("water"); },
      on() {
        if (!(G.s1b.ev.has("rub") && G.s1b.ev.has("water"))) {
          this.show([{ who: "", t: "（钉纹还没拓，或者灰水还没打。总不能空着手上去。）" }]);
          return;
        }
        this.auto = null;
        Snd.back();
        G.goto("c1town", { after: "well" });
      } },
  ],
  drawFx(c) {
    const a = 0.26 + 0.07 * Math.sin(this.t * 5.2);
    glow(c, 205, 47, 50, "#ffb85e", a);
    glow(c, 98, 111, 32, "#7fd8e4", 0.2 + 0.08 * Math.sin(this.t * 2.2 + 1));
    glow(c, 162, 146, 62, "#7fd8e4", 0.08 + 0.03 * Math.sin(this.t * 1.6));
    for (let i = 0; i < 10; i++) {
      const x = (i * 47 + this.t * (4 + (i % 3) * 2)) % 320;
      const y = 96 + ((i * 23 + Math.sin(this.t * 1.4 + i) * 10) % 48);
      c.fillStyle = i % 2 ? "rgba(150,220,232,0.35)" : "rgba(255,220,150,0.3)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 第二节章末卡
function rule(c, y) {
  c.fillStyle = "rgba(42,36,48,0.42)"; c.fillRect(36, y, 248, 1);
  c.fillStyle = "rgba(42,36,48,0.15)"; c.fillRect(36, y + 2, 248, 1);
}

const endNav = new CardNav([
  { id: "next", label: "继续下一节 · 第三节", kind: "primary", run: () => {
    G.s1c = FRESH_S1C();
    G.goto("c1off", {});
  } },
  { id: "replay", label: "重走本节", kind: "ghost", run: () => {
    G.goto("c1town", { keep: true });
  } },
  { id: "cover", label: "回封面", kind: "ghost", run: () => {
    G.reset();
    Snd.ambient(false);
    G.goto("cover", {});
  } },
]);

export const Ending1b = {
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
    bigTxt(c, ENDING1B.big, 160, 2, INK, 2);
    rule(c, 29);
    const LX = 14, VX = 72;
    const RY = [32, 44, 56, 68, 80];
    const s = G.s1b;

    txt(c, "落点", LX, RY[0], INK3);
    txt(c, "灰泉镇 · 二更 · 镇公所灯下", VX, RY[0], INK);

    txt(c, "搜证", LX, RY[1], INK3);
    txt(c, "证物 " + s.ev.size + "/" + EV_TOTAL + " · 推证 " + s.derived.size + "/" + DER_TOTAL + " · 三轮驳斥", VX, RY[1], INK);

    txt(c, "对质", LX, RY[2], INK3);
    txt(c, "奥托认改字 · 存卷印落地", VX, RY[2], INK);

    txt(c, "钩子", LX, RY[3], INK3);
    txt(c, "禁魔钉 · 五条支流 · 学院地下共鸣", VX, RY[3], INK2);

    txt(c, "来客", LX, RY[4], INK3);
    txt(c, "世界之根 · 点名调查「迷途之雾」", VX, RY[4], INK2);

    rule(c, 95);
    const cl = wrap(c, ENDING1B.conclusion, 284).slice(0, 2);
    cl.forEach((ln, i) => txt(c, ln, 18, 98 + i * 12, RED));
    const y0 = 98 + cl.length * 12;
    txt(c, ENDING1B.closing, 18, y0, INK);
    txt(c, ENDING1B.next, 18, y0 + 13, INK3);
    endNav.draw(c);
  },
};
