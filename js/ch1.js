// 第一章「第一份委托 · 灰泉镇」场景运行器：咨询所 / 灰泉镇 / 泉眼井底 / 章末卡
// 沿用序章探索模板（行走、观察点、NPC、Tab 手记往返、底栏提示、点击目标自动走过去）。
import { S1, ENDING1, JOURNAL1 } from "./story1.js?v=145";
import { G, FRESH_S1B } from "./state.js?v=145";
import { Snd } from "./audio.js?v=145";
import { IMG, drawNpc } from "./assets.js?v=145";
import { W, H, INK, INK2, INK3, RED, txt, wrap, bigTxt, glow, tri, Dialog, rgba } from "./ui.js?v=145";
import { drawHero } from "./ch0.js?v=145";
import { CardNav } from "./endnav.js?v=145";

const BUBBLE = "rgba(10,8,20,0.72)";
const TOTAL_OBS = JOURNAL1.records.length;   // 8
const TOTAL_TALK = 7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function topBar(c, place, tagText) {
  const p = S1.places[place];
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

const Base = {
  place: "office",
  bgKey: "office",
  bounds: { x0: 32, x1: 290, y0: 132, y1: 166 },
  spawn: { x: 140, y: 156 },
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
    if (p.after) this.afterEnter(p.after, p);
    if (!G.s1.intro.has(this.place)) {
      G.s1.intro.add(this.place);
      this.show(S1.intro[this.place]);
    }
  },
  afterEnter() {},
  show(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone(); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone(); } });
  },
  cut(key, onDone = null) { this.show(S1.cut[key], onDone); },
  lookAt(id, label) {
    if (this.markSeen(id, label)) this.show(S1.look[id]);
    else this.show([{ who: "", t: S1.lookRepeat[id] || "……" }]);
  },
  markSeen(id, label) {
    if (G.s1.seen.has(id)) return false;
    G.s1.seen.add(id);
    G.toastMsg("手记 · 观察 " + G.s1.seen.size + "/" + TOTAL_OBS, 2.6);
    return true;
  },
  markTalk(id) {
    if (G.s1.talked.has(id)) return false;
    G.s1.talked.add(id);
    G.toastMsg("手记 · 对白 " + G.s1.talked.size + "/" + TOTAL_TALK, 2.6);
    return true;
  },
  activeObjs() {
    return this.objs.filter((o) => !o.hidden || !o.hidden());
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
      // 只在靠近时显示 NPC 名牌，避免小镇人多时叠在一起
      if (n.label && this.near && this.near.nid === n.id) drawLabel(c, n.x, n.y - 31, n.label);
    }
    drawHero(c, this.h);
    for (const o of this.activeObjs()) {
      if (!o.mark) continue;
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

// ------------------------------------------------------------------ 出发：异世界人咨询所
export const Office = Object.assign({}, Base, {
  place: "office",
  bgKey: "office",
  bounds: { x0: 30, x1: 292, y0: 132, y1: 168 },
  spawn: { x: 142, y: 156 },
  enter(p = {}) {
    Base.enter.call(this, p);
    Snd.office(true);
  },
  npcs: [
    { id: "freya", img: "npcFreya", x: 142, y: 156, label: "芙蕾雅 · 烬边守灯者" },
  ],
  objs: [
    { id: "gate", ax: 46, ay: 152, r: 30, mx: 30, my: 116, label: "出发 · 去灰泉镇", mark: true,
      on() {
        const ok = G.s1.flags.freyaReady && G.s1.flags.recommended;
        if (!ok) { this.show(S1.hint["office:go"]); return; }
        Snd.paper();
        this.cut("office:go", () => G.goto("town", {}));
      } },
    { id: "notice", ax: 164, ay: 132, r: 32, mx: 164, my: 66, label: "看墙上的《须知》", mark: true,
      on() { this.lookAt("office:notice", "须知第十一条"); } },
    { id: "freya", nid: "freya", ax: 142, ay: 154, r: 24, mx: 142, my: 140, label: "和芙蕾雅说话",
      on() {
        const t = S1.talk["office:freya"];
        if (!G.s1.talked.has("office:freya")) {
          G.s1.flags.freyaReady = true;
          this.markTalk("office:freya");
          this.show(t.first);
        } else this.show([{ who: "", t: t.repeat }]);
      } },
    { id: "desk", ax: 246, ay: 148, r: 36, mx: 250, my: 108, label: "看柜台上的安置文书", mark: true,
      on() {
        G.s1.flags.recommended = true;
        this.lookAt("office:desk", "原籍安置文书");
      } },
  ],
  drawFx(c) {
    // 窗格透进来的晨光里浮着细尘
    for (let i = 0; i < 8; i++) {
      const x = 96 + ((i * 37 + this.t * (5 + (i % 3) * 2)) % 110);
      const y = 34 + ((i * 19 + Math.sin(this.t + i) * 6) % 70);
      c.fillStyle = "rgba(255,236,190,0.28)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    glow(c, 286, 100, 28, "#ffc46a", 0.16 + 0.04 * Math.sin(this.t * 2.4));
  },
});

// ------------------------------------------------------------------ 灰泉镇
export const Town = Object.assign({}, Base, {
  place: "town",
  bgKey: "bgTown",
  bounds: { x0: 24, x1: 300, y0: 140, y1: 168 },
  spawn: { x: 46, y: 164 },
  enter(p = {}) {
    Base.enter.call(this, p);
    Snd.office(true);
  },
  tagText() {
    if (G.s1.phase === "day") return "阴 · 将晚";
    if (G.s1.phase === "night") return "夜 · 泉中冷光";
    return G.s1.flags.letter ? "天明 · 协查函到" : "深夜 · 署名之前";
  },
  afterEnter(after) {
    if (after === "well") {
      G.s1.phase = "late";
      G.s1.flags.backFromWell = true;
      this.h.x = 268; this.h.y = 150; this.h.face = "left";
      this.cut("town:back", () => {
        if (!G.s1.flags.sawStar) {
          G.s1.flags.sawStar = true;
          G.toastMsg("手记 · 新增钩子：会看星星的人", 3.0);
        }
      });
    } else if (after === "end") {
      this.h.x = 92; this.h.y = 142; this.h.face = "right"; this.h.moving = false;
    }
  },
  npcs: [
    { id: "hagen", img: "npcHagen", x: 68, y: 152, label: "哈根 · 老猎人" },
    { id: "freya", img: "npcFreya", x: 112, y: 154, label: "芙蕾雅 · 烬边守灯者" },
    { id: "otto", img: "npcOtto", x: 142, y: 150, label: "奥托 · 镇公所文书代办" },
    { id: "marg", img: "npcMarg", x: 188, y: 150, label: "玛格 · 驿站掌柜" },
    { id: "tim", img: "npcTim", x: 222, y: 152, label: "提姆 · 药铺药童" },
    { id: "mata", img: "npcMata", x: 252, y: 150, label: "井婆 · 玛塔" },
  ],
  objs: [
    { id: "stone", ax: 30, ay: 140, r: 24, mx: 31, my: 100, label: "看旧界碑", mark: true,
      on() { this.lookAt("town:stone", "被凿改的界碑"); } },
    { id: "board", ax: 90, ay: 140, r: 28, mx: 90, my: 102, mark: true,
      label() {
        return (G.s1.phase === "late" && !G.s1.flags.published) ? "把《勘查纪要》贴在委托单旁" : "看公告栏";
      },
      on() {
        if (G.s1.phase === "late" && !G.s1.flags.published) {
          G.s1.flags.published = true;
          Snd.paper();
          this.cut("town:post", () => {
            this.markSeen("town:post", "署名《勘查纪要》");
            this.cut("town:torn", () => {
              G.s1.flags.pageTorn = true;
              Snd.paper();
              this.cut("town:letter", () => {
                G.s1.flags.letter = true;
                Snd.stamp();
                G.goto("ch1end", {});
              });
            });
          });
          return;
        }
        if (G.s1.flags.pageTorn && G.s1.phase === "late") {
          this.show([{ who: "", t: "公告栏上只剩那张「疑有魔物盘踞」的委托单。你贴的《勘查纪要》只剩一枚图钉，钉眼被扯出一道毛边。" }]);
          return;
        }
        this.lookAt("town:board", "现版委托单");
      } },
    { id: "hagen", nid: "hagen", ax: 68, ay: 152, r: 24, mx: 68, my: 140, label: "和哈根说话",
      on() {
        const t = S1.talk["town:hagen"];
        if (!G.s1.talked.has("town:hagen")) {
          G.s1.flags.hagenSaid = true;
          this.markTalk("town:hagen");
          this.show(t.first);
        } else this.show([{ who: "", t: t.repeat }]);
      } },
    { id: "freya", nid: "freya", ax: 112, ay: 154, r: 22, mx: 112, my: 142, label: "和芙蕾雅说话",
      on() {
        const t = S1.talk["town:freya"];
        if (!G.s1.talked.has("town:freya")) {
          this.markTalk("town:freya");
          this.show(t.first);
        } else {
          const line = G.s1.phase === "late" ? t.late : G.s1.phase === "night" ? t.night : t.repeat;
          this.show([{ who: "", t: line }]);
        }
      } },
    { id: "otto", nid: "otto", ax: 142, ay: 150, r: 25, mx: 142, my: 136, label: "和奥托说话",
      on() {
        const t = S1.talk["town:otto"];
        if (G.s1.phase === "day") {
          if (!G.s1.talked.has("town:otto")) {
            G.s1.flags.refused = true;
            this.markTalk("town:otto");
            this.show(t.first, () => G.toastMsg("没签《委托回执》· 先看看泉", 3.0));
          } else this.show([{ who: "", t: t.repeat }]);
        } else {
          this.show([{ who: "", t: G.s1.flags.letter ? t.repeat : t.night }]);
        }
      } },
    { id: "marg", nid: "marg", ax: 188, ay: 150, r: 25, mx: 188, my: 137, label: "和玛格说话",
      on() {
        const t = S1.talk["town:marg"];
        if (!G.s1.talked.has("town:marg")) {
          G.s1.flags.margGossip = true;
          this.markTalk("town:marg");
          this.show(t.first, () => G.toastMsg("账本添了一笔 · 账我赊", 2.8));
        } else this.show([{ who: "", t: t.repeat }]);
      } },
    { id: "tim", nid: "tim", ax: 222, ay: 152, r: 24, mx: 222, my: 139, label: "和提姆说话",
      on() {
        const t = S1.talk["town:tim"];
        if (!G.s1.talked.has("town:tim")) {
          G.s1.flags.timSaw = true;
          this.markTalk("town:tim");
          this.show(t.first);
        } else this.show([{ who: "", t: t.repeat }]);
      } },
    { id: "mata", nid: "mata", ax: 250, ay: 150, r: 25, mx: 250, my: 136, label: "和井婆说话",
      on() {
        const t = S1.talk["town:mata"];
        if (G.s1.phase === "day") {
          if (!G.s1.flags.mataDay) {
            G.s1.flags.mataDay = true;
            this.show(t.dayFirst);
          } else this.show([{ who: "", t: t.repeatDay }]);
          return;
        }
        if (!G.s1.talked.has("town:mata")) {
          G.s1.flags.mataPermit = true;
          this.markTalk("town:mata");
          this.show(t.nightFirst, () => G.toastMsg("井婆点头了 · 可以下井", 3.0));
        } else this.show([{ who: "", t: t.repeatNight }]);
      } },
    { id: "well", ax: 276, ay: 146, r: 30, mx: 284, my: 108, mark: true,
      label() {
        const ph = G.s1.phase;
        if (ph === "late") return "看泉眼";
        if (ph === "night") return G.s1.flags.mataPermit ? "下井 · 去泉眼井底" : "看泉眼（井婆守着）";
        return "看泉眼";
      },
      on() {
        const ph = G.s1.phase;
        if (ph === "day") { this.lookAt("town:well", "灰泉井栏"); return; }
        if (ph === "night") {
          if (!G.s1.flags.mataPermit) { this.show(S1.hint["town:well"]); return; }
          this.cut("town:down", () => {
            G.s1.flags.downWell = true;
            G.goto("well", {});
          });
          return;
        }
        this.show([{ who: "", t: "井口还敞着，井绳垂在水面上。该写的，都写在纸上了。" }]);
      } },
  ],
  maybeNight() {
    if (G.s1.phase !== "day" || G.s1.flags.night) return;
    if (this.dlg && this.dlg.open) return;
    const s = G.s1, f = G.s1.flags;
    if (!(s.seen.has("town:board") && s.seen.has("town:stone") &&
          s.talked.has("town:otto") && s.talked.has("town:hagen") && s.talked.has("town:tim"))) return;
    f.night = true;
    G.s1.phase = "night";
    Snd.back();
    this.cut("town:night", () => G.toastMsg("天黑了 · 井婆在井边等人", 3.2));
  },
  update(dt) {
    Base.update.call(this, dt);
    if (this.place === "town") this.maybeNight();
  },
  drawFx(c) {
    const ph = G.s1.phase;
    if (ph === "day") {
      // 将晚的风里飘着些苇絮
      for (let i = 0; i < 7; i++) {
        const x = (i * 53 + this.t * (3 + (i % 3) * 2)) % 320;
        const y = 54 + (i * 17) % 46 + Math.sin(this.t * 0.9 + i) * 3;
        c.fillStyle = "rgba(226,226,220,0.2)";
        c.fillRect(Math.round(x), Math.round(y), 2, 1);
      }
      return;
    }
    // 夜：压暗背景（精灵随后绘制，不受影响）
    c.fillStyle = "rgba(8,12,34,0.55)";
    c.fillRect(0, 0, W, H);
    // 泉眼冷光（呼吸）
    const a = 0.34 + 0.14 * Math.sin(this.t * 2.4);
    glow(c, 283, 126, 52, "#7fd8e4", a);
    glow(c, 283, 128, 22, "#c8f6fc", a * 0.55);
    // 芙蕾雅腰间的灯
    glow(c, 112, 140, 28, "#ffc06a", 0.34 + 0.06 * Math.sin(this.t * 3.1));
    // 驿站窗里漏出的暖光
    glow(c, 179, 84, 24, "#ffb85e", 0.18);
    glow(c, 188, 116, 20, "#ffb85e", 0.16);
    // 从井口往上飘的冷光颗粒
    for (let i = 0; i < 10; i++) {
      const x = 268 + ((i * 17 + this.t * (4 + (i % 3) * 3)) % 30);
      const y = 128 - ((i * 11 + this.t * (9 + (i % 4) * 2)) % 46);
      c.fillStyle = "rgba(150,232,240,0.5)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    if (ph === "late") {
      // 后半夜：冷光弱下去，只剩驿站一盏灯
      c.fillStyle = "rgba(6,8,22,0.32)";
      c.fillRect(0, 0, W, H);
      glow(c, 186, 124, 34, "#ffb85e", 0.3 + 0.05 * Math.sin(this.t * 3));
    }
  },
});

// ------------------------------------------------------------------ 泉眼 · 井底
export const Well = Object.assign({}, Base, {
  place: "well",
  bgKey: "bgWell",
  bounds: { x0: 46, x1: 284, y0: 142, y1: 164 },
  spawn: { x: 70, y: 156 },
  enter(p = {}) {
    Base.enter.call(this, p);
    Snd.vault(true);
  },
  objs: [
    { id: "oldwell", ax: 98, ay: 150, r: 28, mx: 98, my: 86, label: "看旧井壁上的钉", mark: true,
      on() { this.lookAt("well:nail", "旧井壁上的钉"); } },
    { id: "water", ax: 164, ay: 152, r: 28, mx: 164, my: 134, label: "看泉水", mark: true,
      on() { this.lookAt("well:water", "泉里没有魔气"); } },
    { id: "back", ax: 272, ay: 150, r: 26, mx: 281, my: 96, label: "攀绳而上 · 回地面", mark: true,
      on() {
        if (!(G.s1.seen.has("well:water") && G.s1.seen.has("well:nail"))) {
          this.show(S1.hint["well:back"]);
          return;
        }
        this.auto = null;
        Snd.back();
        G.goto("town", { after: "well" });
      } },
  ],
  drawFx(c) {
    // 灯焰摇曳 + 钉上冷光呼吸 + 水面冷雾
    const a = 0.26 + 0.07 * Math.sin(this.t * 5.2);
    glow(c, 205, 47, 50, "#ffb85e", a);
    glow(c, 98, 111, 30, "#7fd8e4", 0.14 + 0.07 * Math.sin(this.t * 2.2 + 1));
    glow(c, 162, 146, 62, "#7fd8e4", 0.07 + 0.03 * Math.sin(this.t * 1.6));
    for (let i = 0; i < 10; i++) {
      const x = (i * 47 + this.t * (4 + (i % 3) * 2)) % 320;
      const y = 96 + ((i * 23 + Math.sin(this.t * 1.4 + i) * 10) % 48);
      c.fillStyle = i % 2 ? "rgba(150,220,232,0.35)" : "rgba(255,220,150,0.3)";
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 第一章章末卡
function rule(c, y) {
  c.fillStyle = "rgba(42,36,48,0.42)"; c.fillRect(36, y, 248, 1);
  c.fillStyle = "rgba(42,36,48,0.15)"; c.fillRect(36, y + 2, 248, 1);
}

const endNav = new CardNav([
  { id: "next", label: "继续下一节 · 第二节", kind: "primary", run: () => {
    G.s1b = FRESH_S1B();
    G.goto("c1town", {});
  } },
  { id: "cover", label: "回封面", kind: "ghost", run: () => {
    G.reset();
    Snd.ambient(false);
    G.goto("cover", {});
  } },
]);

export const Ending1 = {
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
    bigTxt(c, ENDING1.big, 160, 2, INK, 2);
    rule(c, 29);
    const LX = 14, VX = 72;
    const RY = [32, 46, 60, 74, 88];
    const s = G.s1;

    txt(c, "落点", LX, RY[0], INK3);
    txt(c, "灰泉镇 · 镇务协理（原籍安置）", VX, RY[0], INK);

    txt(c, "勘查", LX, RY[1], INK3);
    txt(c, "泉里没有魔物，只有一枚带纹的钉", VX, RY[1], INK);

    txt(c, "署名", LX, RY[2], INK3);
    txt(c, "《勘查纪要》· 副页被撕 · 协查函到", VX, RY[2], INK);

    txt(c, "手记", LX, RY[3], INK3);
    txt(c, "观察 " + s.seen.size + "/" + JOURNAL1.records.length + " · 对白 " + s.talked.size + "/" + TOTAL_TALK + " · 同行 芙蕾雅",
      VX, RY[3], INK2);

    txt(c, "钩子", LX, RY[4], INK3);
    txt(c, "异世界人特别行动队 ·「会看星星的」", VX, RY[4], INK2);

    rule(c, 103);
    txt(c, ENDING1.conclusion, 18, 106, RED);
    txt(c, ENDING1.closing, 18, 121, INK);
    txt(c, ENDING1.next, 18, 136, INK3);
    endNav.draw(c);
  },
};
