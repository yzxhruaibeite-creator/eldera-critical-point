// 第二章 · 雾中四客（序 · 明早有雾）：六处场景的自由探索运行器
// 数据（观察点 / 人物 / 闸口 / 战斗）都在 story2.js；本文件只管走位、交互、绘制。
// 流程：档案塔（净奈落魔兵）→ 夜市（净裂隙之眼）→ 迷途之雾 → 影蕈海（行者 + 菌王使徒）→ 欧拉迷宫（石卫 + 迷宫之主投影）→ 魔界之门前 → 第二章结局卡。
import { W, txt, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG, drawNpc } from "./assets.js";
import { AFF } from "./data.js";
import { CH2, CH2_WIN_TOAST } from "./story2.js";

const LOOK_N = Object.keys(CH2.look).length;   // 观察点总数（手记 x/10）
const TALK_N = Object.keys(CH2.talk).length;   // 对白总数（手记 x/8）
const TALK_WHO = { aila: "艾拉", aque: "阿雀", aer: "艾尔", teller: "半页先生", traveller: "斗笠旅人" };

// 每处场景的走位范围、出生点、NPC 与调查点（坐标按 320×180 逻辑像素量出）
const PLACES = {
  archive: {
    bg: "bgArchive", tune: "office",
    bounds: { x0: 24, x1: 306, y0: 128, y1: 168 }, spawn: { x: 50, y: 142 }, afterSpawn: { x: 38, y: 142 },
    npcs: [{ idx: 1, x: 250, y: 134 }, { idx: 7, x: 216, y: 140 }],
    objs: [
      { id: "chart", ax: 284, ay: 140, r: 22, mx: 288, my: 92, label: "看旧星图（书案）" },
      { id: "ledger", ax: 92, ay: 140, r: 22, mx: 92, my: 92, label: "翻借阅簿（书架边）" },
      { id: "aila", ax: 250, ay: 142, r: 18, mx: 250, my: 106, label: "和艾拉说话" },
      { id: "aque", ax: 216, ay: 148, r: 18, mx: 216, my: 112, label: "和阿雀说话" },
      { id: "exit", ax: 32, ay: 140, r: 24, mx: 26, my: 84, label: "下楼梯 · 回雾里" },
    ],
  },
  market: {
    bg: "bgMarket", tune: "roof",
    bounds: { x0: 22, x1: 302, y0: 130, y1: 170 }, spawn: { x: 26, y: 158 }, afterSpawn: { x: 288, y: 152 },
    npcs: [{ idx: 2, x: 238, y: 126 }, { idx: 9, x: 46, y: 132 }, { idx: 8, x: 140, y: 134 }],
    objs: [
      { id: "aer", ax: 238, ay: 142, r: 20, mx: 226, my: 96, label: "问艾尔（紫棚算命摊）" },
      { id: "traveller", ax: 46, ay: 144, r: 20, mx: 46, my: 104, label: "和斗笠旅人说话（红棚）" },
      { id: "teller", ax: 140, ay: 146, r: 17, mx: 140, my: 112, label: "听半页先生说书（绿棚前）" },
      { id: "tavern", ax: 180, ay: 146, r: 17, mx: 178, my: 112, label: "看酒馆的赊账板（绿棚下）" },
      { id: "exit", ax: 296, ay: 152, r: 24, mx: 306, my: 104, label: "往北出夜市 · 去世界树边界" },
    ],
  },
  mist: {
    bg: "bgMist", tune: "tower",
    bounds: { x0: 18, x1: 306, y0: 134, y1: 172 }, spawn: { x: 24, y: 154 }, afterSpawn: { x: 26, y: 154 },
    npcs: [],
    objs: [
      { id: "flag", ax: 44, ay: 146, r: 22, mx: 37, my: 96, label: "看雾里的旧路牌" },
      { id: "prints", ax: 118, ay: 154, r: 24, mx: 118, my: 148, label: "看地上的脚印" },
      { id: "page", ax: 208, ay: 142, r: 20, mx: 212, my: 118, label: "看石柱根下的纸页" },
      { id: "exit", ax: 296, ay: 154, r: 24, mx: 306, my: 112, label: "往亮处走 · 雾散开的地方" },
    ],
  },
  shroom: {
    bg: "bgShroom", tune: "vault",
    bounds: { x0: 20, x1: 304, y0: 128, y1: 170 }, spawn: { x: 30, y: 150 }, afterSpawn: { x: 258, y: 146 },
    npcs: [{ idx: 1, x: 62, y: 132 }],
    objs: [
      { id: "aila", ax: 70, ay: 142, r: 20, mx: 62, my: 104, label: "和艾拉说话" },
      { id: "lamp", ax: 246, ay: 142, r: 16, mx: 246, my: 112, label: "看紫菌根边的旧提灯" },
      { id: "purple", ax: 286, ay: 142, r: 20, mx: 276, my: 86, label: "靠近那朵紫菌" },
    ],
  },
  labyrinth: {
    bg: "bgLabyrinth", tune: "vault",
    bounds: { x0: 22, x1: 300, y0: 128, y1: 170 }, spawn: { x: 60, y: 160 }, afterSpawn: { x: 160, y: 150 },
    npcs: [{ idx: 1, x: 64, y: 136 }],
    objs: [
      { id: "mural", ax: 44, ay: 144, r: 20, mx: 34, my: 92, label: "看石壁上的浮雕" },
      { id: "aila", ax: 84, ay: 146, r: 18, mx: 64, my: 108, label: "和艾拉说话" },
      { id: "dial", ax: 150, ay: 154, r: 18, mx: 150, my: 152, label: "看石廊里的铜星盘" },
      { id: "arch", ax: 164, ay: 130, r: 22, mx: 160, my: 82, label: "走向尽头的拱门" },
    ],
  },
  gate: {
    bg: "bgGate", tune: "tower",
    bounds: { x0: 22, x1: 298, y0: 132, y1: 170 }, spawn: { x: 40, y: 154 }, afterSpawn: { x: 58, y: 154 },
    npcs: [{ idx: 1, x: 84, y: 140 }],
    objs: [
      { id: "aila", ax: 88, ay: 146, r: 20, mx: 84, my: 112, label: "和艾拉说话" },
      { id: "circle", ax: 150, ay: 164, r: 22, mx: 160, my: 158, label: "看祭坛上的圆阵" },
      { id: "door", ax: 160, ay: 134, r: 24, mx: 160, my: 66, label: "走向那扇门" },
    ],
  },
};

// 半透明的雾带（夜市 / 迷途之雾 / 影蕈海）
function drawFog(ctx, t, base, y0 = 108, rows = 3) {
  for (let b = 0; b < rows; b++) {
    const alpha = base + 0.025 * Math.sin(t * 0.7 + b);
    ctx.fillStyle = `rgba(198,206,236,${alpha})`;
    for (let x = 0; x < W; x += 2) {
      const yy = y0 + b * 19 + Math.sin((x + t * (9 + b * 5)) * 0.028 + b * 1.3) * (2 + b);
      ctx.fillRect(x, yy, 2, 13);
    }
  }
}

// 迷途之雾：四双旧靴印 + 一双新布鞋印
const PRINTS = [[92, 158], [100, 156], [108, 160], [116, 154], [124, 158], [132, 152], [140, 156], [148, 150]];
function drawPrints(ctx) {
  for (let i = 0; i < PRINTS.length; i++) {
    const [x, y] = PRINTS[i];
    ctx.fillStyle = i % 2 ? "rgba(14,20,24,0.62)" : "rgba(10,16,20,0.62)";
    ctx.fillRect(x, y, 3, 2);
    ctx.fillRect(x + 1, y - 2, 1, 2);
    ctx.fillRect(x + 5, y - 4, 3, 2);
    ctx.fillRect(x + 6, y - 6, 1, 2);
  }
  // 布鞋印：窄一些，踩得更急
  ctx.fillStyle = "rgba(40,32,34,0.55)";
  for (const [x, y] of [[104, 164], [112, 162], [120, 165], [128, 160]]) {
    ctx.fillRect(x, y, 2, 1);
    ctx.fillRect(x + 3, y - 3, 2, 1);
  }
}

// 欧拉迷宫：铜星盘
function drawDial(ctx, cx, cy, t) {
  ctx.save();
  const p = 0.55 + 0.25 * Math.sin(t * 2.4);
  ctx.strokeStyle = `rgba(206,168,96,${p})`;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, 13, 5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(206,168,96,${p * 0.55})`;
  ctx.beginPath(); ctx.ellipse(cx, cy, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "rgba(246,222,150,0.95)";
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
  ctx.restore();
}

// 魔界之门前：四位守夜人（旧袍、木腰牌）
const WATCH_X = [126, 144, 162, 180];
function drawWatchers(ctx, t) {
  for (let i = 0; i < 4; i++) {
    const x = WATCH_X[i] + Math.round(Math.sin(t * 0.8 + i * 1.1) * 0.7);
    const y = 122;
    ctx.fillStyle = "#1a1430";
    ctx.beginPath();
    ctx.moveTo(x, y - 23); ctx.lineTo(x + 5, y - 15); ctx.lineTo(x + 6, y - 1); ctx.lineTo(x - 6, y - 1); ctx.lineTo(x - 5, y - 15);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 23, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2a2148";
    ctx.fillRect(x - 4, y - 16, 8, 1);
    // 腰牌：木牌上一个「五」
    ctx.fillStyle = "#c9a26a";
    ctx.fillRect(x - 2, y - 11, 4, 5);
    ctx.fillStyle = "#5a3d22";
    ctx.fillRect(x - 1, y - 10, 2, 1); ctx.fillRect(x - 1, y - 8, 2, 1); ctx.fillRect(x, y - 10, 1, 3);
  }
}

export const Chapter2 = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    this.busy = false;
    const place = p.place || G.ch2.place || "archive";
    const fresh = place !== this.place;
    this.place = place;
    G.ch2.place = place;
    const P = PLACES[place];

    if (!p.keep || !this.h || fresh) {
      const sp = (p.fromBattle && P.afterSpawn) || P.spawn;
      this.h = { x: sp.x, y: sp.y, dir: p.fromBattle ? "down" : "right", frame: 0, animT: 0 };
      if (p.near && !p.fromBattle) {
        const o = P.objs.find((x) => x.id === p.near);
        if (o) { this.h.x = o.ax; this.h.y = Math.min(P.bounds.y1, Math.max(P.bounds.y0, o.ay)); }
      }
    }
    this.mx = this.h.x - 10;
    this.my = this.h.y - 24;

    if (place === "shroom") {
      this.spores = Array.from({ length: 24 }, () => ({
        x: Math.random() * W, y: 54 + Math.random() * 110, v: 4 + Math.random() * 8, p: Math.random() * 6.28,
      }));
    }
    if (place === "market") {
      this.mist = Array.from({ length: 10 }, () => ({
        x: Math.random() * W, y: 100 + Math.random() * 60, v: 5 + Math.random() * 7, p: Math.random() * 6.28,
      }));
    }

    Snd.ambient(false);
    if (P.tune === "office") Snd.office(true);
    else if (P.tune === "roof") Snd.roof(true);
    else if (P.tune === "vault") Snd.vault(true);
    else Snd.tower(true);

    if (!G.ch2.intro.has(place)) {
      G.ch2.intro.add(place);
      if (!p.noIntro) this.dlg = new Dialog(CH2.intro[place]);
    }
    if (p.noIntro) G.ch2.intro.add(place);
  },

  objs() {
    const pl = this.place, P = PLACES[pl], clr = G.ch2.cleared;
    return P.objs.map((o) => {
      let { id, label, mx, my } = o;
      if (pl === "archive" && id === "exit" && clr.has("nether")) label = "下楼 · 去下城区夜市";
      if (pl === "market" && id === "exit" && clr.has("rift")) label = "往北出夜市 · 去世界树边界";
      if (pl === "shroom" && id === "purple" && clr.has("tendril")) { id = "stairs"; label = "下石阶 · 欧拉迷宫"; my = 100; }
      if (pl === "labyrinth" && id === "arch" && clr.has("labyrinth")) label = "穿过拱门 · 去路的尽头";
      return { ...o, id, label, mx, my };
    });
  },

  findNear() {
    let best = null, bd = 1e9;
    for (const o of this.objs()) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.15);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    return best;
  },

  mark(kind, key) {
    const set = kind === "look" ? G.ch2.seen : G.ch2.talked;
    if (set.has(key)) return;
    set.add(key);
    Snd.stamp();
    Snd.paper();
    G.toastMsg(kind === "look"
      ? "手记 · 观察 " + G.ch2.seen.size + "/" + LOOK_N + " · 已记下"
      : "手记 · 对白 " + G.ch2.talked.size + "/" + TALK_N + " · 已记下", 2.8);
  },

  observe(kind, key) {
    const set = kind === "look" ? G.ch2.seen : G.ch2.talked;
    const nid = key.split(":")[1];
    if (set.has(key)) {
      const rep = kind === "look" ? CH2.lookRepeat[key] : CH2.talk[key].repeat;
      this.dlg = new Dialog([{ who: kind === "talk" ? (TALK_WHO[nid] || "") : "", t: rep }]);
      return;
    }
    const pages = kind === "look" ? CH2.look[key] : CH2.talk[key].first;
    this.dlg = new Dialog(pages, { onDone: () => this.mark(kind, key) });
  },

  // 过渡对白 → 进战斗 或 走 onDone（不传 battle 时）
  cut(key, battle, onDone) {
    this.busy = true;
    this.dlg = new Dialog(CH2.cut[key], {
      onDone: () => {
        this.dlg = null;
        if (battle) G.goto("battle", battle);
        else if (onDone) onDone();
      },
    });
  },

  interact() {
    const n = this.near;
    if (!n || this.busy || (this.dlg && this.dlg.open)) return;
    Snd.ok();
    const pl = this.place, clr = G.ch2.cleared, seen = G.ch2.seen, talked = G.ch2.talked;
    const lk = pl + ":" + n.id;

    if (CH2.look[lk]) { this.observe("look", lk); return; }
    if (CH2.talk[lk]) { this.observe("talk", lk); return; }

    if (pl === "archive" && n.id === "exit") {
      if (clr.has("nether")) { this.busy = true; G.goto("ch2", { place: "market" }); return; }
      if (seen.has("archive:chart") && seen.has("archive:ledger")) this.cut("archive:breach", { id: "nether" });
      else this.dlg = new Dialog(CH2.hint["archive:exit"]);
      return;
    }
    if (pl === "market" && n.id === "exit") {
      if (clr.has("rift")) { this.busy = true; G.goto("ch2", { place: "mist" }); return; }
      if (talked.has("market:aer") && talked.has("market:teller")) this.cut("market:rift", { id: "rift" });
      else this.dlg = new Dialog(CH2.hint["market:exit"]);
      return;
    }
    if (pl === "mist" && n.id === "exit") {
      if (seen.has("mist:flag") && seen.has("mist:prints") && seen.has("mist:page")) {
        this.busy = true;
        G.goto("ch2", { place: "shroom" });
      } else this.dlg = new Dialog(CH2.hint["mist:exit"]);
      return;
    }
    if (pl === "shroom" && (n.id === "purple" || n.id === "stairs")) {
      if (clr.has("tendril")) { this.busy = true; G.goto("ch2", { place: "labyrinth" }); return; }
      this.cut("shroom:walker", { id: "walker" });
      return;
    }
    if (pl === "labyrinth" && n.id === "arch") {
      if (clr.has("labyrinth")) { this.busy = true; G.goto("ch2", { place: "gate" }); return; }
      this.cut("labyrinth:guard", { id: "sentinel" });
      return;
    }
    if (pl === "gate" && n.id === "door") {
      this.cut("gate:door", null, () => G.goto("ending", { ch2: true }));
    }
  },

  update(dt) {
    this.t += dt;
    const h = this.h;
    const P = PLACES[this.place];

    if (this.spores) {
      for (const s of this.spores) {
        s.y -= s.v * dt;
        s.x += Math.sin(this.t * 0.8 + s.p) * 4 * dt;
        if (s.y < 48) { s.y = 160 + Math.random() * 12; s.x = 16 + Math.random() * 288; }
      }
    }
    if (this.mist) {
      for (const s of this.mist) {
        s.x += s.v * dt;
        if (s.x > W + 6) { s.x = -6; s.y = 104 + Math.random() * 58; }
      }
    }

    if (this.later) {
      this.later.t -= dt;
      if (this.later.t <= 0) { const fn = this.later.fn; this.later = null; fn(); return; }
    }

    if (this.dlg && this.dlg.open) {
      this.dlg.update(dt);
      h.frame = 0; h.animT = 0;
      return;
    }
    if (this.dlg && !this.dlg.open) this.dlg = null;
    if (this.busy) return;

    let dx = 0, dy = 0;
    if (G.held.has("ArrowLeft") || G.held.has("KeyA")) dx -= 1;
    if (G.held.has("ArrowRight") || G.held.has("KeyD")) dx += 1;
    if (G.held.has("ArrowUp") || G.held.has("KeyW")) dy -= 1;
    if (G.held.has("ArrowDown") || G.held.has("KeyS")) dy += 1;
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
    if (dx !== 0 || dy !== 0) {
      h.x = Math.max(P.bounds.x0, Math.min(P.bounds.x1, h.x + dx * 54 * dt));
      h.y = Math.max(P.bounds.y0, Math.min(P.bounds.y1, h.y + dy * 36 * dt));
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
    if (this.busy) return;
    if (k === "enter" || k === "e") { if (this.near) this.interact(); return; }
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "ch2" }); }
  },

  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (type === "down" && this.near && !this.busy) {
      const d = Math.hypot(x - this.near.mx, y - this.near.my);
      if (d < 22 || y > 166) this.interact();
    }
  },

  // ---- 每处场景的光影 / 贴地装饰
  drawFx(ctx) {
    const t = this.t, pl = this.place;
    if (pl === "archive") {
      glow(ctx, 303, 84, 15, "#ffd98a", 0.16 + 0.05 * Math.sin(t * 2.6));
      glow(ctx, 150, 52, 28, "#9fb4e8", 0.07 + 0.025 * Math.sin(t * 1.7));
    } else if (pl === "market") {
      glow(ctx, 32, 88, 16, "#ffcf88", 0.13 + 0.04 * Math.sin(t * 2.4));
      glow(ctx, 158, 90, 16, "#ffcf88", 0.12 + 0.04 * Math.sin(t * 3.1 + 1));
      glow(ctx, 222, 96, 14, "#7fd0ff", 0.2 + 0.08 * Math.sin(t * 2.2));
      drawFog(ctx, t, 0.07, 114, 2);
      for (const s of this.mist || []) {
        ctx.fillStyle = "rgba(200,208,240,0.10)";
        ctx.fillRect(Math.round(s.x), Math.round(s.y + Math.sin(t + s.p) * 3), 14, 2);
      }
    } else if (pl === "mist") {
      glow(ctx, 166, 66, 34, "#9fdcc0", 0.07 + 0.03 * Math.sin(t * 1.3));
      glow(ctx, 40, 100, 12, "#ffe08a", 0.14 + 0.05 * Math.sin(t * 2.8));
      drawPrints(ctx);
      drawFog(ctx, t, 0.15, 108, 3);
      drawFog(ctx, t * 0.7 + 3, 0.10, 122, 2);
    } else if (pl === "shroom") {
      glow(ctx, 46, 60, 30, "#7fe6d0", 0.09 + 0.03 * Math.sin(t * 1.8));
      glow(ctx, 276, 72, 28, "#c48cff", 0.12 + 0.04 * Math.sin(t * 2.3));
      glow(ctx, 246, 112, 8, "#ffd98a", 0.08);
      drawFog(ctx, t, 0.05, 120, 2);
      for (const s of this.spores || []) {
        const a = 0.35 + 0.3 * Math.sin(t * 2 + s.p);
        ctx.fillStyle = `rgba(150,240,220,${a.toFixed(2)})`;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
      }
    } else if (pl === "labyrinth") {
      glow(ctx, 160, 100, 30, "#a468e0", 0.12 + 0.04 * Math.sin(t * 2.0));
      glow(ctx, 68, 70, 10, "#ff6ad0", 0.1 + 0.05 * Math.sin(t * 3.4));
      drawDial(ctx, 150, 154, t);
    } else if (pl === "gate") {
      glow(ctx, 157, 52, 36, "#c06ae0", 0.17 + 0.05 * Math.sin(t * 2.6));
      glow(ctx, 92, 104, 10, "#e08cff", 0.12 + 0.05 * Math.sin(t * 3.1 + 1));
      glow(ctx, 230, 104, 10, "#e08cff", 0.12 + 0.05 * Math.sin(t * 2.9 + 2));
      drawWatchers(ctx, t);
      ctx.save();
      ctx.strokeStyle = `rgba(196,126,240,${(0.32 + 0.18 * Math.sin(t * 2.2)).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(160, 150, 68, 16, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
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
      txt(ctx, CH2.places[this.place].tag + " · WASD 行走 · E 查看 · Tab 手记", 10, 168, "#9c8dbb");
    }
  },

  draw(ctx) {
    const P = PLACES[this.place], h = this.h;
    ctx.drawImage(IMG[P.bg], 0, 0);
    this.drawFx(ctx);

    for (const n of P.npcs) drawNpc(ctx, n.idx, n.x, n.y);

    // 目标标记
    if (this.near && !(this.dlg && this.dlg.open) && !this.busy) {
      const o = this.near;
      const bob = Math.sin(this.t * 4) * 1.8;
      glow(ctx, o.mx, o.my + bob, 13, "#ffd98a", 0.26);
      tri(ctx, o.mx, o.my + bob + 1, "down", 5.0, "rgba(22,15,30,0.9)");
      tri(ctx, o.mx, o.my + bob, "down", 3.5, "#ffe2a6");
    }

    this.drawStrip(ctx);

    // 顶部信息条：地名 / 小标题
    const pl = CH2.places[this.place];
    rect(ctx, 6, 5, 148, 17, "rgba(11,9,24,0.6)");
    txt(ctx, pl.name, 12, 7, "#d9c9ee");
    rect(ctx, 190, 5, 124, 17, "rgba(11,9,24,0.6)");
    txt(ctx, pl.sub, 308, 7, "#ffd98a", "right");
    if (Snd.isMuted()) {
      rect(ctx, 6, 24, 38, 15, "rgba(11,9,24,0.5)");
      txt(ctx, "静音", 10, 25, "#8e82ad");
    }

    // 变量光点（亲和色）
    const a = AFF[G.chosen] || AFF[0];
    glow(ctx, this.mx, this.my, 13, a.c, 0.34);
    drawMote(ctx, this.mx, this.my, a.c, this.t, 2.6, false);

    // 乌然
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

// ================================================================== 战后过渡
// 战斗胜利对白之后落在这里：把「打完了」这个结果写进 G.ch2.cleared，亮一句短讯，
// 再按 CHAPTER2_AFTER 分流：直接接下一场首领战（行者→使徒、石卫→投影），或回到场景里继续走。
const AFTER_BG = { archive: "bgArchive", market: "bgMarket", mist: "bgMist", shroom: "bgShroom", labyrinth: "bgLabyrinth", gate: "bgGate" };
const AFTER_NEXT = {
  nether: { scene: "ch2", params: { place: "archive", fromBattle: "nether" } },
  rift: { scene: "ch2", params: { place: "market", fromBattle: "rift" } },
  walker: { scene: "battle", params: { id: "tendril" } },
  tendril: { scene: "ch2", params: { place: "shroom", fromBattle: "tendril" } },
  sentinel: { scene: "battle", params: { id: "labyrinth" } },
  labyrinth: { scene: "ch2", params: { place: "labyrinth", fromBattle: "labyrinth" } },
};

export const After = {
  enter(p = {}) {
    this.t = 0;
    this.done = false;
    this.fb = p.fromBattle || "nether";
    this.sc = p.scene || "archive";
    G.ch2.cleared.add(this.fb);
    this.msg = CH2_WIN_TOAST[this.fb] || "";
    this.next = AFTER_NEXT[this.fb] || { scene: "ch2", params: { place: "archive" } };
    Snd.ambient(false);
    Snd.stopBgm();
  },
  update(dt) {
    this.t += dt;
    if (this.t > 1.7) this.go();
  },
  go() {
    if (this.done) return;
    this.done = true;
    G.goto(this.next.scene, this.next.params);
  },
  key(k) {
    if (k === "enter" || k === "e") this.go();
  },
  pointer(type) {
    if (type === "down") this.go();
  },
  draw(ctx) {
    ctx.drawImage(IMG[AFTER_BG[this.sc]] || IMG.bg, 0, 0);
    ctx.fillStyle = "rgba(7,6,13,0.62)";
    ctx.fillRect(0, 0, W, 180);
    ctx.globalAlpha = Math.min(1, this.t / 0.3);
    txt(ctx, this.msg, 160, 82, "#ffe2a6", "center");
    ctx.fillStyle = "rgba(255,226,166,0.42)";
    ctx.fillRect(92, 97, 136, 1);
    if (Math.sin(this.t * 5) > -0.3) txt(ctx, "Enter 继续", 160, 104, "#9c8dbb", "center");
    ctx.globalAlpha = 1;
  },
};
