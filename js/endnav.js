// 章末卡底部按钮条：继续下一节 / 重走本节 / 回封面
// 键盘：←→ 切换焦点 · Enter/E 执行焦点项 · R 直接回封面
// 鼠标：悬停聚焦 · 点击执行
import { txt, useFont, INK, INK2 } from "./ui.js?v=150";
import { Snd } from "./audio.js?v=150";

const BAR_Y = 161, BAR_H = 16, GAP = 6, PAD_X = 9;
const GOLD = "#ffd98a", IVORY = "#f5ecd6";

export class CardNav {
  // actions: [{ id, label, kind: "primary" | "ghost", run }]
  // opts.focus: 默认焦点项下标；opts.x: 左起点（不传则整条居中）
  constructor(actions, opts = {}) {
    this.actions = actions;
    this.defaultFocus = opts.focus ?? 0;
    this.anchorX = opts.x ?? null;
    this.focus = this.defaultFocus;
    this.boxes = [];
    this.locked = false;
  }

  reset() {
    this.focus = this.defaultFocus;
    this.locked = false;
  }

  key(k) {
    const n = this.actions.length;
    if (!n) return;
    if (k === "left" || k === "up") {
      this.focus = (this.focus + n - 1) % n;
      Snd.move();
    } else if (k === "right" || k === "down") {
      this.focus = (this.focus + 1) % n;
      Snd.move();
    } else if (k === "enter" || k === "e") {
      this.fire(this.focus);
    } else if (k === "r") {
      const i = this.actions.findIndex((a) => a.id === "cover");
      if (i >= 0) this.fire(i);
    }
  }

  pointer(type, x, y) {
    const hit = this.boxes.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (type === "move") {
      if (hit >= 0 && hit !== this.focus) { this.focus = hit; Snd.move(); }
    } else if (type === "down" && hit >= 0) {
      this.focus = hit;
      this.fire(hit);
    }
  }

  fire(i) {
    const a = this.actions[i];
    if (!a || this.locked) return;
    // keep: 执行后按钮条保持可用（如暂停面板里的「静音」开关，不锁死后续操作）
    if (!a.keep) this.locked = true;
    Snd.ok();
    a.run();
  }

  draw(c) {
    useFont(c);
    const widths = this.actions.map((a) => Math.ceil(c.measureText(a.label).width) + PAD_X * 2);
    const total = widths.reduce((n, w) => n + w, 0) + GAP * (this.actions.length - 1);
    let x = this.anchorX != null ? this.anchorX : Math.round((320 - total) / 2);
    this.boxes = widths.map((w) => {
      const b = { x, y: BAR_Y, w, h: BAR_H };
      x += w + GAP;
      return b;
    });
    for (let i = 0; i < this.actions.length; i++) {
      const a = this.actions[i], b = this.boxes[i], on = i === this.focus;
      if (a.kind === "primary") {
        c.fillStyle = "rgba(42,36,48,0.28)";
        c.fillRect(b.x + 1, b.y + 1, b.w, b.h);
        c.fillStyle = on ? "#3b3142" : "#2a2430";
        c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = on ? "rgba(255,217,138,0.95)" : "rgba(255,217,138,0.45)";
        c.lineWidth = 1;
        c.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
        txt(c, a.label, b.x + b.w / 2, b.y + 2, on ? GOLD : IVORY, "center");
      } else {
        c.fillStyle = on ? "rgba(42,36,48,0.15)" : "rgba(42,36,48,0.05)";
        c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = on ? "#2a2430" : "rgba(42,36,48,0.45)";
        c.lineWidth = 1;
        c.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
        txt(c, a.label, b.x + b.w / 2, b.y + 2, on ? INK : INK2, "center");
      }
    }
  }
}
