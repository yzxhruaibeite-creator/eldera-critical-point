// 千塔之城 · 警钟楼地下「钟下室」：四处深室取证；集齐后持灯审判者下到石室（对质 2 → 小战 → 揭示 → 首领战）
import { AFF } from "./data.js";
import { VAULT_INTRO, VAULT_POINTS, VAULT_RESULTS, VAULT_TRIGGER, REVEAL } from "./story.js";
import { W, txt, glow, Dialog, drawMote, tri, rect } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG, drawNpc } from "./assets.js";

const XMIN = 24, XMAX = 300, YMIN = 142, YMAX = 170;
const OBJS = [
  { id: "exit", ax: 42, ay: 152, r: 24, mx: 38, my: 104, label: "沿石阶回钟室" },
  { id: "desk", ax: 106, ay: 147, r: 22, mx: 108, my: 98, label: "查看守夜人的石案" },
  { id: "lamps", ax: 147, ay: 148, r: 16, mx: 147, my: 78, label: "查看七盏长明灯" },
  { id: "wall", ax: 175, ay: 150, r: 18, mx: 175, my: 56, label: "查看门侧旧刻" },
  { id: "door", ax: 244, ay: 150, r: 34, mx: 244, my: 52, label: "查看巨门与锁链" },
];
const GRADES = { "实": "实证", "旁": "旁证", "口": "口述" };

export const Vault = {
  enter(p = {}) {
    this.t = 0;
    this.dlg = null;
    this.later = null;
    this.near = null;
    this.revealMode = false;
    this.introPending = false;
    this.autoT = 0;
    if (p.after === "lantern") {
      // 对质 2 与持灯审判者之战之后：真相揭开、艾拉赶到、门后之影现身
      this.revealMode = true;
      this.h = { x: 128, y: 150, dir: "right", frame: 0, animT: 0 };
      this.mx = this.h.x - 10; this.my = this.h.y - 24;
      Snd.ambient(false);
      Snd.vault(true);
      G.toast = null;
      G.reachHour(4);
      this.autoT = 1.25;
      return;
    }
    if (!p.keep || !this.h) {
      this.h = { x: 66, y: 156, dir: "right", frame: 0, animT: 0 };
      if (p.near) {
        const o = OBJS.find((o) => o.id === p.near);
        if (o) { this.h.x = o.ax; this.h.y = Math.min(YMAX, Math.max(YMIN, o.ay)); }
      }
    }
    this.mx = this.h.x - 10; this.my = this.h.y - 24;
    Snd.ambient(false);
    Snd.vault(true);
    if (G.reachHour(3) === 3 && G.night === 3 && !p.keep) G.toastMsg("时移 · 三更", 2.6);
    if (!G.flags.vaultIntro) {
      this.introPending = true;
      this.autoT = 0.5;
    }
    if (G.deep.size >= VAULT_POINTS.length && !G.flags.vaultFullHint) {
      G.flags.vaultFullHint = true;
      G.toastMsg("深室四证齐 · 往左上石阶按 E 上楼（或 Tab 手记推演）", 4.5);
    }
  },

  findNear() {
    let best = null, bd = 1e9;
    const full = G.deep.size >= VAULT_POINTS.length;
    // 四证齐后石阶优先：放宽触发范围，避免被旁边的石案抢走焦点
    if (full) {
      const e = OBJS[0];
      const d = Math.hypot(this.h.x - e.ax, (this.h.y - e.ay) * 1.15);
      if (d < 38) return { ...e, label: "上石阶 · 脚步声近了" };
    }
    for (const o of OBJS) {
      const d = Math.hypot(this.h.x - o.ax, (this.h.y - o.ay) * 1.15);
      if (d < o.r && d < bd) { bd = d; best = o; }
    }
    if (best && best.id === "exit" && full) {
      return { ...best, label: "上石阶 · 脚步声近了" };
    }
    return best;
  },

  grant(id, res) {
    if (G.deep.has(id)) return;
    G.deep.set(id, { name: res.name, grade: res.grade });
    const pt = VAULT_POINTS.find((x) => x.id === id);
    Snd.stamp();
    Snd.paper();
    G.toastMsg("深室取证 · " + (pt ? pt.short : id) + " · " + GRADES[res.grade]);
    if (G.deep.size >= VAULT_POINTS.length) {
      // 四证齐全后不立刻下场：留给玩家翻手记（Tab）做二合一推演的空当；按 E 或上石阶触发对质
      G.flags.vaultFullHint = true;
      G.toastMsg("深室四证齐 · 往左上石阶按 E 上楼（或 Tab 手记推演）", 4.5);
    }
  },

  startTrigger() {
    Snd.vault(true);
    this.dlg = new Dialog(VAULT_TRIGGER, {
      onDone: () => { this.dlg = null; G.goto("confront", { id: "lantern" }); },
    });
  },

  revealStep() {
    this.revealMode = true;
    Snd.stopBgm();
    Snd.knock();
    this.dlg = new Dialog(REVEAL, {
      onDone: () => { this.dlg = null; G.goto("battle", { id: "boss" }); },
    });
  },

  interact() {
    const n = this.near;
    const full = G.deep.size >= VAULT_POINTS.length;
    if ((!n && !full) || (this.dlg && this.dlg.open)) return;
    Snd.ok();
    // 四证齐后：左上石阶是唯一推进闸口，任意位置按 E 都能迎上去，避免贴不到判定半径而卡死
    if (G.deep.size >= VAULT_POINTS.length && (!n || n.id === "exit")) {
      this.startTrigger();
      return;
    }
    if (n.id === "exit") { G.goto("tower", { keep: true }); return; }
    const id = n.id;
    const res = VAULT_RESULTS[id];
    if (!res) return;
    if (G.deep.has(id)) {
      this.dlg = new Dialog([{ who: "", t: "这一处已经记进手记了：『" + res.name + "』（" + GRADES[res.grade] + "）。" }]);
      return;
    }
    this.dlg = new Dialog(res.lines.map((t) => ({ who: "", t })), {
      onDone: () => { this.dlg = null; this.grant(id, res); },
    });
  },

  update(dt) {
    this.t += dt;
    const h = this.h;
    if (this.later) {
      this.later.t -= dt;
      if (this.later.t <= 0) { const fn = this.later.fn; this.later = null; fn(); return; }
    }
    if (this.revealMode && !this.dlg) {
      this.autoT -= dt;
      if (this.autoT <= 0) { this.revealStep(); return; }
    }
    if (this.introPending) {
      this.autoT -= dt;
      if (this.autoT <= 0) {
        this.introPending = false;
        this.dlg = new Dialog(VAULT_INTRO, {
          onDone: () => {
            this.dlg = null;
            G.flags.vaultIntro = true;
            G.toastMsg("四处看一遍：石案 · 灯座 · 旧刻 · 巨门", 3.8);
          },
        });
        return;
      }
    }
    if (this.dlg && this.dlg.open) {
      if (this.dlg.update) this.dlg.update(dt);
      h.frame = 0; h.animT = 0;
      return;
    }
    if (this.dlg && !this.dlg.open) this.dlg = null;
    if (this.revealMode) return;

    let dx = 0, dy = 0;
    if (G.held.has("ArrowLeft") || G.held.has("KeyA")) dx -= 1;
    if (G.held.has("ArrowRight") || G.held.has("KeyD")) dx += 1;
    if (G.held.has("ArrowUp") || G.held.has("KeyW")) dy -= 1;
    if (G.held.has("ArrowDown") || G.held.has("KeyS")) dy += 1;
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
    if (dx !== 0 || dy !== 0) {
      h.x = Math.max(XMIN, Math.min(XMAX, h.x + dx * 54 * dt));
      h.y = Math.max(YMIN, Math.min(YMAX, h.y + dy * 34 * dt));
      if (Math.abs(dx) > Math.abs(dy) * 0.85) h.dir = dx > 0 ? "right" : "left";
      else h.dir = dy > 0 ? "down" : "up";
      h.animT += dt;
      h.frame = [0, 1, 0, 2][Math.floor(h.animT / 0.12) % 4];
    } else {
      h.animT = 0; h.frame = 0;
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
    if (this.revealMode) return;
    if (k === "enter" || k === "e") { this.interact(); return; }
    if (k === "tab") { Snd.open(); G.goto("journal", { from: "vault" }); }
  },

  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (this.revealMode) return;
    const full = G.deep.size >= VAULT_POINTS.length;
    if (type === "down" && (this.near || full)) {
      const d = this.near ? Math.hypot(x - this.near.mx, y - this.near.my) : 1e9;
      if (d < 22 || y > 166) this.interact();
    }
  },

  drawStrip(ctx) {
    ctx.fillStyle = "rgba(6,6,16,0.66)";
    ctx.fillRect(0, 168, W, 12);
    ctx.fillStyle = "rgba(190,205,255,0.16)";
    ctx.fillRect(0, 168, W, 1);
    const full = G.deep.size >= VAULT_POINTS.length;
    if (this.near || full) {
      ctx.globalAlpha = 0.78 + 0.22 * Math.sin(this.t * 5);
      txt(ctx, "[ E ] " + (this.near ? this.near.label : "上石阶 · 脚步声近了"), 10, 168, "#ffe2a6");
      ctx.globalAlpha = 1;
      txt(ctx, "Tab 手记", 310, 168, "#9c8dbb", "right");
    } else {
      txt(ctx, "WASD 行走 · E 查看 · Tab 手记 · M 静音", 10, 168, "#9c8dbb");
    }
  },

  drawHero(ctx, x, y, dir, frame) {
    const a = AFF[G.chosen] || AFF[0];
    ctx.fillStyle = "rgba(4,4,12,0.55)";
    ctx.beginPath(); ctx.ellipse(x, y + 0.5, 7, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    glow(ctx, x, y - 12, 20, a.c, 0.1);
    const fi = { down: 0, right: 1, left: 2, up: 3 }[dir] * 3 + frame;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(IMG.hero, fi * 16, 0, 16, 24, Math.round(x - 8), Math.round(y - 23), 16, 24);
  },

  draw(ctx) {
    ctx.drawImage(IMG.vault, 0, 0);
    const a = AFF[G.chosen] || AFF[0];

    // 灯龛里那盏独亮的灯 + 油灯的呼吸
    const lp = 0.5 + 0.5 * Math.sin(this.t * 3.3);
    glow(ctx, 152, 100, 16 + lp * 3, "#ffc470", 0.10 + 0.05 * lp);
    // 石案油灯
    glow(ctx, 123, 98, 9 + lp * 2, "#ffcf88", 0.10 + 0.04 * lp);
    // 巨门紫缝
    glow(ctx, 244, 96, 34 + 4 * Math.sin(this.t * 1.7), "#9a5ad8", 0.12 + 0.05 * Math.sin(this.t * 2.3));

    // 浮尘
    for (let i = 0; i < 10; i++) {
      const px = 60 + ((i * 37 + this.t * (6 + (i % 3) * 2)) % 230);
      const py = 70 + ((i * 53 + Math.sin(this.t * 0.8 + i) * 12 + 200) % 70);
      ctx.fillStyle = `rgba(210,220,255,${0.18 + 0.16 * Math.sin(this.t * 1.4 + i)})`;
      ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
    }

    if (this.revealMode) {
      // 持灯审判者（靠门坐着）与艾拉（石阶口）
      drawNpc(ctx, 4, 284, 140);
      drawNpc(ctx, 1, 170, 154);
      this.drawHero(ctx, this.h.x, this.h.y, "right", 0);
      if (this.dlg && this.dlg.open) this.dlg.draw(ctx);
      return;
    }

    if (G.deep.size >= VAULT_POINTS.length && !(this.dlg && this.dlg.open)) {
      const bob = Math.sin(this.t * 4) * 2;
      glow(ctx, 38, 112 + bob, 18, "#ffd98a", 0.32 + 0.14 * Math.sin(this.t * 5));
      tri(ctx, 38, 112 + bob, "down", 5.4, "rgba(8,6,18,0.9)");
      tri(ctx, 38, 112 + bob, "down", 3.6, "#ffe2a6");
      rect(ctx, 22, 120 + bob, 32, 12, "rgba(8,6,18,0.72)");
      txt(ctx, "上石阶", 38, 121 + bob, "#ffe2a6", "center");
    }
    if (this.near && !(this.dlg && this.dlg.open)) {
      const o = this.near;
      const bob = Math.sin(this.t * 4) * 1.8;
      glow(ctx, o.mx, o.my + bob, 13, "#ffd98a", 0.3);
      tri(ctx, o.mx, o.my + bob + 1, "down", 5.4, "rgba(8,6,18,0.9)");
      tri(ctx, o.mx, o.my + bob, "down", 3.6, "#ffe2a6");
    }

    this.drawStrip(ctx);
    rect(ctx, 6, 5, 196, 17, "rgba(8,8,20,0.62)");
    txt(ctx, "警钟楼 · 钟下室", 12, 7, "#c9d2f0");
    txt(ctx, "深室取证 " + G.deep.size + "/" + VAULT_POINTS.length, 196, 7, "#ffd98a", "right");
    if (Snd.isMuted()) txt(ctx, "静音", 208, 7, "#8e82ad");
    rect(ctx, 236, 5, 34, 17, "rgba(8,8,20,0.62)");
    txt(ctx, G.hourName(), 253, 7, "#ffd98a", "center");

    // 变量光点
    glow(ctx, this.mx, this.my, 13, a.c, 0.34);
    drawMote(ctx, this.mx, this.my, a.c, this.t, 2.6, false);
    // 乌然
    const h = this.h;
    this.drawHero(ctx, h.x, h.y, h.dir, h.frame);

    if (this.dlg && this.dlg.open) this.dlg.draw(ctx);
  },
};
