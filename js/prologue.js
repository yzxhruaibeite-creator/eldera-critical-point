// 序章 · 纯白之间：标题 → 对话 → 二十选一 → 老人送行
import { AFF, PROLOGUE, OLD_MAN_GENERIC } from "./data.js?v=145";
import {
  INK, INK2, INK3, RED, txt, para, useFont, drawMote, glow, bigTxt, Dialog, rgba, box,
} from "./ui.js?v=145";
import { Snd } from "./audio.js?v=145";
import { G } from "./state.js?v=145";
import { IMG } from "./assets.js?v=145";

const MOTE = (i) => ({ x: 42 + (i < 10 ? 0 : 44), y: 34 + (i % 10) * 8 });

export const Prologue = {
  enter(p = {}) {
    this.t = 0;
    this.phaseT = 0;
    this.flash = 0;
    this.ripple = 0;
    this.focus = p.mote ?? 0;
    this.appear = 0;
    this.phase = p.phase || "title";
    this.dlg = new Dialog(PROLOGUE, { boxed: false, onDone: () => this.toSelect() });
    this.bye = null;
    if (this.phase === "talk") {
      this.dlg.jump(p.page ?? 0, p.reveal !== false);
    } else if (this.phase === "select") {
      this.dlg.open = false;
      this.appear = 20;
    } else if (this.phase === "confirm") {
      this.dlg.open = false;
      this.appear = 20;
    } else if (this.phase === "chosen") {
      this.dlg.open = false;
      this.appear = 20;
      this.focus = p.mote ?? G.chosen ?? 0;
      this._beginChosen(true);
    }
    Snd.ambient(true);
  },

  toSelect() {
    this.phase = "select";
    this.phaseT = 0;
    this.appear = 0;
    Snd.star();
  },

  _beginChosen(instant) {
    const i = this.focus;
    G.chosen = i;
    this.phase = "chosen";
    this.phaseT = instant ? 1.0 : 0;
    this.flash = 1;
    this.ripple = 0;
    const a = AFF[i];
    this.bye = new Dialog(
      [
        { who: "艾尔德", t: a.om || OLD_MAN_GENERIC },
        { who: "", t: "他抬手在你眉心一点。纯白像被谁从中间掀开——光落了下来。" },
      ],
      {
        boxed: false,
        onDone: () => {
          Snd.ambient(false);
          G.goto("landing", { aff: i });
        },
      }
    );
  },

  update(dt) {
    this.t += dt;
    this.phaseT += dt;
    this.flash = Math.max(0, this.flash - dt * 1.4);
    if (this.phase === "title") {
      if (this.phaseT > 2.3) {
        this.phase = "talk";
        this.phaseT = 0;
      }
    } else if (this.phase === "talk") {
      this.dlg.update(dt);
    } else if (this.phase === "select" || this.phase === "confirm") {
      this.appear = Math.min(20, this.appear + dt * 30);
    } else if (this.phase === "chosen") {
      this.ripple += dt;
      if (this.bye) this.bye.update(dt);
    }
  },

  key(k) {
    if (this.phase === "title") {
      if (k === "enter" || k === "e") { this.phase = "talk"; this.phaseT = 0; }
      return;
    }
    if (this.phase === "talk") {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.phase === "select") {
      const col = this.focus < 10 ? 0 : 1, row = this.focus % 10;
      if (k === "up") { this.focus = col * 10 + ((row + 9) % 10); Snd.move(); }
      else if (k === "down") { this.focus = col * 10 + ((row + 1) % 10); Snd.move(); }
      else if (k === "left" || k === "right") { this.focus = (1 - col) * 10 + row; Snd.move(); }
      else if (k === "enter" || k === "e") { this.phase = "confirm"; this.phaseT = 0; Snd.ok(); }
      return;
    }
    if (this.phase === "confirm") {
      if (k === "enter" || k === "e") this._beginChosen(false);
      else if (k === "esc") { this.phase = "select"; Snd.back(); }
      return;
    }
    if (this.phase === "chosen") {
      if ((k === "enter" || k === "e") && this.bye && this.phaseT > 0.4) this.bye.advance();
    }
  },

  pointer(type, x, y) {
    if (this.phase === "title") {
      if (type === "down") { this.phase = "talk"; this.phaseT = 0; }
      return;
    }
    if (this.phase === "talk") {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (this.phase === "select") {
      if (type === "move" || type === "down") {
        let hit = -1, best = 9;
        for (let i = 0; i < Math.floor(this.appear); i++) {
          const p = MOTE(i);
          const d = Math.hypot(x - p.x, y - p.y);
          if (d < best) { best = d; hit = i; }
        }
        if (hit >= 0) {
          if (hit !== this.focus && type === "move") Snd.move();
          this.focus = hit;
          if (type === "down") { this.phase = "confirm"; this.phaseT = 0; Snd.ok(); }
        }
      }
      return;
    }
    if (this.phase === "confirm") {
      if (type === "down") {
        if (x >= 22 && x <= 298 && y >= 106 && y <= 176) this._beginChosen(false);
      } else if (type === "right") {
        this.phase = "select";
        Snd.back();
      }
      return;
    }
    if (this.phase === "chosen") {
      if (type === "down" && this.bye && this.phaseT > 0.4) this.bye.advance();
    }
  },

  draw(ctx) {
    ctx.drawImage(IMG.white, 0, 0);

    if (this.phase === "title") {
      const al = Math.min(1, this.phaseT / 0.45) *
        (this.phaseT > 1.7 ? Math.max(0, 1 - (this.phaseT - 1.7) / 0.55) : 1);
      ctx.globalAlpha = al;
      bigTxt(ctx, "艾尔德拉 · 临界点", 116, 60, INK, 2);
      txt(ctx, "序 章 · 纯 白 之 间", 116, 96, INK2, "center");
      ctx.fillStyle = "rgba(42,36,48,0.32)";
      ctx.fillRect(80, 114, 72, 1);
      txt(ctx, "序 章 · 异 界 之 魂", 116, 122, INK3, "center");
      ctx.globalAlpha = 1;
      return;
    }

    if (this.phase === "talk") {
      this.dlg.draw(ctx);
      txt(ctx, "空格 / 点击 —— 继续", 306, 6, INK3, "right");
      return;
    }

    // ---------- 选出光点之后的部分 ----------
    const fadeOut = this.phase === "chosen" ? Math.max(0, 1 - this.phaseT / 0.45) : 1;
    if (this.phase !== "chosen") {
      txt(ctx, "选一样东西带过去。", 160, 6, INK, "center");
      txt(ctx, "二十选一 · 选定之后不可撤回", 160, 20, INK3, "center");
    }
    for (let i = 0; i < 20; i++) {
      if (i >= this.appear) continue;
      const p = MOTE(i), a = AFF[i];
      const focused = i === this.focus && this.phase !== "chosen";
      ctx.globalAlpha = Math.min(1, this.appear - i) * fadeOut;
      if (ctx.globalAlpha > 0.01) drawMote(ctx, p.x, p.y, a.c, this.t + i * 0.41, 2.5, focused);
      ctx.globalAlpha = 1;
    }

    if (this.phase === "select") {
      const a = AFF[this.focus];
      // 顶部留白处的操作提示
      if (this.phase === "select") {
        txt(ctx, "方向键 移动光标", 162, 80, INK3, "center");
        txt(ctx, "Enter 选定", 162, 94, INK3, "center");
      }
      // 下方说明区
      ctx.fillStyle = "rgba(42,36,48,0.26)";
      ctx.fillRect(12, 110, 296, 1);
      const p = MOTE(this.focus);
      ctx.globalAlpha = 0.95;
      drawMote(ctx, 17, 118, a.c, this.t * 0.6, 2.6, false);
      ctx.globalAlpha = 1;
      txt(ctx, a.n, 28, 112, INK);
      txt(ctx, "气息：" + a.sc, 14, 125, INK2);
      txt(ctx, "表面：" + a.fx, 14, 138, INK2);
      para(ctx, "笔者按 · " + a.note, 14, 151, 292, RED, 13);
    }

    if (this.phase === "confirm") {
      const a = AFF[this.focus];
      box(ctx, 22, 104, 276, 72, "#fbf8f0", "#2a2430", 2, rgba("#8a6c4a", 0.35));
      txt(ctx, "「" + a.n + "」", 160, 110, INK, "center");
      txt(ctx, "选定之后，不可撤回。", 160, 126, RED, "center");
      txt(ctx, "Enter / 点击 —— 就它了", 160, 145, INK2, "center");
      txt(ctx, "Esc —— 再看看", 160, 159, INK3, "center");
    }

    if (this.phase === "chosen") {
      const p = MOTE(this.focus), a = AFF[this.focus];
      // 光点绽放：扩散的光环
      for (let k = 0; k < 3; k++) {
        const r = (this.ripple * 120 + k * 34) % 102;
        const al = Math.max(0, 0.55 * (1 - r / 102)) * Math.min(1, this.phaseT / 0.25);
        ctx.strokeStyle = rgba(a.c, al);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      glow(ctx, p.x, p.y, 22 + 6 * Math.sin(this.t * 9), a.c, 0.85);
      if (this.flash > 0.01) {
        ctx.fillStyle = `rgba(255,253,246,${Math.min(1, this.flash)})`;
        ctx.fillRect(0, 0, 320, 180);
      }
      if (this.phaseT > 0.38 && this.bye) this.bye.draw(ctx);
    }
  },
};
