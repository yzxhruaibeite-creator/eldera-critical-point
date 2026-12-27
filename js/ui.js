// 绘制与文本工具 + 对话框组件
import { Snd } from "./audio.js?v=145";
import { IMG } from "./assets.js?v=145";

export const W = 320, H = 180;
export const INK = "#2a2430", INK2 = "#62565a", INK3 = "#8d8078";
export const RED = "#a5372c", PAPER = "#ecdfc4", PAPER_D = "#d9c9a4", PAPER_L = "#f5ecd6";
export const FONT = '12px "Fusion Pixel 12", "SimSun", monospace';

export function hexRgb(h) {
  h = h.replace("#", "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export function rgba(h, a) { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
export function mix(h1, h2, t) {
  const a = hexRgb(h1), b = hexRgb(h2);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function useFont(ctx, size = 12) {
  ctx.font = `${size}px "Fusion Pixel 12", "SimSun", monospace`;
  ctx.textBaseline = "top";
}

const wcache = new Map();
export function cw(ctx, ch) {
  const k = ch;
  let w = wcache.get(k);
  if (w === undefined) {
    ctx.font = `12px "Fusion Pixel 12", "SimSun", monospace`;
    w = ctx.measureText(ch).width;
    wcache.set(k, w);
  }
  return w;
}

const NOSTART = "，。；：？！、”’）》」』…—·.,;:?!)]}";
export function wrap(ctx, str, maxW) {
  useFont(ctx);
  const out = [];
  for (const paraStr of String(str).split("\n")) {
    if (paraStr === "") { out.push(""); continue; }
    let line = "", lw = 0;
    for (const ch of paraStr) {
      const w = cw(ctx, ch);
      if (lw + w > maxW && line.length && (!NOSTART.includes(ch) || lw + w > maxW + 13)) {
        out.push(line);
        line = ch; lw = w;
      } else {
        line += ch; lw += w;
      }
    }
    out.push(line);
  }
  return out;
}

export function txt(ctx, s, x, y, c = INK, align = "left") {
  useFont(ctx);
  ctx.textAlign = align;
  ctx.fillStyle = c;
  ctx.fillText(s, Math.round(x), Math.round(y));
}

export function para(ctx, s, x, y, maxW, c = INK, lh = 14, align = "left") {
  const lines = wrap(ctx, s, maxW);
  for (let i = 0; i < lines.length; i++) {
    const lx = align === "center" ? x + maxW / 2 : x;
    txt(ctx, lines[i], lx, y + i * lh, c, align);
  }
  return y + lines.length * lh;
}

export function rect(ctx, x, y, w, h, fill, stroke = null, lw = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(Math.round(x) + lw / 2, Math.round(y) + lw / 2, Math.round(w) - lw, Math.round(h) - lw); }
}

export function box(ctx, x, y, w, h, fill, stroke, lw = 1, inner = null) {
  rect(ctx, x, y, w, h, fill, stroke, lw);
  if (inner) {
    ctx.strokeStyle = inner;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x) + lw + 1.5, Math.round(y) + lw + 1.5, Math.round(w) - 2 * lw - 3, Math.round(h) - 2 * lw - 3);
  }
}

// 2x 像素大字（离屏缓存，保持整格放大）
const bigCache = new Map();
export function bigTxt(ctx, s, cx, y, c, scale = 2, align = "center") {
  const key = s + "|" + c + "|" + scale;
  let cv = bigCache.get(key);
  if (!cv) {
    useFont(ctx);
    const w = Math.ceil(ctx.measureText(s).width) + 2;
    cv = document.createElement("canvas");
    cv.width = w; cv.height = 13;
    const c2 = cv.getContext("2d");
    c2.imageSmoothingEnabled = false;
    c2.font = `12px "Fusion Pixel 12", "SimSun", monospace`;
    c2.textBaseline = "top";
    c2.fillStyle = c;
    c2.fillText(s, 0, 0);
    bigCache.set(key, cv);
  }
  const dw = cv.width * scale, dh = cv.height * scale;
  let dx = align === "center" ? cx - dw / 2 : align === "right" ? cx - dw : cx;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, Math.round(dx), Math.round(y), dw, dh);
  return dw;
}

// 圆形柔光（低分辨率下会被整数放大成像素块，正合像素画风）
export function glow(ctx, x, y, r, color, a = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.45, rgba(color, a * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function tri(ctx, x, y, dir, size, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  if (dir === "down") { ctx.moveTo(x - size, y - size); ctx.lineTo(x + size, y - size); ctx.lineTo(x, y + size * 0.6); }
  else { ctx.moveTo(x - size, y); ctx.lineTo(x + size, y); ctx.lineTo(x, y - size * 1.4); }
  ctx.closePath();
  ctx.fill();
}

export function seal(ctx, ch, x, y, size = 14, color = RED) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  ctx.fillStyle = rgba(color, 0.1);
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  useFont(ctx);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  const w = ctx.measureText(ch).width;
  ctx.fillText(ch, x + size / 2, y + Math.floor((size - 12) / 2) + 1);
}

// 悬浮光点
export function drawMote(ctx, x, y, color, t, r = 3.2, focused = false) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + x * 0.3);
  glow(ctx, x, y, r * 2.6 + pulse * 2 + (focused ? 5 : 0), color, focused ? 0.75 : 0.5);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r * 0.62 + pulse * 0.35 + (focused ? 0.9 : 0), 0, 6.3); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath(); ctx.arc(x, y, 1.15 + (focused ? 0.5 : 0), 0, 6.3); ctx.fill();
  if (focused) {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.4 + i * Math.PI / 3;
      const rx = x + Math.cos(a) * (r + 4.2), ry = y + Math.sin(a) * (r + 4.2) * 0.7;
      ctx.fillStyle = rgba(color, 0.85);
      ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 2, 2);
    }
  }
}

// 对白气泡左侧半身像：乌然 / 芙蕾雅（game/assets/portrait_{hero,freya}(_ex).png，68×78 原像素 1:1，底边贴框内沿）
// 默认用「初始表情」底图；对话页带 ex 字段时取 8 表情图集对应帧（帧序 PORTRAIT_EXPR，须与 art/portraits/build_portraits.py 一致）
const PORTRAIT_X = 8, PORTRAIT_BOTTOM = 174, PORTRAIT_GAP = 6;
export const PORTRAIT_W = 68, PORTRAIT_H = 78;
export const PORTRAIT_WHO = {
  "乌然": { base: "portraitHero", ex: "portraitHeroEx" },
  "芙蕾雅": { base: "portraitFreya", ex: "portraitFreyaEx" },
};
export const PORTRAIT_EXPR = ["polite", "happy", "confused", "wary", "angry", "tired", "breakdown", "fear"];
// 返回 { img, sx, sw, sh }；无头像角色或素材缺失时返回 null（退回原排版）
export function portraitOf(who, ex) {
  const k = PORTRAIT_WHO[who];
  if (!k) return null;
  const idx = ex ? PORTRAIT_EXPR.indexOf(ex) : -1;
  if (idx >= 0) {
    const s = IMG[k.ex];
    if (s && s.width) return { img: s, sx: idx * PORTRAIT_W, sw: PORTRAIT_W, sh: PORTRAIT_H };
  }
  const b = IMG[k.base];
  return b && b.width ? { img: b, sx: 0, sw: PORTRAIT_W, sh: PORTRAIT_H } : null;
}
function drawPortrait(ctx, p, x, y) {
  ctx.imageSmoothingEnabled = false;
  if (p.sx || p.img.width !== p.sw) ctx.drawImage(p.img, p.sx, 0, p.sw, p.sh, x, y, p.sw, p.sh);
  else ctx.drawImage(p.img, x, y);
}

// 对白回看历史：最近 HIST_MAX 页（换页时写入，H 回看面板读取；与新开 Dialog 无关，重复说的对白也会留下）
export const HIST_MAX = 240;
export const HIST = [];
export function getHistory() { return HIST; }
export function clearHistory() { HIST.length = 0; }

// 对话组件
export class Dialog {
  constructor(pages, opts = {}) {
    this.pages = pages.map((p) => (typeof p === "string" ? { who: "", t: p } : p));
    this.opts = Object.assign({ boxed: true, cps: 40, onDone: null, onPage: null }, opts);
    this.i = 0;
    this.open = true;
    this.shown = 0;
    this.t = 0;
    this.chars = this.pages[0].t;
    this.ff = false;       // 按住 Ctrl 快进：每帧补全并自动翻页（字号速度 40cps 在快进时不再生效）
    this._ffT = 0;
    this._logFor = -1;     // 已写入回看历史的页下标
  }
  _note() {
    if (this._logFor === this.i) return;
    this._logFor = this.i;
    const pg = this.pages[this.i];
    if (!pg) return;
    HIST.push({ who: pg.who || "", t: pg.t });
    if (HIST.length > HIST_MAX) HIST.splice(0, HIST.length - HIST_MAX);
  }
  setPage(i) {
    this.i = i;
    this.chars = this.pages[i].t;
    this.shown = 0;
    this.t = 0;
    this._ffT = 0;
    this._note();
  }
  get done() { return this.shown >= this.chars.length; }
  update(dt) {
    if (!this.open) return;
    if (this.ff) {
      // 快进：立刻补全当前页，短暂停留后自动翻页（不发提示音，也不逐字滴答）
      this.shown = this.chars.length;
      this.t += dt;
      this._ffT += dt;
      if (this._ffT >= 0.05) { this._ffT = 0; this.advance(true); }
      return;
    }
    this._ffT = 0;
    const before = Math.floor(this.shown);
    this.shown = Math.min(this.chars.length, this.shown + dt * this.opts.cps);
    const after = Math.floor(this.shown);
    if (after > before && after % 2 === 0) Snd.tick();
    this.t += dt;
  }
  advance(silent = false) {
    if (!this.open) return false;
    if (!silent) Snd.ok();
    if (!this.done) { this.shown = this.chars.length; return true; }
    if (this.i < this.pages.length - 1) {
      this.setPage(this.i + 1);
      if (this.opts.onPage) this.opts.onPage(this.i);
      return true;
    }
    this.open = false;
    if (this.opts.onDone) this.opts.onDone();
    return true;
  }
  jump(i, reveal = true) {
    this.i = Math.min(i, this.pages.length - 1);
    this.chars = this.pages[this.i].t;
    this.shown = reveal ? this.chars.length : 0;
    this.t = 0;
    this._ffT = 0;
    this._logFor = -1;
    this._note();
  }
  draw(ctx) {
    if (!this.open) return;
    this._note();
    const pg = this.pages[this.i];
    const visible = pg.t.slice(0, Math.floor(this.shown));
    const bl = Math.sin(this.t * 7) > 0;
    if (this.opts.boxed) {
      // 羊皮纸对话框
      ctx.fillStyle = "rgba(10,8,20,0.45)";
      ctx.fillRect(9, 113, 306, 68);
      box(ctx, 6, 108, 308, 68, PAPER, "#4b3a30", 2, rgba("#8a6c4a", 0.5));
      // 乌然 / 芙蕾雅的话：气泡左侧立半身像（初始表情或 ex 表情帧），文字区右移让位；其余角色/旁白保持原排版
      const portrait = portraitOf(pg.who, pg.ex);
      const hasP = !!portrait;
      const tx = hasP ? PORTRAIT_X + portrait.sw + PORTRAIT_GAP : 16;
      if (hasP) drawPortrait(ctx, portrait, PORTRAIT_X, PORTRAIT_BOTTOM - portrait.sh);
      if (pg.who) txt(ctx, "◆ " + pg.who, tx, 111, RED);
      const lines = wrap(ctx, visible, 300 - tx);
      // 带头像时文字区让窄到 218：4 行页行距压到 12、5 行页（仅芙蕾雅开场自述 1 页）压到 11 并整体上移，刚好不压框底
      const tight = hasP && lines.length > 3;
      if (pg.who) txt(ctx, "◆ " + pg.who, tx, tight ? 109 : 111, RED);
      const lh = tight ? (lines.length > 4 ? 11 : 12) : (lines.length > 3 ? 13 : 14);
      const ty = tight ? (lines.length > 4 ? 120 : 124) : 127;
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = INK;
      for (let k = 0; k < lines.length; k++) ctx.fillText(lines[k], tx, ty + k * lh);
      if (bl) tri(ctx, 301, 167, "down", 3.5, RED);
    } else {
      // 纯白之间：无框，文字直接落在白上；乌然 / 芙蕾雅的话同样在左侧立半身像
      const portrait = portraitOf(pg.who, pg.ex);
      let tx0 = 20, y0 = 124;
      if (portrait) {
        drawPortrait(ctx, portrait, PORTRAIT_X, PORTRAIT_BOTTOM - portrait.sh);
        tx0 = PORTRAIT_X + portrait.sw + PORTRAIT_GAP;
      }
      if (pg.who) {
        txt(ctx, "◆ " + pg.who, tx0, 108, RED);
        y0 = 125;
      }
      const lines = wrap(ctx, visible, portrait ? 300 - tx0 : 282);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = pg.who ? INK : INK2;
      for (let k = 0; k < lines.length; k++) ctx.fillText(lines[k], tx0, y0 + k * 14);
      if (bl) tri(ctx, 301, 172, "down", 3.5, INK3);
    }
  }
}
