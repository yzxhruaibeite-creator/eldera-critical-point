// 千塔之城 · 青石街（夜）：自由探索的街区。
// 更次会走（一更→五更），摊子会收，人會换地方；见闻与支线散落其间，不必按顺序来。
import { W, txt, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG, drawNpc } from "./assets.js";
import { CITY, NOTES, NOTE_ORDER } from "./story.js";
import { AFF } from "./data.js";
import { CITY_MAP } from "./city_map.js";

const M = CITY_MAP.street;
const P = M.points;
const XMIN = M.bounds.x0, XMAX = M.bounds.x1, YMIN = M.bounds.y0, YMAX = M.bounds.y1;
// 更夫的位置随时辰变：一更檐下打盹；二、三更巡街；四、五更回檐下歇脚
const WATCH_POS = M.watchPos;
const CAT_POS = [P.cat.ax, P.cat.ay];

export const City = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    this.autoT = 0.35;
    if (!p.keep || !this.h) {
      this.h = { x: M.spawn.x, y: M.spawn.y, dir: "right", frame: 0, animT: 0 };
      const o = p.near && this.objs().find((x) => x.id === p.near);
      if (o) { this.h.x = o.ax; this.h.y = Math.min(YMAX, Math.max(YMIN, o.ay + 3)); }
    }
    this.mx = this.h.x - 10;
    this.my = this.h.y - 24;
    Snd.ambient(false);
    Snd.roof(true);
    if (!G.flags.cityIntro) {
      G.flags.cityIntro = true;
      this.dlg = new Dialog(CITY.intro);
    }
  },

  objs() {
    const h = G.night;
    const list = [
      { id: "door", ...P.door, label: "回咨询所" },
      { id: "bench", ...P.bench, label: "在灯下歇一会儿（等到下一更）" },
      { id: "alley", ...P.alley, label: "钻进后巷（纸花摊 · 说书人 · 通往钟楼后门）" },
    ];
    if (h <= 2) list.push({ id: "aunt", ...P.aunt, label: "和汤婆说话（汤摊）" });
    list.push({ id: "well", ...P.well, label: "看看井里" });
    list.push({ id: "board", ...P.board, label: "看告示墙" });
    const wp = WATCH_POS[h];
    list.push({ id: "watch", ax: wp[0], ay: wp[1], r: 20, mx: wp[0], my: wp[1] - 33, label: "和更夫说话" });
    list.push({ id: "cat", ...P.cat, label: "看看猫" });
    if (!G.eggs.has("coin")) list.push({ id: "coin", ...P.coin, label: "看看灯柱脚下" });
    list.push({ id: "gate", ...P.gate, label: "去城西 · 警钟楼" });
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

  rest() {
    if (G.night >= 5) { this.dlg = new Dialog([CITY.restMax]); return; }
    G.night += 1;
    Snd.knock();
    const pages = CITY.rest[G.night] || [];
    this.dlg = new Dialog(pages, {
      onDone: () => { G.toastMsg("时移 · " + G.hourName(), 2.2); },
    });
  },

  interact() {
    const n = this.near;
    if (!n || (this.dlg && this.dlg.open)) return;
    Snd.ok();
    const h = G.night;

    if (n.id === "door") { G.goto("office", {}); return; }
    if (n.id === "alley") { G.goto("alley", { near: "mouth" }); return; }
    if (n.id === "coin") {
      this.dlg = new Dialog(CITY.coin.first, {
        onDone: () => {
          if (G.addEgg("coin")) {
            Snd.paper();
            G.toastMsg("彩蛋 · 灯柱下的「全鸣」铜板（阅历 +1）", 3.8);
          }
        },
      });
      return;
    }
    if (n.id === "gate") {
      if (!G.flags.commission) { this.dlg = new Dialog([CITY.gateLocked]); return; }
      G.goto("tower", {});
      return;
    }
    if (n.id === "bench") { this.rest(); return; }

    if (n.id === "aunt") {
      if (!G.side.soupUsed) {
        this.dlg = new Dialog(CITY.aunt.first, {
          onDone: () => {
            G.side.soupUsed = true;
            G.side.warm = true;
            Snd.heal();
            this.addNote("soup", "下一场战斗开场带「防升」");
          },
        });
      } else {
        this.dlg = new Dialog([{ who: "汤婆", t: CITY.aunt.drank }]);
      }
      return;
    }

    if (n.id === "watch") {
      if (h === 1) {
        this.dlg = new Dialog([CITY.watch.asleep]);
      } else if (h >= 4) {
        this.dlg = new Dialog([CITY.watch.late]);
      } else if (!G.side.ballad) {
        this.dlg = new Dialog(CITY.watch.ballad, {
          onDone: () => { G.side.ballad = true; this.addNote("ballad", "对质时可多问一句"); },
        });
      } else {
        this.dlg = new Dialog([{ who: "更夫", t: CITY.watch.repeat }]);
      }
      return;
    }

    if (n.id === "board") {
      if (!G.notes.has("poster")) {
        this.dlg = new Dialog(CITY.poster.first, { onDone: () => this.addNote("poster") });
      } else {
        this.dlg = new Dialog([CITY.poster.repeat]);
      }
      return;
    }

    if (n.id === "cat") {
      if (!G.notes.has("cat")) {
        this.dlg = new Dialog(CITY.cat.first, { onDone: () => this.addNote("cat") });
      } else if (!G.eggs.has("catpet")) {
        // 无用小彩蛋：摸到第三下，黑猫翻肚皮
        G.side.catPets = (G.side.catPets || 0) + 1;
        if (G.side.catPets >= 3) {
          this.dlg = new Dialog([{ who: "", t: "黑猫眯着眼任你挠了三下下巴，忽然整个翻过来，把肚皮亮给你看——像把这一夜最软的地方押给了你。尾巴尖拍了拍石沿。" }], {
            onDone: () => {
              if (G.addEgg("catpet")) {
                Snd.paper();
                G.toastMsg("彩蛋 · 黑猫翻了肚皮（阅历 +1）", 3.8);
              }
            },
          });
        } else {
          this.dlg = new Dialog([CITY.cat.repeat]);
        }
      } else {
        this.dlg = new Dialog([CITY.cat.repeat]);
      }
      return;
    }

    if (n.id === "well") {
      // 先探头看井（见闻），二更以后再摸井沿的铜光（支线）
      if (h >= 2 && !G.side.charmFound && G.notes.has("well")) {
        this.dlg = new Dialog(CITY.well.charm, {
          onDone: () => {
            G.side.charmFound = true;
            Snd.paper();
            G.toastMsg("拾到旧怀表 · 回咨询所问问艾尔", 3.8);
          },
        });
      } else if (!G.notes.has("well")) {
        this.dlg = new Dialog(CITY.well.first, { onDone: () => this.addNote("well") });
      } else if (G.side.charmFound) {
        this.dlg = new Dialog([CITY.well.charmRepeat]);
      } else {
        this.dlg = new Dialog([CITY.well.repeat]);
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
    const moving = dx !== 0 || dy !== 0;
    if (moving) {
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
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "city" }); }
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

  drawCat(ctx, x, y) {
    const b = Math.round(Math.sin(this.t * 1.8) * 0.6);
    ctx.fillStyle = "rgba(4,4,12,0.5)";
    ctx.beginPath(); ctx.ellipse(x - 1, y + 0.5, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#131020";
    ctx.fillRect(x - 5, y - 7, 9, 7);            // 身
    ctx.fillRect(x + 3, y - 11, 4, 5);           // 头
    ctx.fillRect(x + 3, y - 12, 1, 2);           // 耳
    ctx.fillRect(x + 6, y - 12, 1, 2);
    ctx.fillStyle = "#2a2444";
    ctx.fillRect(x - 5, y - 7, 9, 1);            // 背上一线冷光
    ctx.fillRect(x + 3, y - 11, 4, 1);
    ctx.fillStyle = "#131020";
    ctx.fillRect(x - 7, y - 4 + b, 3, 1);        // 尾
    ctx.fillRect(x - 8, y - 6 + b, 1, 3);
    const p = 0.5 + 0.5 * Math.sin(this.t * 0.9);
    ctx.fillStyle = p > 0.22 ? "#ffe08a" : "#6a5a2c";
    ctx.fillRect(x + 4, y - 9, 1, 1);
    ctx.fillRect(x + 6, y - 9, 1, 1);
  },

  draw(ctx) {
    ctx.drawImage(IMG.city, 0, 0);
    const nt = G.night;
    const h = this.h;

    // ---- 灯与窗的呼吸
    glow(ctx, 54, 112, 24, "#ffcf88", 0.12 + 0.05 * Math.sin(this.t * 2.9));
    glow(ctx, 275, 97, 20, "#ffcf88", 0.14 + 0.05 * Math.sin(this.t * 2.2));

    // ---- 汤摊与蒸汽（三更起收摊）
    if (nt <= 2) {
      drawNpc(ctx, 5, 100, 143);
      glow(ctx, 73, 118, 15, "#ffcf88", 0.16 + 0.05 * Math.sin(this.t * 2.6));
      for (let i = 0; i < 6; i++) {
        const k = (this.t * 0.32 + i * 0.17) % 1;
        const sx = 78 + Math.sin(this.t * 1.3 + i * 1.7) * 3 + (i - 2.5) * 0.7;
        const sy = 115 - k * 18;
        ctx.fillStyle = `rgba(230,226,246,${0.34 * (1 - k)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), k > 0.45 ? 2 : 1, 1);
      }
    } else {
      // 收摊：帆布把摊子整个罩住，两道麻绳扎紧，只从缝里漏出一点没熄透的炭光
      const sx = 66, sy = 102, sw = 31, sh = 31;
      ctx.fillStyle = "rgba(6,5,14,0.55)";
      ctx.fillRect(sx + 2, sy + 3, sw + 2, sh + 1);
      ctx.fillStyle = "#2a2338";
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = "#3b3250";                 // 顶脊
      ctx.fillRect(sx, sy, sw, 3);
      ctx.fillStyle = "#211b2e";                 // 帆布褶
      for (let i = 1; i < 5; i++) ctx.fillRect(sx + i * 6 + 1, sy + 4, 1, sh - 5);
      ctx.fillStyle = "#171226";
      ctx.fillRect(sx, sy + sh - 3, sw, 3);      // 底边压暗
      ctx.fillStyle = "#6a563c";                 // 两道麻绳
      ctx.fillRect(sx, sy + 10, sw, 1);
      ctx.fillRect(sx, sy + 20, sw, 1);
      ctx.fillStyle = "#8a7048";
      ctx.fillRect(sx + 13, sy + 9, 2, 3);       // 绳结
      ctx.fillRect(sx + 18, sy + 19, 2, 3);
      // 倒扣的碗与熄了火的炉口，露在帆布脚边
      ctx.fillStyle = "#5f637c";
      ctx.fillRect(sx + 24, sy + sh - 2, 5, 2);
      ctx.fillStyle = "#0f0c1c";
      ctx.fillRect(sx + 4, sy + sh, 7, 2);
      const cp = 0.5 + 0.5 * Math.sin(this.t * 2.1);
      ctx.fillStyle = `rgba(210,110,70,${0.25 + 0.3 * cp})`;
      ctx.fillRect(sx + 6, sy + sh, 3, 1);
      glow(ctx, sx + 7, sy + sh + 1, 5, "#d06a3c", 0.08 + 0.08 * cp);
    }

    // ---- 井台边的铜光（二更以后若还没捡）
    if (nt >= 2 && !G.side.charmFound) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 3.4);
      glow(ctx, 160, 128, 6 + p * 3, "#ffe2a0", 0.5 + 0.3 * p);
      ctx.fillStyle = "#fff2cc";
      ctx.fillRect(159, 127, 2, 2);
    }

    // ---- 更夫（按时辰换位置）
    const wp = WATCH_POS[nt];
    drawNpc(ctx, 6, wp[0], wp[1]);
    if (nt === 1) {
      const k = (this.t * 0.55) % 1;
      txt(ctx, "z", wp[0] + 6 + k * 5, wp[1] - 36 - k * 9, `rgba(206,198,236,${0.75 * (1 - k)})`);
    } else {
      glow(ctx, wp[0] - 8, wp[1] - 9, 11, "#ffcf88", 0.24 + 0.06 * Math.sin(this.t * 3));
    }

    // ---- 灯柱脚那枚「全鸣」铜板的一点反光（彩蛋，未看时）
    if (!G.eggs.has("coin")) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 3.1 + 1.2);
      ctx.fillStyle = `rgba(255,226,170,${0.3 + 0.5 * p})`;
      ctx.fillRect(276, 146, 2, 1);
    }

    // ---- 黑猫
    this.drawCat(ctx, CAT_POS[0], CAT_POS[1]);

    // ---- 四更起雾，五更东方泛白
    if (nt >= 4) {
      for (let b = 0; b < 3; b++) {
        const alpha = nt >= 5 ? 0.085 - b * 0.012 : 0.14 - b * 0.028;
        ctx.fillStyle = `rgba(198,202,236,${alpha})`;
        for (let x = 0; x < W; x += 2) {
          const yy = 106 + b * 21 + Math.sin((x + this.t * (9 + b * 5)) * 0.028 + b * 1.3) * (2 + b);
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
    txt(ctx, "千塔之城 · 青石街", 12, 7, "#d9c9ee");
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
