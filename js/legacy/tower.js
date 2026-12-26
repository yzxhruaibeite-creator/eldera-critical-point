// 千塔之城 · 警钟楼（夜）：四处调查点，取证结果随亲和而变
import { AFF, TOWER_POINTS, TOWER_RESULTS, TOWER_INTRO, GRADE } from "./data.js";
import { BELL_EVENT } from "./story.js";
import { W, txt, rgba, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG, drawNpc } from "./assets.js";

const XMIN = 30, XMAX = 300, YMIN = 140, YMAX = 170;
const OBJS = [
  { id: "exit", ax: 32, ay: 150, r: 26, mx: 24, my: 110, label: "回青石街" },
  { id: "grate", ax: 68, ay: 156, r: 20, mx: 72, my: 150, label: "查看地上铁栅" },
  { id: "plinth", ax: 102, ay: 142, r: 22, mx: 112, my: 116, label: "查看碑座" },
  { id: "bell", ax: 146, ay: 142, r: 20, mx: 156, my: 148, label: "查看巨钟与钟绳" },
  { id: "room", ax: 240, ay: 143, r: 28, mx: 244, my: 100, label: "值夜房 · 补录" },
];
// 值夜执事开了栅之后，铁栅处的交互改为下石阶
const DOWN_OBJ = { id: "down", ax: 68, ay: 156, r: 22, mx: 72, my: 150, label: "下到钟下室（铁栅下的石阶）" };
const objList = () => (G.flags.vaultOpen ? OBJS.map((o) => (o.id === "grate" ? DOWN_OBJ : o)) : OBJS);

export const Tower = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    this.autodlg = !!p.dialog;
    this.autoT = 0.4;
    this.introPending = false;
    if (!G.flags.towerIntro && !p.dialog) {
      this.introPending = true;
      this.autoT = 0.5;
    }
    if (!p.keep || !this.h) {
      this.h = { x: 52, y: 152, dir: "right", frame: 0, animT: 0 };
      if (p.near) {
        const o = OBJS.find((o) => o.id === p.near);
        if (o) { this.h.x = o.ax; this.h.y = Math.min(YMAX, Math.max(YMIN, o.ay)); }
      }
    }
    if (p.after === "spore") {
      // 影蕈孢子打退之后：值夜执事把栅打开了
      G.flags.vaultOpen = true;
      this.h.x = 70; this.h.y = 156; this.h.dir = "down";
      this.h.frame = 0; this.h.animT = 0;
      G.toastMsg("铁栅开了。石阶往下，通到钟下室。", 4.2);
      Snd.knock();
    }
    this.mx = this.h.x - 10;
    this.my = this.h.y - 24;
    // 光束里的浮尘
    this.dust = Array.from({ length: 14 }, () => ({
      x: 46 + Math.random() * 92, y: 74 + Math.random() * 80,
      vx: 3 + Math.random() * 5, vy: 4 + Math.random() * 5,
      p: Math.random() * 6.28,
    }));
    Snd.ambient(false);
    Snd.tower(true);
    if (this.autodlg) {
      this.autodlg = false;
      this.near = this.findNear();
      this.interact();
    }
  },

  findNear() {
    let best = null, bd = 1e9;
    for (const o of objList()) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.15);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    return best;
  },

  grantClue(id, out) {
    if (G.clues.has(id)) return;
    G.clues.set(id, { name: out.name, grade: out.grade, rec: out.rec });
    const pt = TOWER_POINTS.find((x) => x.id === id);
    Snd.stamp();
    Snd.paper();
    G.toastMsg("取证入库 · " + (pt ? pt.short : id) + " · " + GRADE[out.grade]);
    // 四证齐全：巨钟自己应了半声（只触发一次）
    if (G.clues.size >= TOWER_POINTS.length && !G.flags.bellSeen && !G.flags.vaultOpen && !this.later) {
      this.later = { t: 0.8, fn: () => this.bellEvent() };
    }
  },

  bellEvent() {
    G.flags.bellSeen = true;
    if (G.night < 2) {
      G.night = 2;
      G.toastMsg("时移 · 二更", 2.6);
    }
    Snd.knock();
    this.dlg = new Dialog(BELL_EVENT, {
      onPage: (i) => { if (i === 1) Snd.knock(); else if (i === 2 || i === 3) Snd.bellHalf(); },
      onDone: () => { this.dlg = null; G.goto("confront", { id: "warden" }); },
    });
  },

  interact() {
    const n = this.near;
    if (!n || (this.dlg && this.dlg.open)) return;
    Snd.ok();
    if (n.id === "exit") { G.goto("city", { near: "gate" }); return; }
    if (n.id === "down") { G.goto("vault", {}); return; }
    const a = AFF[G.chosen] || AFF[0];
    const res = TOWER_RESULTS[n.id];
    const out = (res.byAff && res.byAff[a.s]) || res.base;
    this.dlg = new Dialog(out.lines.map((t) => ({ who: "", t })), {
      onDone: () => this.grantClue(n.id, out),
    });
  },

  update(dt) {
    this.t += dt;
    const h = this.h;

    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.p += dt * 1.6;
      if (d.y > 158 || d.x > 156) { d.x = 40 + Math.random() * 80; d.y = 70 + Math.random() * 40; }
    }

    if (this.later) {
      this.later.t -= dt;
      if (this.later.t <= 0) { const fn = this.later.fn; this.later = null; fn(); return; }
    }

    if (this.introPending) {
      this.autoT -= dt;
      if (this.autoT <= 0) {
        this.introPending = false;
        this.dlg = new Dialog(TOWER_INTRO, {
          onDone: () => {
            G.flags.towerIntro = true;
            G.toastMsg("四处看一遍：碑座 · 值夜房 · 巨钟 · 铁栅", 3.8);
          },
        });
        return;
      }
    }

    if (this.dlg && this.dlg.open) {
      this.dlg.update(dt);
      h.frame = 0;
      h.animT = 0;
      return;
    }
    if (this.dlg && !this.dlg.open) this.dlg = null;

    let dx = 0, dy = 0;
    if (G.held.has("ArrowLeft") || G.held.has("KeyA")) dx -= 1;
    if (G.held.has("ArrowRight") || G.held.has("KeyD")) dx += 1;
    if (G.held.has("ArrowUp") || G.held.has("KeyW")) dy -= 1;
    if (G.held.has("ArrowDown") || G.held.has("KeyS")) dy += 1;
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
    const moving = dx !== 0 || dy !== 0;
    if (moving) {
      h.x = Math.max(XMIN, Math.min(XMAX, h.x + dx * 54 * dt));
      h.y = Math.max(YMIN, Math.min(YMAX, h.y + dy * 34 * dt));
      if (Math.abs(dx) > Math.abs(dy) * 0.85) h.dir = dx > 0 ? "right" : "left";
      else h.dir = dy > 0 ? "down" : "up";
      h.animT += dt;
      h.frame = [0, 1, 0, 2][Math.floor(h.animT / 0.12) % 4];
    } else {
      h.animT = 0;
      h.frame = 0;
    }
    this.near = this.findNear();

    const ox = h.dir === "right" ? -10 : h.dir === "left" ? 10 : 8;
    const oy = h.dir === "up" ? -27 : -23;
    const tx = h.x + ox, ty = h.y + oy + Math.sin(this.t * 2.6) * 1.6;
    const k = 1 - Math.exp(-dt * 7);
    this.mx += (tx - this.mx) * k;
    this.my += (ty - this.my) * k;
  },

  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (k === "enter" || k === "e") { if (this.near) this.interact(); return; }
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "tower" }); }
  },

  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (type === "down" && this.near) {
      const d = Math.hypot(x - this.near.mx, y - this.near.my);
      if (d < 22 || y > 166) this.interact();
    }
  },

  drawStrip(ctx) {
    ctx.fillStyle = "rgba(6,6,16,0.66)";
    ctx.fillRect(0, 168, W, 12);
    ctx.fillStyle = "rgba(190,205,255,0.16)";
    ctx.fillRect(0, 168, W, 1);
    if (this.near) {
      ctx.globalAlpha = 0.78 + 0.22 * Math.sin(this.t * 5);
      txt(ctx, "[ E ] " + this.near.label, 10, 168, "#ffe2a6");
      ctx.globalAlpha = 1;
      txt(ctx, "Tab 手记", 310, 168, "#9c8dbb", "right");
    } else {
      txt(ctx, "WASD 行走 · E 查看 · Tab 手记 · M 静音", 10, 168, "#9c8dbb");
    }
  },

  draw(ctx) {
    ctx.drawImage(IMG.tower, 0, 0);
    const a = AFF[G.chosen] || AFF[0];

    // 提灯微微摇曳
    glow(ctx, 292, 82, 24, "#ffc070", 0.09 + 0.05 * Math.sin(this.t * 3.7) + 0.03 * Math.sin(this.t * 7.3));

    // 光束里的浮尘
    for (const d of this.dust) {
      const tw = 0.35 + 0.35 * Math.sin(d.p);
      ctx.fillStyle = `rgba(200,214,255,${tw})`;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
    }

    // 值夜执事
    drawNpc(ctx, 3, 219, 135);

    // 铁栅被打开之后：洞口露出来，栅盖斜靠在一边
    if (G.flags.vaultOpen) {
      ctx.fillStyle = "#04050c";
      ctx.beginPath(); ctx.ellipse(71, 155, 21, 8.2, 0, 0, Math.PI * 2); ctx.fill();
      glow(ctx, 71, 158, 15, "#8f6ad8", 0.15 + 0.06 * Math.sin(this.t * 2.2));
      ctx.strokeStyle = "rgba(104,114,160,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(71, 155, 21, 8.2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.save();
      ctx.translate(95, 150); ctx.rotate(-0.55);
      ctx.strokeStyle = "rgba(138,148,192,0.9)";
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 3.2, -3.2); ctx.lineTo(i * 3.2, 3.2); ctx.stroke(); }
      ctx.restore();
    }

    // 目标标记
    if (this.near && !(this.dlg && this.dlg.open)) {
      const o = this.near;
      const bob = Math.sin(this.t * 4) * 1.8;
      glow(ctx, o.mx, o.my + bob, 13, "#ffd98a", 0.32);
      tri(ctx, o.mx, o.my + bob, "down", 3.6, "#ffe2a6");
    }

    this.drawStrip(ctx);

    // 顶部信息条
    rect(ctx, 6, 5, 196, 17, "rgba(8,8,20,0.62)");
    txt(ctx, "千塔之城 · 警钟楼", 12, 7, "#c9d2f0");
    txt(ctx, "取证 " + G.clues.size + "/" + TOWER_POINTS.length, 196, 7, "#ffd98a", "right");
    if (Snd.isMuted()) txt(ctx, "静音", 208, 7, "#8e82ad");
    rect(ctx, 236, 5, 34, 17, "rgba(8,8,20,0.62)");
    txt(ctx, G.hourName(), 253, 7, "#ffd98a", "center");

    // 变量光点
    glow(ctx, this.mx, this.my, 13, a.c, 0.34);
    drawMote(ctx, this.mx, this.my, a.c, this.t, 2.6, false);

    // 乌然
    const h = this.h;
    ctx.fillStyle = "rgba(4,4,12,0.55)";
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 0.5, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, h.x, h.y - 12, 20, a.c, 0.1);
    const fi = { down: 0, right: 1, left: 2, up: 3 }[h.dir] * 3 + h.frame;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(IMG.hero, fi * 16, 0, 16, 24, Math.round(h.x - 8), Math.round(h.y - 23), 16, 24);

    if (this.dlg && this.dlg.open) this.dlg.draw(ctx);
  },
};
