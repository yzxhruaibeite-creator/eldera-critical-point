// 千塔之城 · 屋顶：可行的走、可以看的猫、档案袋、多出来的一颗星
import {
  AFF, CAT_DEFAULT, CAT_REPEAT, CAT_FRAG, BOOKS_INTRO, BOOKS_REPEAT, SKY_FIRST, SKY_REPEAT, FRAGS,
} from "./data.js";
import { W, txt, rgba, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG } from "./assets.js";

const XMIN = 12, XMAX = 308, YMIN = 156, YMAX = 168;
const OBJS = [
  { id: "books", ax: 40, ay: 163, r: 28, mx: 24, my: 147, label: "翻看档案袋" },
  { id: "cat", ax: 196, ay: 166, r: 26, mx: 211, my: 131, label: "看看猫" },
  { id: "sky", ax: 268, ay: 161, r: 22, mx: 264, my: 136, label: "抬头看天" },
  { id: "stairs", ax: 301, ay: 164, r: 24, mx: 305, my: 150, label: "下梯子去咨询所" },
];

export const Rooftop = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    this.autodlg = !!p.dialog;
    this.autoT = 0.35;
    if (!p.keep || !this.h) {
      this.h = { x: 58, y: 165, dir: "right", frame: 0, animT: 0 };
      if (p.near) {
        const o = OBJS.find((o) => o.id === p.near);
        if (o) { this.h.x = o.ax; this.h.y = Math.min(YMAX, o.ay + 2); }
      }
    }
    this.mx = this.h.x - 10;
    this.my = this.h.y - 24;
    Snd.ambient(false);
    Snd.roof(true);
    if (this.autodlg) {
      this.autodlg = false;
      this.near = this.findNear();
      this.interact();
    }
  },

  findNear() {
    let best = null, bd = 1e9;
    for (const o of OBJS) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.1);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    return best;
  },

  grant(ids) {
    const got = [];
    for (const id of ids) {
      if (!G.frags.has(id)) {
        G.frags.add(id);
        got.push(FRAGS.find((f) => f.id === id));
        Snd.paper();
      }
    }
    if (!got.length) return;
    Snd.stamp();
    if (got.length > 1) {
      G.toastMsg("残片入库 · " + got.map((f) => f.tier).join(" / ") + " 共 " + got.length + " 份");
    } else {
      G.toastMsg("残片入库 · " + got[0].tier + "档《" + got[0].card + "》");
    }
  },

  interact() {
    const n = this.near;
    if (!n || (this.dlg && this.dlg.open)) return;
    Snd.ok();
    const a = AFF[G.chosen];
    if (n.id === "books") {
      if (!G.flags.caseRead) {
        this.dlg = new Dialog(BOOKS_INTRO, {
          onDone: () => {
            G.flags.caseRead = true;
            this.grant(["jia", "bing", "wu"]);
            this.later = { t: 0.55, fn: () => G.goto("journal", { from: "rooftop" }) };
          },
        });
      } else {
        G.goto("journal", { from: "rooftop" });
      }
    } else if (n.id === "cat") {
      if (!G.flags.cat) {
        this.dlg = new Dialog(
          [{ who: "", t: a.cat || CAT_DEFAULT }, { who: "", t: CAT_FRAG }],
          { onDone: () => { G.flags.cat = true; this.grant(["ding"]); } }
        );
      } else {
        this.dlg = new Dialog([{ who: "", t: CAT_REPEAT }]);
      }
    } else if (n.id === "sky") {
      if (!G.flags.sky) {
        this.dlg = new Dialog(
          [{ who: "", t: SKY_FIRST[0] }, { who: "", t: SKY_FIRST[1] + (a.sky ? a.sky : "") }],
          { onDone: () => { G.flags.sky = true; G.flags.star = true; Snd.star(); } }
        );
      } else {
        this.dlg = new Dialog([{ who: "", t: SKY_REPEAT }]);
      }
    } else if (n.id === "stairs") {
      if (!G.flags.caseRead) {
        this.dlg = new Dialog([{ who: "", t: "书堆上还压着一只档案袋。先把它看完，再下楼。" }]);
      } else if (!G.flags.solved) {
        this.dlg = new Dialog([{ who: "", t: "你手记里的按语还没合卷。先把那桩考据做完——咨询所不收半截的卷子。" }]);
      } else {
        G.goto("office", {});
      }
    }
  },

  update(dt) {
    this.t += dt;
    const h = this.h;

    if (this.later) {
      this.later.t -= dt;
      if (this.later.t <= 0) { const fn = this.later.fn; this.later = null; fn(); return; }
    }

    if (this.autodlg) {
      this.autoT -= dt;
      if (this.autoT <= 0) {
        this.autodlg = false;
        this.near = this.findNear();
        this.interact();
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
      h.y = Math.max(YMIN, Math.min(YMAX, h.y + dy * 38 * dt));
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
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "rooftop" }); }
  },

  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (type === "down" && this.near) {
      const d = Math.hypot(x - this.near.mx, y - this.near.my);
      if (d < 22 || y > 150) this.interact();
    }
  },

  drawStrip(ctx) {
    ctx.fillStyle = "rgba(8,6,16,0.62)";
    ctx.fillRect(0, 168, W, 12);
    ctx.fillStyle = "rgba(255,220,160,0.18)";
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
    ctx.drawImage(IMG.bg, 0, 0);
    const a = AFF[G.chosen] || AFF[0];

    // 月牙的柔光
    glow(ctx, 270, 25, 24, "#f3e7c6", 0.16);

    // 打过照面之后，那颗客星才“认得”出来
    if (G.flags.star) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 2.4);
      glow(ctx, 48, 16, 10 + p * 5, "#ffeab0", 0.32 + 0.25 * p);
      ctx.fillStyle = `rgba(255,246,220,${0.55 + 0.45 * p})`;
      ctx.fillRect(43, 16, 11, 1);
      ctx.fillRect(48, 11, 1, 11);
    }

    // 目标标记
    if (this.near && !(this.dlg && this.dlg.open)) {
      const o = this.near;
      const bob = Math.sin(this.t * 4) * 1.8;
      if (o.id === "sky") {
        const sy = o.my + bob;
        glow(ctx, o.mx, sy, 9, "#ffe9b0", 0.4);
        ctx.fillStyle = "#ffe9b0";
        ctx.fillRect(o.mx - 4, sy - 1, 9, 2);
        ctx.fillRect(o.mx - 1, sy - 4, 2, 9);
      } else {
        const sy = o.my + bob;
        glow(ctx, o.mx, sy, 13, "#ffd98a", 0.32);
        tri(ctx, o.mx, sy, "down", 3.6, "#ffe2a6");
      }
    }

    // 下楼的铁梯（右缘）
    for (const lx of [306, 312]) {
      for (let y = 149; y <= 166; y++) {
        ctx.fillStyle = "#0f0b1e";
        ctx.fillRect(lx, y, 2, 1);
        ctx.fillStyle = "rgba(150,96,78,0.55)";
        ctx.fillRect(lx, y, 1, 1);
      }
    }
    for (let y = 152; y <= 164; y += 4) {
      ctx.fillStyle = "#0f0b1e";
      ctx.fillRect(306, y, 8, 1);
      ctx.fillStyle = "rgba(150,96,78,0.5)";
      ctx.fillRect(306, y, 7, 1);
    }
    // 手记封存后，梯口给一点微光提示
    if (G.flags.solved && !(this.dlg && this.dlg.open)) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 3.2);
      glow(ctx, 309, 147, 14, "#ffd98a", 0.22 + 0.18 * p);
      ctx.fillStyle = `rgba(255,226,166,${0.5 + 0.5 * p})`;
      ctx.fillRect(305, 146, 9, 1);
      ctx.fillRect(307, 147, 5, 1);
      ctx.fillRect(309, 148, 1, 1);
    }

    this.drawStrip(ctx);

    // 顶部信息条
    rect(ctx, 6, 5, 174, 17, "rgba(11,9,24,0.58)");
    txt(ctx, "千塔之城 · 屋顶", 12, 7, "#d9c9ee");
    txt(ctx, "残片 " + G.frags.size + "/4", 174, 7, "#ffd98a", "right");
    if (Snd.isMuted()) txt(ctx, "静音", 186, 7, "#8e82ad");

    // 变量光点
    glow(ctx, this.mx, this.my, 13, a.c, 0.34);
    drawMote(ctx, this.mx, this.my, a.c, this.t, 2.6, false);

    // 乌然
    const h = this.h;
    ctx.fillStyle = "rgba(6,5,14,0.5)";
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
