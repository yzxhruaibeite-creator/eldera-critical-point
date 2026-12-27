// 封面：弗雷吉亚王都「千塔之城」→ 森之精灵王国「世界树都城」→ 魔导都市「拉比林斯」每 10 秒轮换底图（只换底图与副题）
// 章节入口：序章 + 「第一章 · 第一份委托」一档；第一章行右侧下三角（▼）点击展开次级清单（第二～四节 + 终幕），再点（▲）收起
// 折叠时面板只占两行（h=61），展开后缩进列出四节（h=113，与旧六档等高）；键盘选到次级项时自动展开
// v0.17：有检查点存档时右侧显示「继续上次」小卡片（C 键 / 点击）
import { W, H, txt, bigTxt, box, glow, rgba } from "./ui.js?v=150";
import { Snd } from "./audio.js?v=150";
import { G, VER } from "./state.js?v=150";
import { IMG } from "./assets.js?v=150";
import { saveInfo } from "./save.js?v=150";

// 章节入口（文字宽度按 12px 像素字体实测：标签 ≤120、说明 ≤132）
// 第一行序章；第二行「第一章 · 第一份委托」点行进入第一节、点行右侧 ▼ 展开次级清单（第二～终幕，缩进一层）
const ITEMS = [
  { label: "序章 · 异界之魂", desc: "纯白之间 · 荒野第一夜" },
  { label: "第一章 · 第一份委托", desc: "咨询所 → 灰泉镇" },
  { label: "第二节 · 带纹的钉", desc: "二更 · 搜证 · 对质" },
  { label: "第三节 · 迷途之雾", desc: "精灵边境 · 世界树" },
  { label: "第四节 · 树海之缚", desc: "验誓 · 驳斥 · 归途" },
  { label: "终幕 · 根下的星", desc: "潜入 · 三战 · 封印区" },
];
const SUB_FROM = 2;               // 次级清单从 ITEMS[2]（第二节）起
const FOLD_ROWS = 2;              // 折叠时只显示序章 + 第一章两行

// 面板：折叠时按两行算高度（61），展开时按六行算（113）；底部留一行说明
const PANEL = { x: 4, y: 52, w: 154 };
const ROW_Y0 = 70, ROW_H = 13;
const FOLD_ROW = 1;                       // 带 ▼ 的折叠行（第一章）
const TRI_X0 = 138, TRI_X1 = 156;         // 折叠行右侧三角的点击区（x），约 20×13
const GOLD = "#ffd98a", IVORY = "#fff4e0";
function panelH(exp) {
  const rows = exp ? ITEMS.length : FOLD_ROWS;
  return ROW_Y0 + rows * ROW_H + 17 - PANEL.y;
}
function shownRows(exp) { return exp ? ITEMS.length : FOLD_ROWS; }
const SWITCH_EVERY = 10;          // 底图每 10 秒轮换一次
const FADE = 0.9;                 // 轮换时的交叉淡入
const SAVE_CARD = { x: 212, y: 112, w: 96, h: 42 };   // 「继续上次」小卡片（右侧插图上方）
function inSaveCard(x, y) {
  const c = SAVE_CARD;
  return x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h;
}

// 三张轮换底图：各自有副题、呼吸光锚点与浮尘配色（只换底图与副题，菜单不动）
const BGS = [
  {
    img: "bgCover",
    title: "弗雷吉亚王都 · 千塔之城",
    glows: [
      { x: 238, y: 60, r: 15, c: "#8fe6f2", a: 0.10, sp: 1.7, ph: 0, d: 0.08 },
      { x: 236, y: 122, r: 15, c: "#ffb668", a: 0.07, sp: 2.2, ph: 1.1, d: 0.05 },
    ],
    motes: ["#9fe8f2", "#ffe39a", "#ffb9c4", "#d8fafc"],
  },
  {
    img: "bgCoverElf",
    title: "森之精灵王国 · 世界树都城",
    glows: [
      { x: 240, y: 92, r: 26, c: "#a8e8c8", a: 0.11, sp: 1.5, ph: 0.3, d: 0.06 },
      { x: 274, y: 124, r: 14, c: "#a8e0d0", a: 0.08, sp: 2.1, ph: 1.7, d: 0.05 },
      { x: 123, y: 148, r: 16, c: "#ffcf80", a: 0.10, sp: 1.9, ph: 0.7, d: 0.06 },
    ],
    motes: ["#ffe39a", "#c8f6e0", "#ffd0a0", "#d8f0a8"],
  },
  {
    img: "bgCoverLapins",
    title: "魔导都市 · 拉比林斯",
    glows: [
      { x: 190, y: 130, r: 22, c: "#7fe8ff", a: 0.12, sp: 1.6, ph: 0.2, d: 0.08 },
      { x: 240, y: 24, r: 15, c: "#bcd8ff", a: 0.09, sp: 2.3, ph: 1.4, d: 0.06 },
      { x: 38, y: 28, r: 12, c: "#9cc0ff", a: 0.06, sp: 1.4, ph: 0.9, d: 0.04 },
    ],
    motes: ["#8fe8ff", "#ffe39a", "#c8d8ff", "#ffd0f0"],
  },
];

function inPanel(x, y, exp) {
  return x >= PANEL.x && x <= PANEL.x + PANEL.w && y >= ROW_Y0 && y < ROW_Y0 + ROW_H * shownRows(exp);
}
function rowAt(x, y, exp) {
  if (!inPanel(x, y, exp)) return -1;
  return Math.min(shownRows(exp) - 1, Math.floor((y - ROW_Y0) / ROW_H));
}
// 第一章行右侧 ▼/▲ 三角的点击区（折叠与展开时都在这一小块）
function triAt(x, y) {
  const y0 = ROW_Y0 + FOLD_ROW * ROW_H;
  return x >= TRI_X0 && x <= TRI_X1 && y >= y0 && y < y0 + ROW_H;
}

// 直接进入第二节时：沿用「第一节已走完」的收束状态（协查函已到、镇子已查过一轮）
function seedAfterSection1() {
  G.s1.phase = "late";
  Object.keys(G.s1.flags).forEach((f) => { G.s1.flags[f] = true; });
  ["office", "town", "well"].forEach((p) => G.s1.intro.add(p));
  ["office:desk", "office:notice", "town:board", "town:stone", "town:well", "well:water", "well:nail", "town:post"]
    .forEach((k) => G.s1.seen.add(k));
  ["office:freya", "town:otto", "town:hagen", "town:mata", "town:marg", "town:tim", "town:freya"]
    .forEach((k) => G.s1.talked.add(k));
}

// 直接进入第三节时：视第一、二节均已走完（契约、案卷、章末旗标全部收束）
function seedBeforeSection3() {
  seedAfterSection1();
  ["receipt", "water", "rub", "marg", "tim", "hagen"].forEach((id) => G.s1b.ev.add(id));
  ["d1", "d2", "d3"].forEach((k) => G.s1b.derived.add(k));
  Object.keys(G.s1b.flags).forEach((f) => { G.s1b.flags[f] = true; });
  ["c1town", "c1well"].forEach((p) => G.s1b.intro.add(p));
}

// 直接进入第四节时：视前三节均已走完（第三节 11 旗标、9 条记事、4 处场景全收束）
function seedBeforeSection4() {
  seedBeforeSection3();
  Object.keys(G.s1c.flags).forEach((f) => { G.s1c.flags[f] = true; });
  ["off:letter", "off:archive", "off:route", "mist:blood", "mist:freya", "grove:tree", "grove:elder", "inner:seraphin", "inner:curse"]
    .forEach((k) => G.s1c.seen.add(k));
  ["c1off", "c1mist", "c1grove", "c1inner"].forEach((p) => G.s1c.intro.add(p));
}

// 直接进入终幕时：视前四节均已走完（第四节 9 证物 6 推证 8 旗标、四处开场白全收束）
function seedBeforeSection5() {
  seedBeforeSection4();
  Object.keys(G.s1d.flags).forEach((f) => { G.s1d.flags[f] = true; });
  ["rolls", "tear", "bell", "char", "root", "wheel", "alfu", "tia", "woen"].forEach((id) => G.s1d.ev.add(id));
  ["d1", "d2", "d3", "d4", "d5", "d6"].forEach((k) => G.s1d.derived.add(k));
  G.s1d.perfect = 3;
  ["c1court", "c1bridge", "c1dead", "c1oath", "c1carriage"].forEach((p) => G.s1d.intro.add(p));
}

function drawMotes(ctx, list, t) {
  for (const m of list) {
    const a = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(t * 2.2 + m.p));
    ctx.fillStyle = rgba(m.c, a);
    ctx.fillRect(Math.round(m.x), Math.round(m.y), m.r, m.r);
  }
}

export const Cover = {
  enter(p = {}) {
    this.t = 0;
    this.sel = Math.max(0, Math.min(ITEMS.length - 1, p.sel ?? 0));
    this.exp = !!p.exp || this.sel >= SUB_FROM;   // 默认折叠；若直接选中次级项则展开
    this.hoverTri = false;
    this.busy = false;
    this.save = saveInfo();          // 有检查点存档时显示「继续上次」
    this.hoverSave = false;
    this.bgIdx = ((Number(p.bg) || 0) % BGS.length + BGS.length) % BGS.length;
    this.prevBg = this.bgIdx;
    this.rotT = 0;
    this.bgFade = 1;
    this.motes = Array.from({ length: 18 }, () => ({
      x: 156 + Math.random() * 158,
      y: 54 + Math.random() * 92,
      s: 2 + Math.random() * 4.5,
      p: Math.random() * 6.283,
      c: BGS[this.bgIdx].motes[Math.floor(Math.random() * 4)],
      r: Math.random() < 0.3 ? 2 : 1,
    }));
    Snd.ambient(false);
    Snd.cover(true);
  },

  switchBg() {
    this.prevBg = this.bgIdx;
    this.bgIdx = (this.bgIdx + 1) % BGS.length;
    this.bgFade = 0;
    const pal = BGS[this.bgIdx].motes;
    for (const m of this.motes) m.c = pal[Math.floor(Math.random() * pal.length)];
  },

  update(dt) {
    this.t += dt;
    this.rotT += dt;
    if (this.rotT >= SWITCH_EVERY) {
      this.rotT -= SWITCH_EVERY;
      this.switchBg();
    }
    if (this.bgFade < 1) this.bgFade = Math.min(1, this.bgFade + dt / FADE);
    for (const m of this.motes) {
      m.y -= m.s * dt * 2.4;
      m.x += Math.sin(this.t * 0.8 + m.p) * dt * 3.2;
      if (m.y < 48) { m.y = 146 + Math.random() * 8; m.x = 156 + Math.random() * 158; }
    }
  },

  // 第一章行的 ▼/▲：展开 / 收起次级清单（收起时若选中项在次级里，回到第一章行）
  toggleExp() {
    this.exp = !this.exp;
    if (!this.exp && this.sel >= SUB_FROM) this.sel = FOLD_ROW;
    Snd.move();
  },

  choose(i) {
    if (this.busy || this.t < 0.12) return;
    this.busy = true;
    Snd.ok();
    Snd.stopBgm();
    if (i === 0) {
      G.reset();
      G.goto("prologue", {});
    } else if (i === 1) {
      // 直接进第一章第一节：法则亲和取白昼之星（露米娜），其余从零开始
      G.reset();
      G.chosen = 0;
      G.goto("office", {});
    } else if (i === 2) {
      G.reset();
      G.chosen = 0;
      seedAfterSection1();
      G.goto("c1town", {});
    } else if (i === 3) {
      G.reset();
      G.chosen = 0;
      seedBeforeSection3();
      G.goto("c1off", {});
    } else if (i === 4) {
      G.reset();
      G.chosen = 0;
      seedBeforeSection4();
      G.goto("c1court", {});
    } else {
      G.reset();
      G.chosen = 0;
      seedBeforeSection5();
      G.goto("c1shelter", {});
    }
  },

  // 继续上次：按检查点快照还原状态并淡入保存时的场景
  chooseSaved() {
    if (this.busy || this.t < 0.12) return;
    this.save = saveInfo();
    if (!this.save) { G.toastMsg("还没有自动存档", 2.2); return; }
    this.busy = true;
    Snd.ok();
    Snd.stopBgm();
    if (G.continueSaved && G.continueSaved()) return;
    this.busy = false;
    G.toastMsg("存档无法读取", 2.2);
  },

  key(k) {
    if (this.busy) return;
    if (k === "c") { this.chooseSaved(); return; }
    if (k === "up" || k === "left") {
      // 展开状态下在第一章行按左/上：先收起次级清单（不换选中项）
      if (k === "left" && this.exp && this.sel === FOLD_ROW) { this.exp = false; Snd.move(); return; }
      this.sel = (this.sel + ITEMS.length - 1) % ITEMS.length; Snd.move();
    } else if (k === "down" || k === "right") {
      this.sel = (this.sel + 1) % ITEMS.length; Snd.move();
    } else if (k === "enter" || k === "e") {
      this.choose(this.sel);
      return;
    } else if (k >= "1" && k <= String(ITEMS.length)) {
      this.choose(+k - 1);
      return;
    }
    // 键盘选到次级项（第二～终幕）时自动展开，选到前两行不自动收起
    if (this.sel >= SUB_FROM) this.exp = true;
  },

  pointer(type, x, y) {
    if (this.busy) return;
    const onCard = !!this.save && inSaveCard(x, y);
    const onTri = !onCard && triAt(x, y);
    if (type === "move") {
      if (onCard !== this.hoverSave) { this.hoverSave = onCard; if (onCard) Snd.move(); }
      if (onTri !== this.hoverTri) { this.hoverTri = onTri; if (onTri) Snd.move(); }
      if (onCard) return;
    } else if (type === "down") {
      if (onCard) { this.chooseSaved(); return; }
      if (onTri) { this.sel = FOLD_ROW; this.toggleExp(); return; }
    }
    const hit = rowAt(x, y, this.exp);
    if (type === "move") {
      if (hit >= 0 && hit !== this.sel) { this.sel = hit; Snd.move(); }
    } else if (type === "down") {
      if (hit >= 0) { this.sel = hit; this.choose(hit); }
    }
  },

  drawBgLayer(ctx, bg, alpha) {
    if (alpha <= 0) return;
    const im = IMG[bg.img];
    if (!im || !im.width) { ctx.fillStyle = "#14112c"; ctx.fillRect(0, 0, W, H); return; }
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, 0, 0, W, H);
    ctx.globalAlpha = 1;
  },

  drawSub(ctx, title, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    // 副题两侧的细线（按文字实测宽度让位）
    ctx.font = "12px 'Fusion Pixel 12', 'SimSun', monospace";
    const tw = Math.ceil(ctx.measureText(title).width);
    const gap = Math.round(160 - tw / 2) - 10;
    ctx.fillStyle = rgba("#ffd98a", 0.34);
    if (gap > 20) {
      ctx.fillRect(8, 41, gap - 8, 1);
      ctx.fillRect(320 - gap, 41, gap - 8, 1);
    }
    ctx.fillStyle = rgba("#ffd98a", 0.7);
    ctx.fillRect(gap - 2, 40, 2, 3);
    ctx.fillRect(320 - gap, 40, 2, 3);
    txt(ctx, title, 161, 36, "rgba(8,6,18,0.85)", "center");
    txt(ctx, title, 160, 35, GOLD, "center");
    ctx.restore();
  },

  draw(ctx) {
    const cur = BGS[this.bgIdx], prev = BGS[this.prevBg];
    const k = this.bgFade;
    this.drawBgLayer(ctx, cur, 1);
    if (k < 1) this.drawBgLayer(ctx, prev, 1 - k);

    // 呼吸光（随底图切换；轮换时新旧两组按进度交叉）
    const drawGlows = (bg, w) => {
      for (const g of bg.glows) {
        const p = 0.5 + 0.5 * Math.sin(this.t * g.sp + g.ph);
        const a = (g.a + g.d * p) * w;
        if (a > 0.004) glow(ctx, g.x, g.y, g.r + 3 * p, g.c, a);
      }
    };
    if (k > 0) drawGlows(cur, k);
    if (k < 1) drawGlows(prev, 1 - k);

    // 升起的魔力浮尘
    drawMotes(ctx, this.motes, this.t);

    // 上下压暗，托住标题与底栏提示
    const gt = ctx.createLinearGradient(0, 0, 0, 58);
    gt.addColorStop(0, "rgba(7,5,16,0.66)"); gt.addColorStop(0.7, "rgba(7,5,16,0.28)"); gt.addColorStop(1, "rgba(7,5,16,0)");
    ctx.fillStyle = gt; ctx.fillRect(0, 0, W, 58);
    const gb = ctx.createLinearGradient(0, 152, 0, H);
    gb.addColorStop(0, "rgba(7,5,16,0)"); gb.addColorStop(1, "rgba(7,5,16,0.82)");
    ctx.fillStyle = gb; ctx.fillRect(0, 152, W, H - 152);

    // 标题（不随底图变化）
    bigTxt(ctx, "艾尔德拉 · 临界点", 162, 8, "rgba(8,6,18,0.88)", 2);
    bigTxt(ctx, "艾尔德拉 · 临界点", 160, 6, IVORY, 2);
    // 副题：只随底图换
    if (k >= 1) this.drawSub(ctx, cur.title, 1);
    else {
      this.drawSub(ctx, prev.title, 1 - k);
      this.drawSub(ctx, cur.title, k);
    }

    // ---------------- 章节菜单（左下：序章 + 第一章折叠行；▼ 展开第二～终幕的次级清单）
    const exp = this.exp, rows = shownRows(exp);
    const pH = panelH(exp);
    box(ctx, PANEL.x, PANEL.y, PANEL.w, pH, "rgba(10,8,22,0.76)", "rgba(255,217,138,0.42)", 1, "rgba(255,217,138,0.12)");
    txt(ctx, "选择章节", 12, PANEL.y + 4, GOLD);
    ctx.fillStyle = rgba("#ffd98a", 0.3); ctx.fillRect(68, PANEL.y + 10, 80, 1);
    // 顶部小饰角
    ctx.fillStyle = rgba("#ffd98a", 0.6); ctx.fillRect(8, PANEL.y + 10, 2, 2); ctx.fillRect(146, PANEL.y + 10, 2, 2);

    // 次级清单的缩进导引线（展开时贯穿四个子项）
    if (exp) {
      ctx.fillStyle = rgba("#ffd98a", 0.16);
      ctx.fillRect(20, ROW_Y0 + ROW_H * SUB_FROM + 1, 1, ROW_H * (ITEMS.length - SUB_FROM) - 3);
    }

    for (let i = 0; i < rows; i++) {
      const y0 = ROW_Y0 + i * ROW_H;
      const on = i === this.sel;
      const sub = i >= SUB_FROM;               // 次级清单：缩进、左边一条细导引线
      const lx = sub ? 32 : 22;
      if (on) {
        ctx.fillStyle = rgba("#ffd98a", 0.14); ctx.fillRect(sub ? 18 : 6, y0, sub ? 138 : 150, ROW_H);
        ctx.fillStyle = rgba("#ffd98a", 0.92); ctx.fillRect(sub ? 17 : 5, y0 + 1, 2, ROW_H - 2);
        // 光标（朝右的小三角）
        const cx = sub ? 22 : 11;
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.moveTo(cx, y0 + 2.5); ctx.lineTo(cx + 7, y0 + 6.5); ctx.lineTo(cx, y0 + 10.5);
        ctx.closePath(); ctx.fill();
        txt(ctx, ITEMS[i].label, lx, y0 + 2, IVORY);
      } else {
        txt(ctx, ITEMS[i].label, lx, y0 + 2, sub ? "#a99cc0" : "#b6a9c6");
      }
      if (i < rows - 1) {
        ctx.fillStyle = rgba("#ffd98a", 0.1); ctx.fillRect(sub || i + 1 >= SUB_FROM ? 20 : 10, y0 + ROW_H - 0.5, sub || i + 1 >= SUB_FROM ? 132 : 142, 1);
      }
      // 第一章行右侧的折叠三角：折叠 ▼（朝下，点了展开）/ 展开 ▲（朝上，点了收起）
      if (i === FOLD_ROW) {
        const hot = this.hoverTri;
        if (hot) {
          ctx.fillStyle = rgba("#ffd98a", 0.16); ctx.fillRect(TRI_X0, y0 + 1, TRI_X1 - TRI_X0 - 2, ROW_H - 2);
          ctx.fillStyle = rgba("#ffd98a", 0.5); ctx.fillRect(TRI_X0, y0 + 1, 1, ROW_H - 2);
        }
        ctx.fillStyle = hot ? GOLD : "#d9c08a";
        ctx.beginPath();
        if (exp) { ctx.moveTo(145, y0 + 8); ctx.lineTo(153, y0 + 8); ctx.lineTo(149, y0 + 3); }
        else { ctx.moveTo(145, y0 + 4); ctx.lineTo(153, y0 + 4); ctx.lineTo(149, y0 + 9); }
        ctx.closePath(); ctx.fill();
      }
    }
    // 分隔线 + 当前项说明
    const rowsBottom = ROW_Y0 + rows * ROW_H;
    ctx.fillStyle = rgba("#ffd98a", 0.22); ctx.fillRect(10, rowsBottom, 142, 1);
    txt(ctx, ITEMS[this.sel].desc, 12, rowsBottom + 4, "#d9c8a6");

    // 「继续上次」小卡片（有检查点存档时）
    if (this.save) {
      const c = SAVE_CARD, on = this.hoverSave;
      box(ctx, c.x, c.y, c.w, c.h,
        on ? "rgba(24,18,42,0.94)" : "rgba(10,8,22,0.84)",
        on ? "rgba(255,217,138,0.95)" : "rgba(255,217,138,0.55)", 1,
        on ? "rgba(255,217,138,0.30)" : "rgba(255,217,138,0.14)");
      const cx = c.x + c.w / 2;
      txt(ctx, "继续上次", cx, c.y + 5, on ? IVORY : GOLD, "center");
      txt(ctx, this.save.short, cx, c.y + 18, IVORY, "center");
      txt(ctx, this.save.time, cx, c.y + 30, "#b6a9c6", "center");
    }

    // 版本 / 底栏提示
    txt(ctx, VER, 313, 4, "rgba(255,243,220,0.55)", "right");
    const hint = this.save
      ? "↑↓ 选择 · Enter 进入 · C 继续上次 · P 帮助"
      : "↑↓ 选择 · Enter / 点击 进入 · P 帮助";
    txt(ctx, hint, 161, 167, "rgba(8,6,18,0.85)", "center");
    txt(ctx, hint, 160, 166, "rgba(255,230,196,0.86)", "center");
  },
};
