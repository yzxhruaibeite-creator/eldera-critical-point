// 异世界人咨询所（室内）：接委托、问艾拉与艾尔、看委托板、出门去警钟楼
import { AFF, OFFICE, TOWER_POINTS } from "./data.js";
import { OFFICE_CH1, VAULT_POINTS } from "./story.js";
import { W, txt, rgba, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG, drawNpc } from "./assets.js";

const XMIN = 24, XMAX = 300, YMIN = 128, YMAX = 168;
const OBJS = [
  { id: "door", ax: 26, ay: 142, r: 24, mx: 26, my: 104, label: "出门 · 去青石街" },
  { id: "aer", ax: 68, ay: 136, r: 21, mx: 66, my: 97, label: "和艾尔说话" },
  { id: "aila", ax: 128, ay: 138, r: 19, mx: 128, my: 104, label: "和艾拉说话" },
  { id: "board", ax: 172, ay: 130, r: 23, mx: 172, my: 62, label: "看委托板" },
  { id: "recv", ax: 252, ay: 144, r: 30, mx: 252, my: 63, label: "找接待员" },
];

export const Office = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    this.autodlg = !!p.dialog;
    this.autoT = 0.35;
    if (!p.keep || !this.h) {
      this.h = { x: 54, y: 148, dir: "right", frame: 0, animT: 0 };
      if (p.near) {
        const o = OBJS.find((o) => o.id === p.near);
        if (o) { this.h.x = o.ax; this.h.y = Math.min(YMAX, Math.max(YMIN, o.ay)); }
      }
    }
    this.mx = this.h.x - 10;
    this.my = this.h.y - 24;
    Snd.ambient(false);
    Snd.office(true);
    if (this.autodlg) {
      this.autodlg = false;
      this.near = this.findNear();
      this.interact();
    } else if (!G.flags.commission) {
      G.toastMsg("先去柜台找接待员", 3.2);
    }
  },

  findNear() {
    let best = null, bd = 1e9;
    for (const o of OBJS) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.15);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    return best;
  },

  interact() {
    const n = this.near;
    if (!n || (this.dlg && this.dlg.open)) return;
    Snd.ok();
    const a = AFF[G.chosen] || AFF[0];

    if (n.id === "door") {
      if (!G.flags.commission || !G.flags.solved) {
        this.dlg = new Dialog([{ who: "", t: "接待员还没给你派活儿。先去柜台找她。" }]);
      } else {
        G.goto("city", { near: "door" });
      }
    } else if (n.id === "board") {
      if (!G.flags.commission) this.dlg = new Dialog(OFFICE.board);
      else if (G.flags.bossDone) this.dlg = new Dialog([{ who: "", t: "『半声钟』那张委托单被抽走了，板上只留下一枚回形针压出的印子。旁边新贴了一张：『钟下石室 · 已封存，待长老会复核。』" }]);
      else if (G.flags.vaultOpen) this.dlg = new Dialog([{ who: "", t: OFFICE_CH1.boardAfterVault }]);
      else this.dlg = new Dialog([{ who: "", t: OFFICE.boardAfter }]);
    } else if (n.id === "aila") {
      if (G.flags.vaultOpen) {
        this.dlg = new Dialog([{ who: "", t: OFFICE_CH1.ailaGone }]);
      } else if (!G.flags.aila) {
        const pages = OFFICE.aila.slice();
        if (OFFICE.ailaByAff[a.s]) pages.push({ who: "艾拉", t: OFFICE.ailaByAff[a.s] });
        this.dlg = new Dialog(pages, { onDone: () => { G.flags.aila = true; } });
      } else {
        this.dlg = new Dialog([{ who: "艾拉", t: OFFICE.ailaRepeat }]);
      }
    } else if (n.id === "aer") {
      if (G.side.charmFound && !G.side.charmGiven) {
        this.dlg = new Dialog(OFFICE_CH1.aerCharm, {
          onDone: () => {
            G.side.charmGiven = true;
            Snd.stamp();
            G.toastMsg("支线完成 · 旧铜钱（乌然最大生命 +6）", 3.8);
          },
        });
      } else if (G.flags.bossDone) {
        this.dlg = new Dialog(OFFICE_CH1.aerAfter);
      } else if (G.side.charmGiven && G.flags.aer) {
        this.dlg = new Dialog([{ who: "艾尔", t: OFFICE_CH1.aerCharmRepeat }]);
      } else if (!G.flags.aer) {
        const pages = OFFICE.aer.slice();
        if (OFFICE.aerByAff[a.s]) pages.push({ who: "艾尔", t: OFFICE.aerByAff[a.s] });
        if (G.flags.cat) pages.push({ who: "艾尔", t: OFFICE.aerCat });
        this.dlg = new Dialog(pages, { onDone: () => { G.flags.aer = true; } });
      } else {
        this.dlg = new Dialog([{ who: "艾尔", t: OFFICE.aerRepeat }]);
      }
    } else if (n.id === "recv") {
      if (!G.flags.commission) {
        this.dlg = new Dialog(OFFICE.recvIntro, {
          onDone: () => {
            G.flags.commission = true;
            Snd.stamp();
            G.toastMsg("新委托 · 半声钟实地核验（城西警钟楼）", 3.4);
          },
        });
      } else if (G.flags.bossDone) {
        if (!G.flags.filed) {
          this.dlg = new Dialog(OFFICE_CH1.recvDoneCh1, {
            onDone: () => {
              G.flags.filed = true;
              G.flags.chapterDone = true;
              Snd.stamp();
              this.later = { t: 0.45, fn: () => G.goto("ending", {}) };
            },
          });
        } else {
          this.dlg = new Dialog([{ who: "接待员", t: "“结案了。手记我替你收在甲档里，随时可以翻。”" }]);
        }
      } else if (G.clues.size < TOWER_POINTS.length) {
        const done = [], miss = [];
        for (const pt of TOWER_POINTS) (G.clues.has(pt.id) ? done : miss).push(pt.short);
        if (!done.length) {
          this.dlg = new Dialog([{ who: "接待员", t: OFFICE.recvWait0 }]);
        } else {
          this.dlg = new Dialog([
            { who: "接待员", t: "“看过了：" + done.join("、") + "。还差：" + miss.join("、") + "。”" },
            { who: "接待员", t: OFFICE.recvWaitHead },
          ]);
        }
      } else if (!G.flags.vaultOpen) {
        this.dlg = new Dialog([{ who: "接待员", t: "“四样都齐了？那就快回钟楼去。有些东西，得趁它还在响的时候当场问清楚。”" }]);
      } else if (!G.flags.recvVaultTold) {
        this.dlg = new Dialog(OFFICE_CH1.recvVaultOpen, { onDone: () => { G.flags.recvVaultTold = true; } });
      } else {
        this.dlg = new Dialog([{ who: "接待员", t: OFFICE_CH1.recvWaitVault }]);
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
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "office" }); }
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

  draw(ctx) {
    ctx.drawImage(IMG.office, 0, 0);
    const a = AFF[G.chosen] || AFF[0];

    // 接待员（台后）、艾拉（板前；下钟下室后座位空着，压着一张字条）、艾尔（窗下长凳）
    if (!G.flags.vaultOpen) {
      drawNpc(ctx, 1, 128, 131);
    } else {
      ctx.fillStyle = "rgba(6,5,14,0.35)";
      ctx.beginPath(); ctx.ellipse(128, 131.5, 8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#eadfc4"; ctx.fillRect(123, 122, 10, 7);
      ctx.fillStyle = "#b9a888"; ctx.fillRect(124, 124, 7, 1); ctx.fillRect(124, 126, 5, 1);
      ctx.fillStyle = "rgba(165,55,44,0.75)"; ctx.fillRect(131, 121, 2, 2);
    }
    drawNpc(ctx, 2, 66, 124);
    drawNpc(ctx, 0, 252, 96); // 站在柜台后面，脚底落在台面高度以下
    // 柜台前景层：把接待员的下半身挡在台面与账本之后
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(IMG.officeFront, 204, 76);

    // 台灯微微呼吸
    glow(ctx, 295, 84, 20, "#ffcf88", 0.10 + 0.05 * Math.sin(this.t * 3.1));
    // 窗外的客星（如果玩家认得它了，会亮一点）
    if (G.flags.star) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 2.4);
      glow(ctx, 70, 30, 7 + p * 3, "#ffeab0", 0.25 + 0.2 * p);
    }

    // 目标标记
    if (this.near && !(this.dlg && this.dlg.open)) {
      const o = this.near;
      const bob = Math.sin(this.t * 4) * 1.8;
      glow(ctx, o.mx, o.my + bob, 13, "#ffd98a", 0.24);
      tri(ctx, o.mx, o.my + bob + 1, "down", 5.4, "rgba(22,15,30,0.9)");
      tri(ctx, o.mx, o.my + bob, "down", 3.6, "#ffe2a6");
    }

    this.drawStrip(ctx);

    // 顶部信息条（招牌已画在背景里，这里只放取证计数，避开招牌）
    if (G.flags.commission) {
      const deepOn = G.flags.vaultOpen || G.deep.size > 0;
      rect(ctx, 6, 5, 80, deepOn ? 30 : 17, "rgba(11,9,24,0.58)");
      txt(ctx, "取证 塔" + G.clues.size + "/" + TOWER_POINTS.length, 12, 7, "#ffd98a");
      if (deepOn) txt(ctx, "深室 " + G.deep.size + "/" + VAULT_POINTS.length, 12, 20, "#c9b3ff");
    }
    if (Snd.isMuted()) {
      const my = G.flags.commission ? ((G.flags.vaultOpen || G.deep.size > 0) ? 37 : 24) : 24;
      rect(ctx, 6, my, 38, 15, "rgba(11,9,24,0.5)");
      txt(ctx, "静音", 10, my + 1, "#8e82ad");
    }
    // 更次（右上角）
    rect(ctx, 282, 5, 32, 17, "rgba(11,9,24,0.58)");
    txt(ctx, G.hourName(), 298, 7, "#ffd98a", "center");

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
