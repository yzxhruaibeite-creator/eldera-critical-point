// 落点卡：用选中的亲和颜色把「千塔之城」铺开
import { AFF } from "./data.js?v=150";
import { W, H, txt, para, bigTxt, rgba, mix, drawMote, glow } from "./ui.js?v=150";
import { Snd } from "./audio.js?v=150";
import { G, VER } from "./state.js?v=150";

export const Landing = {
  enter(p = {}) {
    this.i = p.aff ?? G.chosen ?? 0;
    this.t = 0;
    this.ready = false;
    this.parts = Array.from({ length: 30 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      s: 3 + Math.random() * 9,
      r: Math.random() < 0.75 ? 1 : 2,
      a: 0.18 + Math.random() * 0.45,
    }));
    Snd.ambient(false);
  },

  update(dt) {
    this.t += dt;
    if (this.t > 0.3) this.ready = true;
    for (const p of this.parts) {
      p.y -= p.s * dt * 3;
      if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
    }
  },

  confirm() {
    if (this.t < 0.1) return;   // 只挡开场的一瞬，避免连点 / 按了没反应
    this.ready = true;
    Snd.ok();
    G.goto("wild", {});
  },

  key(k) { if (k === "enter" || k === "e") this.confirm(); },
  pointer(type) { if (type === "down") this.confirm(); },

  draw(ctx) {
    const a = AFF[this.i], c = a.c;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix(c, "#07060f", 0.94));
    g.addColorStop(0.55, mix(c, "#07060f", 0.84));
    g.addColorStop(1, "#07060f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, 160, 96, 160, c, 0.2);

    for (const p of this.parts) {
      ctx.fillStyle = rgba(c, p.a * 0.85);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.r, p.r);
    }

    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(c, 0.38);
    ctx.strokeRect(7.5, 7.5, W - 15, H - 15);
    ctx.strokeStyle = rgba(c, 0.14);
    ctx.strokeRect(10.5, 10.5, W - 21, H - 21);

    txt(ctx, "法 则 亲 和 · " + a.n, 160, 15, rgba(c, 0.82), "center");
    txt(ctx, "落 点", 160, 31, rgba(c, 0.7), "center");
    bigTxt(ctx, "弗雷吉亚王国 · 荒野", 160, 46, "#f6f0e2", 2);

    ctx.fillStyle = rgba(c, 0.4);
    ctx.fillRect(46, 80, 86, 1);
    ctx.fillRect(188, 80, 86, 1);
    drawMote(ctx, 160, 80.5, c, this.t * 1.2, 2.4, false);

    para(ctx, a.land, 34, 94, 252, "#e6ddf2", 15, "center");
    txt(ctx, "序章 · 异界之魂 · 魔物潮之夜", 160, 139, "#9d90b8", "center");
    txt(ctx, VER, 312, 165, rgba(c, 0.42), "right");

    if (this.ready) {
      ctx.globalAlpha = 0.72 + 0.28 * Math.sin(this.t * 4);
      txt(ctx, "点击 / 空格 —— 落下", 160, 158, rgba(c, 0.95), "center");
      ctx.globalAlpha = 1;
    }
  },
};
