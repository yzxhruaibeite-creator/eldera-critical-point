// 新序章「异界之魂」三处场景运行器：荒野 / 树洞 / 冒险者公会
// 逻辑 320×180；沿用探索模板（行走、观察点、NPC、Tab 手记往返、底栏提示、点击目标）。
import { S0 } from "./story0.js?v=145";
import { G } from "./state.js?v=145";
import { Snd } from "./audio.js?v=145";
import { IMG, drawNpc } from "./assets.js?v=145";
import { W, txt, glow, tri, Dialog, rgba, drawMote } from "./ui.js?v=145";

const BUBBLE = "rgba(10,8,20,0.72)";

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function topBar(ctx, place) {
  const p = S0.places[place];
  ctx.fillStyle = "rgba(8,6,18,0.76)";
  ctx.fillRect(0, 0, W, 30);
  ctx.fillStyle = "rgba(255,217,138,0.35)";
  ctx.fillRect(0, 30, W, 1);
  txt(ctx, p.name, 8, 2, "#ffe2a6");
  txt(ctx, p.sub, 312, 2, "#cbbde6", "right");
  txt(ctx, p.tag, 312, 15, "#8e80ae", "right");
}

function strip(ctx, text, right = "Tab 手记") {
  ctx.fillStyle = "rgba(8,6,18,0.82)";
  ctx.fillRect(0, 166, W, 14);
  ctx.fillStyle = "rgba(255,217,138,0.28)";
  ctx.fillRect(0, 166, W, 1);
  if (text) {
    txt(ctx, "[ E ] " + text, 8, 168, "#ffe2a6");
    txt(ctx, right, 312, 168, "#9c8dbb", "right");
  } else {
    txt(ctx, "WASD 行走 · E 交互 · Tab 手记 · P 帮助", 8, 168, "#9c8dbb");
  }
}

// 探索行走沿用战斗行动模组（heroBattle 的 32x32 帧）：
// 站立 idleA/idleB 呼吸；行走两帧交替 + 1px 弹跳；朝左时水平翻转。
export function drawHero(ctx, h) {
  const im = IMG.heroBattle;
  if (!im || !im.width) return;
  const fw = 32, fh = 32;
  let fi = 0, bob = 0;
  if (h.moving) {
    const k = Math.floor(h.animT / 0.13);
    fi = k % 2;
    bob = k % 2;
  } else {
    fi = Math.floor((h.idleT || 0) / 0.62) % 2;
  }
  const dx = Math.round(h.x - fw / 2);
  const dy = Math.round(h.y - 30) - bob;
  ctx.imageSmoothingEnabled = false;
  if (h.face === "left") {
    ctx.save();
    ctx.translate(dx + fw, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(im, fi * fw, 0, fw, fh, 0, dy, fw, fh);
    ctx.restore();
  } else {
    ctx.drawImage(im, fi * fw, 0, fw, fh, dx, dy, fw, fh);
  }
}

function drawLabel(ctx, x, y, s) {
  ctx.font = "12px 'Fusion Pixel 12', monospace";
  const w = Math.ceil(ctx.measureText(s).width) + 10;
  const bx = clamp(Math.round(x - w / 2), 3, W - w - 3);
  ctx.fillStyle = BUBBLE;
  ctx.fillRect(bx, Math.round(y - 12), w, 13);
  txt(ctx, s, bx + 5, Math.round(y - 11), "#e8dcff");
}

const Base = {
  place: "wild",
  bgKey: "bgWild",
  bounds: { x0: 24, x1: 300, y0: 126, y1: 170 },
  spawn: { x: 60, y: 154 },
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
    if (p.after) this.afterBattle(p.after);
    if (!G.s0.intro.has(this.place)) {
      G.s0.intro.add(this.place);
      this.show(S0.intro[this.place]);
    }
  },
  afterBattle() {},
  show(pages, onDone = null) {
    if (!pages || !pages.length) { if (onDone) onDone(); return; }
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone(); } });
  },
  cut(key, onDone = null) {
    this.show(S0.cut[key], onDone);
  },
  markSeen(id, label, total = 7) {
    if (G.s0.seen.has(id)) { this.show([{ who: "", t: S0.lookRepeat[id] || label }]); return false; }
    G.s0.seen.add(id);
    G.toastMsg("手记 · 观察 " + G.s0.seen.size + "/" + total, 2.6);
    return true;
  },
  markTalk(id, total = 3) {
    if (G.s0.talked.has(id)) return false;
    G.s0.talked.add(id);
    G.toastMsg("手记 · 对白 " + G.s0.talked.size + "/" + total, 2.6);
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
  // 点到某个目标的金色标记（返回最近的）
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
    // 已在目标旁：点它的标记或底部提示条都算交互
    if (this.near) {
      const o = this.near;
      if (Math.hypot(x - o.mx, y - o.my) < 22 || y > 166) { this.interact(); return; }
    }
    // 点任意目标的金色标记：自动走过去交互
    const hit = this.findAt(x, y);
    if (hit) { this.auto = { id: hit.id, t: 0 }; Snd.ok(); return; }
    // 点地面：走过去
    if (y > 108 && y < 166) {
      this.auto = { x: clamp(x, this.bounds.x0, this.bounds.x1), y: clamp(y, this.bounds.y0, this.bounds.y1), t: 0 };
    }
  },
  drawFx() {},
  draw() {
    ctxDrawBg(this.bgKey);
    this.drawFx();
    for (const n of this.npcs) {
      if (n.hidden && n.hidden()) continue;
      if (n.img) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(IMG[n.img], 0, 0, 16, 28, Math.round(n.x - 8), Math.round(n.y - 27), 16, 28);
      } else drawNpc(ctx, n.idx, n.x, n.y);
      if (n.label) drawLabel(ctx, n.x, n.y - 31, n.label);
    }
    drawHero(ctx, this.h);
    for (const o of this.activeObjs()) {
      if (!o.mark) continue;
      const bob = Math.sin(this.t * 4 + o.mx) * 1.6;
      glow(ctx, o.mx, o.my + bob, 9, "#ffd98a", 0.22);
      tri(ctx, o.mx, o.my + bob, "down", 4.2, "#ffe2a6");
    }
    topBar(ctx, this.place);
    const n = this.near;
    strip(ctx, n ? (typeof n.label === "function" ? n.label.call(this) : n.label) : "");
    if (this.dlg && this.dlg.open) this.dlg.draw(ctx);
  },
};

function ctxDrawBg(key) {
  const im = IMG[key];
  if (im && im.width) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, 0, 0);
  }
}
let ctx = null;

export function bindDrawContext(c) { ctx = c; }

// ------------------------------------------------------------------ 荒野
export const Wild = Object.assign({}, Base, {
  place: "wild",
  bgKey: "bgWild",
  bounds: { x0: 24, x1: 300, y0: 126, y1: 170 },
  spawn: { x: 62, y: 154 },
  enter(p = {}) {
    Base.enter.call(this, p);
    if (p.after === "pack") { this.h.x = 132; this.h.y = 140; this.h.face = "right"; this.h.auto = null; }
    Snd.vault(true);
  },
  afterBattle(id) {
    if (id === "pack") {
      G.flags.lured = true;
      if (!G.s0.cleared.has("pack")) G.s0.cleared.add("pack");
      G.toastMsg("大半魔物已引开 · 靠近头狼净化", 3.6);
    }
  },
  objs: [
    { id: "wagon", ax: 168, ay: 132, r: 30, mx: 168, my: 112, label: "查看翻倒的商车", mark: true,
      on() {
        if (this.markSeen("wild:wagon", "翻倒的商车")) this.show(S0.look["wild:wagon"]);
      } },
    { id: "pattern", ax: 232, ay: 150, r: 32, mx: 232, my: 124, label: "屏息观察魔物规律", mark: true,
      on() {
        const first = this.markSeen("wild:pattern", "魔物行动规律");
        if (first) {
          G.flags.feigned = true;
          this.show(S0.look["wild:pattern"], () => this.cut("wild:feign"));
        } else this.show([{ who: "", t: S0.lookRepeat["wild:pattern"] }]);
      } },
    { id: "terrain", ax: 48, ay: 132, r: 34, mx: 48, my: 112,
      label() { return G.flags.feigned ? "掷石引开魔物" : "查看背风坡与窄沟"; },
      mark: true,
      on() {
        if (!G.flags.feigned) {
          if (!G.s0.seen.has("wild:terrain")) {
            this.markSeen("wild:terrain", "背风坡与窄沟");
            this.show(S0.look["wild:terrain"]);
          } else this.show([{ who: "", t: S0.lookRepeat["wild:terrain"] }]);
          return;
        }
        if (!G.s0.seen.has("wild:terrain")) this.markSeen("wild:terrain", "背风坡与窄沟");
        if (G.flags.lured) {
          this.show([{ who: "", t: "碎石已经滚进沟壑。大半魔物被引开了，头狼就在右边。" }]);
          return;
        }
        this.cut("wild:lure", () => G.goto("battle", { id: "pack" }));
      } },
    { id: "wolf", ax: 270, ay: 132, r: 32, mx: 268, my: 104,
      label() { return G.flags.lured ? "净化魔化头狼" : "紫雾里的头狼（还够不到）"; },
      mark: true,
      on() {
        if (!G.flags.lured) { this.show(S0.hint["wild:purify"]); return; }
        if (G.s0.cleared.has("wolf")) { this.show([{ who: "", t: "头狼伏在泥里，胸口的紫焰已经散了。它抬眼看了一下你，慢慢阖上眼。" }]); return; }
        this.cut("wild:purify", () => G.goto("battle", { id: "wolf" }));
      } },
  ],
  drawFx() {
    // 紫雾呼吸 + 孢子浮尘
    const a = 0.12 + 0.08 * Math.sin(this.t * 2.4);
    glow(ctx, 254, 122, 44, "#b75be0", a);
    glow(ctx, 206, 130, 24, "#8f4ac0", a * 0.8);
    for (let i = 0; i < 8; i++) {
      const x = (i * 41 + this.t * (3 + (i % 3)) ) % 320;
      const y = 128 + ((i * 17 + Math.sin(this.t * 1.3 + i) * 8) % 44);
      ctx.fillStyle = i % 2 ? "rgba(184,120,240,0.45)" : "rgba(155,224,168,0.4)";
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  },
});

// ------------------------------------------------------------------ 树洞
export const Hollow = Object.assign({}, Base, {
  place: "hollow",
  bgKey: "bgHollow",
  bounds: { x0: 44, x1: 276, y0: 136, y1: 162 },
  spawn: { x: 112, y: 152 },
  npcs: [{ img: "npcFreya", x: 186, y: 152, label: "芙蕾雅 · 烬边守灯者" }],
  enter(p = {}) {
    Base.enter.call(this, p);
    Snd.vault(true);
    G.flags.purified = true;
    if (p.after === "wolf") G.toastMsg("净化了头狼 · 力竭倒下", 3.2);
  },
  objs: [
    { id: "freya", ax: 186, ay: 152, r: 28, mx: 186, my: 124, label: "和芙蕾雅说话", mark: false,
      on() {
        const t = S0.talk["hollow:freya"];
        if (!G.s0.talked.has("hollow:freya")) {
          this.markTalk("hollow:freya");
          G.flags.freyaIntro = true;
          this.show(t.first, () => G.toastMsg("同行者 · 芙蕾雅加入", 3.0));
        } else this.show([{ who: "", t: t.repeat }]);
      } },
    { id: "lamp", ax: 162, ay: 142, r: 24, mx: 162, my: 112, label: "看那盏小铜灯", mark: true,
      on() {
        if (this.markSeen("hollow:lamp", "一夜灯油钱")) this.show(S0.look["hollow:lamp"]);
      } },
    { id: "go", ax: 62, ay: 150, r: 28, mx: 62, my: 126, label: "守到天亮 · 下山去公会", mark: true,
      on() {
        if (!G.s0.talked.has("hollow:freya")) { this.show(S0.hint["hollow:go"]); return; }
        if (!G.s0.seen.has("hollow:lamp")) this.markSeen("hollow:lamp", "一夜灯油钱");
        if (G.flags.resonance) return;
        G.flags.resonance = true;
        this.cut("hollow:resonance", () => {
          G.flags.rescue = true;
          this.cut("hollow:rescue", () => G.goto("guild", {}));
        });
      } },
  ],
  drawFx() {
    glow(ctx, 163, 120, 52, "#ffc06a", 0.16 + 0.05 * Math.sin(this.t * 3.1));
    glow(ctx, 52, 68, 34, "#4a68a8", 0.10);
  },
});

// ------------------------------------------------------------------ 冒险者公会
export const Guild = Object.assign({}, Base, {
  place: "guild",
  bgKey: "bgGuild",
  bounds: { x0: 28, x1: 292, y0: 136, y1: 164 },
  spawn: { x: 76, y: 154 },
  npcs: [
    { img: "npcFreya", x: 120, y: 152, label: "芙蕾雅" },
    { idx: 0, x: 176, y: 142, label: "公会办事员" },
  ],
  enter(p = {}) {
    Base.enter.call(this, p);
    Snd.office(true);
    G.flags.hollowNight = true;
  },
  objs: [
    { id: "board", ax: 62, ay: 140, r: 30, mx: 62, my: 106, label: "看委托板", mark: true,
      on() {
        if (this.markSeen("guild:board", "荒野异常委托")) this.show(S0.look["guild:board"]);
      } },
    { id: "crystal", ax: 256, ay: 140, r: 30, mx: 256, my: 96, label: "看灵魂波长水晶", mark: true,
      on() {
        if (this.markSeen("guild:crystal", "S 级观察对象")) this.show(S0.look["guild:crystal"]);
      } },
    { id: "freya", ax: 120, ay: 152, r: 24, mx: 120, my: 122, label: "与芙蕾雅对好说辞", mark: false,
      on() {
        const t = S0.talk["guild:freya"];
        if (!G.s0.talked.has("guild:freya")) {
          this.markTalk("guild:freya");
          this.show(t.first);
        } else this.show([{ who: "", t: t.repeat }]);
      } },
    { id: "clerk", ax: 176, ay: 142, r: 30, mx: 176, my: 116,
      label() { return G.flags.registered ? "与办事员再确认登记" : "登记 · 检测灵魂波长"; },
      mark: true,
      on() {
        if (!G.s0.talked.has("guild:freya")) { this.show(S0.hint["guild:register"]); return; }
        if (!G.s0.talked.has("guild:clerk")) {
          this.markTalk("guild:clerk");
          this.show(S0.talk["guild:clerk"].first, () => this.show([{ who: "", t: "（登记簿合上。等一等——水晶又亮了。）" }]));
          return;
        }
        if (G.flags.registered) {
          this.show([{ who: "办事员", t: "“S 级观察对象 · 引导者芙蕾雅。已经记在册上了。”" }]);
          return;
        }
        G.flags.registered = true;
        this.cut("guild:register", () => {
          G.flags.hooks = true;
          G.goto("ending", {});
        });
      } },
  ],
  drawFx() {
    glow(ctx, 256, 62, 40, "#6fc8e8", 0.18 + 0.07 * Math.sin(this.t * 2.6));
    for (const lx of [70, 160, 250]) glow(ctx, lx, 20, 22, "#ffb95e", 0.14);
  },
});
