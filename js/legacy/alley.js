// 千塔之城 · 后巷（夜）：青石街里巷，自由探索的第二条路。
// 巷口通主街（左），巷尾石阶直上警钟楼后门（右）：比走主街近，但主街的摊子、更夫、告示墙都在外头。
// 阿雀的纸花摊（支线·纸风车）· 半页先生的书箱（见闻·后卷残话）· 墙根刻痕/斗笠旅人（彩蛋）· 卡在墙头的纸风车
import { W, txt, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG, drawNpc } from "./assets.js";
import { ALLEY, NOTES, NOTE_ORDER } from "./story.js";
import { AFF } from "./data.js";
import { CITY_MAP } from "./city_map.js";

const M = CITY_MAP.alley;
const P = M.points;
const XMIN = M.bounds.x0, XMAX = M.bounds.x1, YMIN = M.bounds.y0, YMAX = M.bounds.y1;

const hit = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export const Alley = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    if (!p.keep || !this.h) {
      this.h = { x: M.spawn.x, y: M.spawn.y, dir: "right", frame: 0, animT: 0 };
      const o = p.near && this.objs().find((x) => x.id === p.near);
      if (o) { this.h.x = o.ax; this.h.y = Math.min(YMAX, Math.max(YMIN, o.ay + 2)); }
    }
    this.mx = this.h.x - 10;
    this.my = this.h.y - 24;
    Snd.ambient(false);
    Snd.roof(true);
    if (!G.flags.alleyIntro) {
      G.flags.alleyIntro = true;
      this.dlg = new Dialog(ALLEY.intro);
    }
  },

  objs() {
    const h = G.night;
    const list = [
      { id: "mouth", ...P.mouth, label: "回青石街（巷口）" },
      { id: "aque", ...P.aque, label: "和阿雀说话（纸花摊）" },
    ];
    if (h >= 2) list.push({ id: "storyteller", ...P.storyteller, label: "听半页先生说书" });
    if (G.side.aqueAsked && !G.side.pinwheel) list.push({ id: "pinwheel", ...P.pinwheel, label: "够下墙头的纸风车" });
    list.push({ id: "wallmarks", ...P.wallmarks, label: "看看墙根的刻痕" });
    list.push({ id: "traveller", ...P.traveller, label: "和斗笠旅人说话" });
    list.push({ id: "stairs", ...P.stairs, label: "上石阶 · 警钟楼后门" });
    return list;
  },

  findNear() {
    let best = null, bd = 1e9;
    for (const o of this.objs()) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.15);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    return best;
  },

  addNote(id, extra = "") {
    if (G.notes.has(id)) return false;
    G.notes.add(id);
    Snd.paper();
    Snd.stamp();
    G.toastMsg("见闻入库 · " + NOTES[id].n + (extra ? " ｜ " + extra : ""), 3.8);
    return true;
  },

  addEgg(id, label) {
    if (G.addEgg(id)) {
      Snd.paper();
      G.toastMsg("彩蛋 · " + label + "（阅历 +1）", 3.8);
    }
  },

  interact() {
    const n = this.near;
    if (!n || (this.dlg && this.dlg.open)) return;
    Snd.ok();

    if (n.id === "mouth") { G.goto("city", { near: "alley" }); return; }
    if (n.id === "stairs") { G.goto("tower", {}); return; }

    if (n.id === "aque") {
      if (G.side.aqueDone) {
        this.dlg = new Dialog([{ who: "阿雀", t: ALLEY.aque.done }]);
      } else if (G.side.pinwheel) {
        this.dlg = new Dialog(ALLEY.aque.got, {
          onDone: () => {
            G.side.aqueDone = true;
            Snd.stamp();
            G.toastMsg("支线完成 · 阿雀的纸风车（乌然攻击 +1 · 阅历 +2）", 3.8);
          },
        });
      } else if (G.side.aqueAsked) {
        this.dlg = new Dialog([{ who: "阿雀", t: ALLEY.aque.waiting }]);
      } else {
        this.dlg = new Dialog(ALLEY.aque.first, { onDone: () => { G.side.aqueAsked = true; } });
      }
      return;
    }

    if (n.id === "pinwheel") {
      this.dlg = new Dialog(ALLEY.pinwheel, {
        onDone: () => {
          G.side.pinwheel = true;
          Snd.paper();
          G.toastMsg("拿到纸风车 · 回去交给阿雀", 3.2);
        },
      });
      return;
    }

    if (n.id === "storyteller") {
      if (!G.notes.has("tale")) {
        this.dlg = new Dialog(ALLEY.storyteller.first, {
          onDone: () => this.addNote("tale", "后面还有几卷"),
        });
      } else {
        this.dlg = new Dialog([{ who: "半页先生", t: ALLEY.storyteller.repeat }]);
      }
      return;
    }

    if (n.id === "wallmarks") {
      if (!G.eggs.has("wallmarks")) {
        this.dlg = new Dialog(ALLEY.wallmarks.first, { onDone: () => this.addEgg("wallmarks", "墙根下的第九十九下") });
      } else {
        this.dlg = new Dialog([{ who: "", t: ALLEY.wallmarks.repeat }]);
      }
      return;
    }

    if (n.id === "traveller") {
      if (!G.eggs.has("cameo")) {
        this.dlg = new Dialog(ALLEY.traveller.first, { onDone: () => this.addEgg("cameo", "等雪化的斗笠旅人") });
      } else {
        this.dlg = new Dialog([{ who: "斗笠旅人", t: ALLEY.traveller.repeat }]);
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
    if (dx !== 0 || dy !== 0) {
      h.x = Math.max(XMIN, Math.min(XMAX, h.x + dx * 54 * dt));
      h.y = Math.max(YMIN, Math.min(YMAX, h.y + dy * 36 * dt));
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
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "alley" }); }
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

  // 卡在墙头的纸风车（拿到后就不再画）
  drawPinwheel(ctx, cx, cy) {
    const rot = this.t * 2.6;
    // 细木杆，插在墙头
    for (let y = cy + 2; y < cy + 13; y++) {
      ctx.fillStyle = y % 3 ? "#6b5a3c" : "#4a3e2a";
      ctx.fillRect(cx, y, 1, 1);
    }
    const cols = ["#f4a8b2", "#f6ecbe", "#a6c8e0", "#f6ecbe"];
    for (let i = 0; i < 4; i++) {
      const a = rot + i * Math.PI / 2;
      const bx = cx + Math.cos(a) * 4.2, by = cy + Math.sin(a) * 3.2;
      ctx.fillStyle = cols[i];
      ctx.fillRect(Math.round(bx) - 2, Math.round(by) - 1, 4, 3);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 2, 1);
    }
    ctx.fillStyle = "#ffe9b0";
    ctx.fillRect(cx, cy, 1, 1);
    ctx.fillStyle = "#3a2a2c";
    ctx.fillRect(cx - 1, cy, 3, 1);
    ctx.fillRect(cx, cy - 1, 1, 3);
  },

  draw(ctx) {
    ctx.drawImage(IMG.alley, 0, 0);
    const nt = G.night;
    const h = this.h;

    // ---- 灯火的呼吸
    glow(ctx, 64, 111, 18, "#ffcf88", 0.14 + 0.05 * Math.sin(this.t * 2.8));
    glow(ctx, 136, 125, 12, "#ffcf88", 0.12 + 0.04 * Math.sin(this.t * 3.4 + 1));
    glow(ctx, 206, 105, 16, "#ffcf88", 0.14 + 0.05 * Math.sin(this.t * 2.4 + 2));
    glow(ctx, 307, 90, 16, "#ffcf88", 0.13 + 0.04 * Math.sin(this.t * 2.1 + 0.6));
    glow(ctx, 8, 116, 20, "#ffcf88", 0.12 + 0.04 * Math.sin(this.t * 1.9 + 1.4));

    // ---- 阿雀（纸花摊前）、半页先生（书箱边）、斗笠旅人（后门边）
    drawNpc(ctx, 7, 80, 151);
    if (nt >= 2) drawNpc(ctx, 8, 151, 150);
    drawNpc(ctx, 9, 238, 151);

    // ---- 墙头纸风车（拿到后就不在了）
    if (G.side.aqueAsked && !G.side.pinwheel) {
      this.drawPinwheel(ctx, P.pinwheel.mx, 110);
      glow(ctx, P.pinwheel.mx, 109, 9, "#ffd98a", 0.16 + 0.06 * Math.sin(this.t * 3));
    }

    // ---- 三更后巷子里的灯灭一盏（环境叙事：灯暗一点）
    if (nt >= 3) {
      ctx.fillStyle = "rgba(6,5,16,0.16)";
      ctx.fillRect(0, 60, W, 84);
    }

    // ---- 四更起雾，五更东方泛白
    if (nt >= 4) {
      for (let b = 0; b < 3; b++) {
        const alpha = nt >= 5 ? 0.085 - b * 0.012 : 0.14 - b * 0.028;
        ctx.fillStyle = `rgba(198,202,236,${alpha})`;
        for (let x = 0; x < W; x += 2) {
          const yy = 104 + b * 21 + Math.sin((x + this.t * (9 + b * 5)) * 0.028 + b * 1.3) * (2 + b);
          ctx.fillRect(x, yy, 2, 15);
        }
      }
    }
    if (nt >= 5) {
      const g = ctx.createLinearGradient(0, 40, 0, 138);
      g.addColorStop(0, "rgba(255,176,112,0.20)");
      g.addColorStop(1, "rgba(255,196,128,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 34, W, 120);
    }

    // ---- 目标标记
    if (this.near && !(this.dlg && this.dlg.open)) {
      const o = this.near;
      const bob = Math.sin(this.t * 4) * 1.8;
      glow(ctx, o.mx, o.my + bob, 13, "#ffd98a", 0.26);
      tri(ctx, o.mx, o.my + bob + 1, "down", 5.0, "rgba(22,15,30,0.9)");
      tri(ctx, o.mx, o.my + bob, "down", 3.5, "#ffe2a6");
    }

    this.drawStrip(ctx);

    // ---- 顶部信息条
    rect(ctx, 6, 5, 132, 17, "rgba(11,9,24,0.6)");
    txt(ctx, "千塔之城 · 后巷", 12, 7, "#d9c9ee");
    rect(ctx, 208, 5, 106, 17, "rgba(11,9,24,0.6)");
    txt(ctx, G.hourName() + " Lv" + G.progress().lv + " · 见闻 " + G.notes.size + "/" + NOTE_ORDER.length, 308, 7, "#ffd98a", "right");
    if (Snd.isMuted()) {
      rect(ctx, 6, 24, 38, 15, "rgba(11,9,24,0.5)");
      txt(ctx, "静音", 10, 25, "#8e82ad");
    }

    // ---- 变量光点（亲和色）
    const a = AFF[G.chosen] || AFF[0];
    glow(ctx, this.mx, this.my, 13, a.c, 0.34);
    drawMote(ctx, this.mx, this.my, a.c, this.t, 2.6, false);

    // ---- 乌然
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
