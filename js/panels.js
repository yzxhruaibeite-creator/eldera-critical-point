// 覆盖层绘制（v0.17）：对白回看（H）与暂停 / 操作帮助（P）
// 只负责按 main.js 传入的 ov 状态画到 320×180 画布；按键与鼠标命中也由 main.js 路由到这里产出的按钮框
import { W, H, txt, box, tri, wrap } from "./ui.js?v=145";

// ---------------------------------------------------------------- 对白回看
export const LOG_ROWS = 9, LOG_LH = 13, LOG_WRAP = 274;
const LOG_PANEL = { x: 8, y: 8, w: 304, h: 164 };
const LOG_Y0 = 31;
const C_GOLD = "#ffd98a", C_IVORY = "#f0e7d6", C_NAME = "#ffd98a", C_NARR = "#c6b9dd", C_DIM = "#9c8dbb";
const C_LINE = "rgba(255,217,138,0.24)";

// 把历史记录压平成逐行文本（名字行 + 折行正文 + 段间空行）
export function layoutLog(ctx, hist) {
  const lines = [];
  for (const h of hist) {
    if (h.who) lines.push({ t: "◆ " + h.who, c: C_NAME });
    const color = h.who ? C_IVORY : C_NARR;
    const parts = wrap(ctx, h.t || "", LOG_WRAP);
    for (const ln of parts) lines.push({ t: ln, c: color });
    lines.push({ t: "", c: color });
  }
  if (lines.length && !lines[lines.length - 1].t) lines.pop();
  const maxScroll = Math.max(0, lines.length - LOG_ROWS);
  return { lines, maxScroll };
}

export function drawLog(ctx, ov, hist) {
  if (!ov.lines) {
    const out = layoutLog(ctx, hist);
    ov.lines = out.lines;
    ov.maxScroll = out.maxScroll;
    ov.count = hist.length;
    ov.btns = [
      { id: "up", x: 282, y: 152, w: 14, h: 16 },
      { id: "down", x: 296, y: 152, w: 14, h: 16 },
    ];
    if (ov.scroll == null) ov.scroll = ov.maxScroll;
  }
  const max = ov.maxScroll;
  if (ov.scroll == null) ov.scroll = max;
  ov.scroll = Math.max(0, Math.min(max, ov.scroll));

  // 压暗整屏 + 面板
  ctx.fillStyle = "rgba(7,6,14,0.86)";
  ctx.fillRect(0, 0, W, H);
  box(ctx, LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.w, LOG_PANEL.h, "rgba(14,11,28,0.97)", "rgba(255,217,138,0.45)", 1, "rgba(255,217,138,0.10)");

  txt(ctx, "对白回看", 16, 13, C_GOLD);
  txt(ctx, "H / Esc 关闭", 302, 13, C_DIM, "right");
  ctx.fillStyle = C_LINE;
  ctx.fillRect(16, 27, 288, 1);

  if (!ov.count) {
    txt(ctx, "还没有对白记录。", 160, 84, C_DIM, "center");
  } else {
    const s = ov.scroll;
    for (let r = 0; r < LOG_ROWS; r++) {
      const ln = ov.lines[s + r];
      if (ln && ln.t) txt(ctx, ln.t, 16, LOG_Y0 + r * LOG_LH, ln.c);
    }
    // 滚动条：轨道 + 滑块（总行数超过一屏才显示）
    if (max > 0) {
      const trackX = 299, trackY = LOG_Y0, trackH = LOG_ROWS * LOG_LH - 2, trackW = 3;
      ctx.fillStyle = "rgba(255,217,138,0.14)";
      ctx.fillRect(trackX, trackY, trackW, trackH);
      const total = ov.lines.length;
      const thumbH = Math.max(12, Math.round(trackH * LOG_ROWS / total));
      const thumbY = trackY + Math.round((trackH - thumbH) * (s / max));
      ctx.fillStyle = "rgba(255,217,138,0.62)";
      ctx.fillRect(trackX, thumbY, trackW, thumbH);
    }
  }

  // 底栏：操作提示 + 条目数 + 点击滚动箭头
  ctx.fillStyle = C_LINE;
  ctx.fillRect(16, 150, 288, 1);
  txt(ctx, "↑↓ / 滚轮 滚动 · H / Esc 关闭", 16, 155, C_DIM);
  txt(ctx, (ov.count || 0) + " 条", 276, 155, C_DIM, "right");
  const upOn = ov.scroll > 0, downOn = ov.scroll < max;
  for (const b of ov.btns) {
    const on = b.id === "up" ? upOn : downOn;
    const cx = b.x + b.w / 2;
    if (b.id === "up") tri(ctx, cx, b.y + 8, "up", 3.5, on ? C_GOLD : "rgba(255,217,138,0.28)");
    else tri(ctx, cx, b.y + 7, "down", 3.5, on ? C_GOLD : "rgba(255,217,138,0.28)");
  }
}

// ---------------------------------------------------------------- 暂停 / 操作帮助
export const PAUSE_ROWS = [
  ["移动", "WASD / 方向键 · 后墙潜行按住 Shift"],
  ["交互", "E / Enter / 空格 / 点击（对白兼翻页）"],
  ["手记", "Tab 打开手记（观察 / 对白 / 证物）"],
  ["回看", "H 对白回看 · 对白中按住 Ctrl 快进"],
  ["静音", "M 切换静音 · P 暂停 · Esc 关闭本页"],
  ["战斗", "J 挥击 · K 蓄力 · L 招架 · Shift 闪避"],
  ["技能", "Q 亲和·E 净化·1/2 道具·点敌换目标"],
  ["章末卡", "←→ 选按钮 · Enter 确认 · R 回封面"],
];
const P_PANEL = { x: 10, y: 2, w: 300, h: 176 };
const P_GOLD = "#ffd98a", P_IVORY = "#f5ecd6", P_DIM = "#9c8dbb", P_DESC = "#efe6d2";

// info: { loc: 当前位置, save: 自动存档说明或 null }；nav: CardNav（底部按钮条由它画，坐标固定 BAR_Y=161）
export function drawPause(ctx, ov, info, nav) {
  ctx.fillStyle = "rgba(7,6,14,0.74)";
  ctx.fillRect(0, 0, W, H);
  box(ctx, P_PANEL.x, P_PANEL.y, P_PANEL.w, P_PANEL.h, "rgba(14,11,28,0.97)", "rgba(255,217,138,0.45)", 1, "rgba(255,217,138,0.10)");

  txt(ctx, "暂停 · 操作帮助", 160, 8, P_GOLD, "center");
  txt(ctx, "P 继续", 302, 8, P_DIM, "right");

  txt(ctx, "当前位置", 20, 23, P_DIM);
  txt(ctx, info.loc || "", 74, 23, P_IVORY);
  txt(ctx, "自动存档", 20, 35, P_DIM);
  txt(ctx, info.save || "尚无存档（进入场景时自动记录）", 74, 35, info.save ? P_IVORY : P_DIM);

  ctx.fillStyle = "rgba(255,217,138,0.22)";
  ctx.fillRect(20, 49, 280, 1);

  for (let i = 0; i < PAUSE_ROWS.length; i++) {
    const y = 54 + i * 13;
    txt(ctx, PAUSE_ROWS[i][0], 20, y, P_GOLD);
    txt(ctx, PAUSE_ROWS[i][1], 64, y, P_DESC);
  }
  if (nav) nav.draw(ctx);
}
