// 第一章第二节「带纹的钉」· 三轮对质（驳斥奥托）
// 每轮：奥托说一句 → 先「问一句」（问中破绽=完美对质）→ 出示「推证」（二合一所得）→ 驳倒 → 下一轮
// 三轮驳完 → 与奥托对战（battle otto）；三轮都问中破绽，战斗开场给敌方「破绽」。
import { REBUT, CASE1 } from "./story1b.js?v=150";
import { G } from "./state.js?v=150";
import { Snd } from "./audio.js?v=150";
import { IMG } from "./assets.js?v=150";
import { W, H, INK, INK2, INK3, RED, txt, wrap, box, seal, glow, bigTxt, Dialog, rgba } from "./ui.js?v=150";

const PURPLE = "#6a3fa8";
const GOLD = "#ffd98a";
const BAR_Y = 106, BAR_STEP = 21, BAR_H = 17;

export const Rebuttal = {
  enter() {
    this.t = 0;
    this.dlg = null;
    this.idx = 0;
    this.phase = "intro";   // intro / ask / askReply / pick / hit / rebut
    this.holed = false;     // 本轮是否问中破绽
    this.askSel = 0;
    this.evSel = 0;
    this.fb = null;         // { text }
    this.hitT = 0;
    this.shake = 0;
    this.perfect = true;    // 三轮都问中破绽 → 战斗开场「破绽」
    this.excluded = new Set();
    this._bars = [];
    Snd.office(true);
    this.say(REBUT.intro, () => this.startRound());
  },
  say(pages, onDone) {
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone(); } });
  },
  round() { return REBUT.rounds[this.idx]; },
  evList() {
    const out = [];
    CASE1.deductions.forEach((d) => {
      if (G.s1b.derived.has(d.key)) out.push({ id: d.key, grade: "推", name: d.short });
    });
    return out;
  },
  startRound() {
    this.phase = "ask";
    this.holed = false;
    this.askSel = 0;
    this.evSel = 0;
    this.fb = null;
    this.excluded = new Set();
    this._bars = [];
  },
  afterRebutt() {
    if (this.idx < REBUT.rounds.length - 1) {
      this.idx++;
      this.startRound();
      return;
    }
    // 三轮驳完 → 与奥托对战
    G.s1b.flags.rebut = true;
    if (this.perfect) G.flags.perfectNext = true;
    Snd.back();
    G.goto("battle", { id: "otto" });
  },
  doAsk(i) {
    const a = this.round().asks[i];
    this.holed = !!a.key;
    if (!a.key) this.perfect = false;
    if (a.key) Snd.prove(); else Snd.ok();
    this.phase = "askReply";
    this.say(a.reply, () => { this.phase = "pick"; Snd.open(); });
  },
  moveEv(d) {
    const list = this.evList(), n = list.length;
    if (!n) return;
    let i = this.evSel;
    for (let s = 0; s < n; s++) {
      i = ((i + d) % n + n) % n;
      if (!this.excluded.has(list[i].id)) break;
    }
    if (i !== this.evSel) { this.evSel = i; Snd.move(); }
  },
  wrongText(ev) {
    if (ev.grade === "推") return REBUT.wrong.derived;
    if (ev.grade === "旁") return REBUT.wrong["旁"];
    return REBUT.wrong["实"];
  },
  present(ev) {
    if (!ev) return;
    const r = this.round();
    if (ev.id === r.right) {
      this.phase = "hit";
      this.hitT = 0;
      this.fb = null;
      Snd.prove();
      Snd.stamp();
      return;
    }
    if (!this.excluded.has(ev.id)) {
      this.excluded.add(ev.id);
      this.shake = 0.3;
      Snd.fail();
    }
    this.fb = { text: this.wrongText(ev) };
  },
  update(dt) {
    this.t += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.dlg) { if (this.dlg.open) this.dlg.update(dt); return; }
    if (this.fb) return;
    if (this.phase === "hit") {
      this.hitT += dt;
      if (this.hitT >= 0.95) {
        this.phase = "rebut";
        this.say(this.round().rebut, () => this.afterRebutt());
      }
    }
  },
  key(k) {
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.fb) {
      if (k === "enter" || k === "e" || k === "esc") { this.fb = null; Snd.back(); }
      return;
    }
    if (this.phase === "ask") {
      const n = this.round().asks.length;
      if (k === "up") { this.askSel = (this.askSel - 1 + n) % n; Snd.move(); }
      else if (k === "down") { this.askSel = (this.askSel + 1) % n; Snd.move(); }
      else if (k === "enter" || k === "e") this.doAsk(this.askSel);
      else if (k === "1" || k === "2") { const i = +k - 1; if (i < n) { this.askSel = i; this.doAsk(i); } }
      return;
    }
    if (this.phase === "pick") {
      const list = this.evList(), n = list.length;
      if (k === "up" || k === "left") this.moveEv(-1);
      else if (k === "down" || k === "right") this.moveEv(1);
      else if (k === "enter" || k === "e") this.present(list[this.evSel]);
      else if (k === "1" || k === "2" || k === "3") { const i = +k - 1; if (i < n) { this.evSel = i; this.present(list[i]); } }
    }
  },
  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) { if (type === "down") this.dlg.advance(); return; }
    if (this.fb) { if (type === "down") { this.fb = null; Snd.back(); } return; }
    if (this.phase !== "ask" && this.phase !== "pick") return;
    for (let i = 0; i < this._bars.length; i++) {
      const b = this._bars[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (this.phase === "ask") {
          if (type === "move") { if (this.askSel !== i) { this.askSel = i; Snd.move(); } }
          else { this.askSel = i; this.doAsk(i); }
        } else {
          if (type === "move") { if (this.evSel !== i) { this.evSel = i; Snd.move(); } }
          else { this.evSel = i; this.present(this.evList()[i]); }
        }
        return;
      }
    }
  },

  // ---------------------------------------------------------------- 绘制
  draw(c) {
    const bg = IMG.bgTownNight;
    if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0); }
    c.fillStyle = "rgba(7,6,16,0.62)";
    c.fillRect(0, 0, W, H);
    glow(c, 262, 62, 74, "#ffb85e", 0.2 + 0.04 * Math.sin(this.t * 3));
    // 顶栏
    c.fillStyle = "rgba(8,6,18,0.82)";
    c.fillRect(0, 0, W, 18);
    c.fillStyle = "rgba(255,217,138,0.3)";
    c.fillRect(0, 18, W, 1);
    txt(c, REBUT.title, 8, 3, "#ffe2a6");
    txt(c, "第 " + (this.idx + 1) + " / " + REBUT.rounds.length + " 轮", 312, 3, "#cbbde6", "right");
    // 奥托
    if (IMG.npcOtto && IMG.npcOtto.width) {
      c.imageSmoothingEnabled = false;
      c.drawImage(IMG.npcOtto, 0, 0, 16, 28, 12, 30, 32, 56);
    }
    // 证词
    const r = this.round();
    const sh = this.shake > 0 ? Math.round(Math.sin(this.shake * 70) * 2) : 0;
    box(c, 50 + sh, 20, 262, 69, "rgba(243,231,206,0.95)", "#4b3a30", 2, rgba("#8a6c4a", 0.45));
    txt(c, "奥托的证词", 57 + sh, 24, RED);
    wrap(c, r.claim, 248).slice(0, 4).forEach((ln, i) => txt(c, ln, 57 + sh, 38 + i * 12, INK));

    const dlgOpen = this.dlg && this.dlg.open;
    if (!dlgOpen) {
      // 提示行（左：本轮提示／结论；右：破绽标记）+ 底栏操作提示
      if (this.phase === "ask") {
        txt(c, r.askPrompt, 10, 93, GOLD);
        this.drawAsks(c);
      } else if (this.phase === "pick" || this.phase === "hit") {
        if (this.phase === "hit") {
          txt(c, REBUT.hitLines[r.right], 12, 93, GOLD);
          if (this.holed) txt(c, "完美对质", 310, 93, GOLD, "right");
        } else {
          txt(c, "出示哪条推证？", 10, 93, GOLD);
          if (this.holed) txt(c, "破绽已问中 · 完美对质", 310, 93, GOLD, "right");
        }
        this.drawEvs(c);
      }
      txt(c, this.phase === "ask"
        ? "↑↓ 选择 · Enter / E 问出口 ｜ 问中破绽更稳"
        : "↑↓ 选择 · Enter / E 出示 ｜ 只有推证驳得倒他", 8, 168, "#8d82a8");
    }
    if (this.phase === "hit" && !dlgOpen) this.drawHit(c);
    if (this.fb) this.drawFb(c);
    if (dlgOpen) this.dlg.draw(c);
  },
  drawAsks(c) {
    const r = this.round();
    this._bars = [];
    for (let i = 0; i < r.asks.length; i++) {
      const a = r.asks[i], y = BAR_Y + i * BAR_STEP, sel = i === this.askSel;
      box(c, 8, y, 304, BAR_H, sel ? "rgba(243,231,206,0.95)" : "rgba(243,231,206,0.5)",
        sel ? RED : "rgba(138,108,74,0.45)", sel ? 2 : 1);
      txt(c, String(i + 1), 16, y + 2, sel ? RED : INK3);
      txt(c, a.t, 32, y + 2, sel ? INK : INK2);
      this._bars.push({ x: 8, y, w: 304, h: BAR_H });
    }
  },
  drawEvs(c) {
    const list = this.evList();
    this._bars = [];
    for (let i = 0; i < list.length; i++) {
      const ev = list[i], y = BAR_Y + i * BAR_STEP, sel = i === this.evSel, ex = this.excluded.has(ev.id);
      box(c, 8, y, 304, BAR_H, sel ? "rgba(243,231,206,0.95)" : "rgba(243,231,206,0.5)",
        sel ? PURPLE : "rgba(138,108,74,0.45)", sel ? 2 : 1);
      seal(c, "推", 14, y + 2, 13, ex ? "rgba(42,36,48,0.3)" : PURPLE);
      txt(c, ev.name, 33, y + 2, ex ? INK3 : sel ? INK : INK2);
      if (ex) txt(c, "已驳回", 304, y + 2, INK3, "right");
      this._bars.push({ x: 8, y, w: 304, h: BAR_H });
    }
  },
  drawHit(c) {
    const k = Math.min(1, this.hitT / 0.16);
    const a = k;
    c.save();
    c.globalAlpha = a;
    c.translate(238, 48 - (1 - k) * 10);
    c.rotate(-0.13);
    c.strokeStyle = RED; c.lineWidth = 2;
    c.strokeRect(-34, -19, 68, 38);
    c.lineWidth = 1;
    c.strokeRect(-31, -16, 62, 32);
    bigTxt(c, "矛盾", 0, -13, RED, 2, "center");
    c.restore();
    c.globalAlpha = 1;
  },
  drawFb(c) {
    c.fillStyle = "rgba(10,8,20,0.55)";
    c.fillRect(0, 0, W, H);
    const sh = this.shake > 0 ? Math.round(Math.sin(this.shake * 70) * 2) : 0;
    box(c, 24 + sh, 56, 272, 82, "#f8f0dc", "#4b3a30", 2, rgba("#8a6c4a", 0.45));
    txt(c, "—— 被他挡了回来 ——", 160 + sh, 62, RED, "center");
    wrap(c, this.fb.text, 252).slice(0, 3).forEach((ln, i) => txt(c, ln, 34 + sh, 80 + i * 12, INK2));
    txt(c, "Enter / 点击 继续", 160 + sh, 120, INK3, "center");
  },
};
