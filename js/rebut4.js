// 第一章第四节「树海之缚」· 三轮驳斥（对质执枝者伊瑟恩）
// 每轮两段：先驳「事实层」→ 他改口（retort）→ 再驳「改口层」→ 他再改口（retort2）
// → 三问一（asks 里只有一条问中破绽，key:true）→ 驳回（rebut 长段）
// 三轮都问中破绽 = 完美对质（G.s1d.perfect）；三轮驳完 → 验誓台（c1oath）
import { REBUT4, CASE4 } from "./story1d.js?v=145";
import { G } from "./state.js?v=145";
import { Snd } from "./audio.js?v=145";
import { IMG } from "./assets.js?v=145";
import { W, H, INK, INK2, INK3, RED, txt, wrap, box, seal, glow, bigTxt, Dialog, rgba } from "./ui.js?v=145";

const PURPLE = "#6a3fa8";
const GOLD = "#ffd98a";
const COL_X = [8, 162], COL_W = 150, BAR_Y = 106, BAR_STEP = 21, BAR_H = 16;
const ASK_Y = 106, ASK_STEP = 21, ASK_H = 17;
const ASK_X = 8, ASK_W = 304;

export const Rebuttal4 = {
  enter() {
    this.t = 0;
    this.dlg = null;
    this.idx = 0;
    this.stage = 0;          // 0 事实层 / 1 改口层
    this.phase = "intro";    // intro / pick / hit / retort / ask / askReply / rebut
    this.askSel = 0;
    this.evSel = 0;
    this.fb = null;
    this.hitT = 0;
    this.shake = 0;
    this.perfect = 0;        // 三轮中问中破绽的次数
    this.holed = false;      // 本轮是否问中破绽
    this.excluded = new Set();
    this._bars = [];
    G.s1d.place = "rebut4";
    Snd.tower(true);
    this.say(REBUT4.intro, () => this.startRound());
  },
  say(pages, onDone) {
    this.dlg = new Dialog(pages, { onDone: () => { this.dlg = null; if (onDone) onDone(); } });
  },
  round() { return REBUT4.rounds[this.idx]; },
  evList() {
    const out = [];
    CASE4.deductions.forEach((d) => {
      if (G.s1d.derived.has(d.key)) out.push({ id: d.key, name: d.short });
    });
    return out;
  },
  startRound() {
    this.stage = 0;
    this.phase = "pick";
    this.holed = false;
    this.askSel = 0;
    this.evSel = 0;
    this.fb = null;
    this.excluded = new Set();
    this._bars = [];
  },
  afterRebutt() {
    if (this.idx < REBUT4.rounds.length - 1) {
      this.idx++;
      this.startRound();
      return;
    }
    G.s1d.flags.rebut = true;
    G.s1d.perfect = this.perfect;
    Snd.back();
    G.goto("c1oath", {});
  },
  doAsk(i) {
    const r = this.round();
    const a = r.asks[i];
    this.holed = !!a.key;
    if (a.key) Snd.prove(); else Snd.ok();
    this.phase = "askReply";
    this.say(a.reply, () => {
      if (this.holed) {
        this.perfect++;
        Snd.star();
        G.toastMsg("完美对质 · 破绽问中 " + this.perfect + "/3", 2.2);
      }
      this.phase = "rebut";
      this.say(r.rebut, () => this.afterRebutt());
    });
  },
  moveEv(dx, dy) {
    const list = this.evList(), n = list.length;
    if (!n) return;
    const cols = 2, rows = Math.ceil(n / 2);
    let col = this.evSel % cols, row = Math.floor(this.evSel / cols);
    let hit = -1;
    for (let s = 0; s < 6 && hit < 0; s++) {
      if (dx) col = (col + dx + cols) % cols;
      else row = (row + dy + rows) % rows;
      const i = row * cols + col;
      if (i < n && i !== this.evSel && !this.excluded.has(list[i].id)) hit = i;
    }
    if (hit >= 0) { this.evSel = hit; Snd.move(); }
  },
  present(ev) {
    if (!ev) return;
    const r = this.round();
    const rightId = r.picks[this.stage].right;
    if (ev.id === rightId) {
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
    const other = r.picks[1 - this.stage].right;
    this.fb = { text: ev.id === other ? REBUT4.wrong.other : REBUT4.wrong.same };
  },
  update(dt) {
    this.t += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.dlg) { if (this.dlg.open) this.dlg.update(dt); return; }
    if (this.fb) return;
    if (this.phase === "hit") {
      this.hitT += dt;
      if (this.hitT >= 0.95) {
        const r = this.round();
        if (this.stage === 0) {
          this.phase = "retort";
          this.say(r.retort, () => {
            this.stage = 1;
            this.phase = "pick";
            this.evSel = 0;
            this.excluded = new Set();
            this.fb = null;
          });
        } else {
          this.phase = "askPrep";
          this.say(r.retort2, () => {
            this.phase = "ask";
            this.askSel = 0;
            this.fb = null;
          });
        }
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
    if (this.phase === "pick") {
      const list = this.evList(), n = list.length;
      if (k === "up") this.moveEv(0, -1);
      else if (k === "down") this.moveEv(0, 1);
      else if (k === "left") this.moveEv(-1, 0);
      else if (k === "right") this.moveEv(1, 0);
      else if (k === "enter" || k === "e") this.present(list[this.evSel]);
      else if (k >= "1" && k <= "6") {
        const i = +k - 1;
        if (i < n) { this.evSel = i; this.present(list[i]); }
      }
      return;
    }
    if (this.phase === "ask") {
      const n = this.round().asks.length;
      if (k === "up") { this.askSel = (this.askSel - 1 + n) % n; Snd.move(); }
      else if (k === "down") { this.askSel = (this.askSel + 1) % n; Snd.move(); }
      else if (k === "enter" || k === "e") this.doAsk(this.askSel);
      else if (k >= "1" && k <= "3") {
        const i = +k - 1;
        if (i < n) { this.askSel = i; this.doAsk(i); }
      }
    }
  },
  pointer(type, x, y) {
    if (this.dlg && this.dlg.open) { if (type === "down") this.dlg.advance(); return; }
    if (this.fb) { if (type === "down") { this.fb = null; Snd.back(); } return; }
    if (this.phase !== "pick" && this.phase !== "ask") return;
    for (const b of this._bars) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.kind === "ev") {
          const list = this.evList();
          if (list[b.i] && this.excluded.has(list[b.i].id)) return;
          if (type === "move") {
            if (this.evSel !== b.i) { this.evSel = b.i; Snd.move(); }
          } else { this.evSel = b.i; this.present(list[b.i]); }
        } else {
          if (type === "move") {
            if (this.askSel !== b.i) { this.askSel = b.i; Snd.move(); }
          } else { this.askSel = b.i; this.doAsk(b.i); }
        }
        return;
      }
    }
  },

  // ---------------------------------------------------------------- 绘制
  draw(c) {
    const bg = IMG.bgElfOath;
    if (bg && bg.width) { c.imageSmoothingEnabled = false; c.drawImage(bg, 0, 0); }
    c.fillStyle = "rgba(7,6,16,0.62)";
    c.fillRect(0, 0, W, H);
    glow(c, 160, 82, 54, "#9fe8d8", 0.10 + 0.03 * Math.sin(this.t * 1.6));
    // 顶栏
    c.fillStyle = "rgba(8,6,18,0.82)";
    c.fillRect(0, 0, W, 18);
    c.fillStyle = "rgba(255,217,138,0.3)";
    c.fillRect(0, 18, W, 1);
    txt(c, REBUT4.title, 8, 3, "#ffe2a6");
    const stageTxt = this.phase === "ask" || this.phase === "askReply" ? "问话"
      : this.stage === 0 ? "第一段 · 驳事实" : "第二段 · 驳改口";
    txt(c, "第 " + (this.idx + 1) + " / " + REBUT4.rounds.length + " 轮 · " + stageTxt, 312, 3, "#cbbde6", "right");
    // 伊瑟恩（2 倍立绘）
    if (IMG.npcIsen && IMG.npcIsen.width) {
      c.imageSmoothingEnabled = false;
      c.drawImage(IMG.npcIsen, 0, 0, 16, 28, 12, 30, 32, 56);
    }
    // 证词 / 改口
    const r = this.round();
    const sh = this.shake > 0 ? Math.round(Math.sin(this.shake * 70) * 2) : 0;
    box(c, 50 + sh, 20, 262, 69, "rgba(243,231,206,0.95)", "#4b3a30", 2, rgba("#8a6c4a", 0.45));
    const claim = (this.stage === 0 && (this.phase === "intro" || this.phase === "pick" || this.phase === "hit")) ? r.claim : r.claim2;
    txt(c, this.stage === 0 ? "伊瑟恩的证词" : "伊瑟恩改口", 57 + sh, 24, RED);
    wrap(c, claim, 248).slice(0, 4).forEach((ln, i) => txt(c, ln, 57 + sh, 38 + i * 12, INK));

    const dlgOpen = this.dlg && this.dlg.open;
    if (!dlgOpen) {
      if (this.phase === "pick") {
        txt(c, "出示哪条推证？", 10, 93, GOLD);
        if (this.stage === 0) txt(c, "驳事实", 310, 93, GOLD, "right");
        else txt(c, this.holed ? "完美对质 · 破绽已问中" : "驳改口", 310, 93, GOLD, "right");
        this.drawEvs(c);
      } else if (this.phase === "hit") {
        txt(c, r.picks[this.stage].line, 12, 93, GOLD);
        this.drawEvs(c);
      } else if (this.phase === "ask") {
        txt(c, r.askPrompt, 10, 93, GOLD);
        this.drawAsks(c);
      }
      const hint = this.phase === "ask"
        ? "↑↓ 选择 · Enter/E 问出口 ｜ 问中破绽=完美对质"
        : "↑↓←→ 选择 · Enter/E 出示 ｜ 用推证驳他";
      txt(c, hint, 8, 168, "#8d82a8");
    }
    if (this.phase === "hit" && !dlgOpen) this.drawHit(c);
    if (this.fb) this.drawFb(c);
    if (dlgOpen) this.dlg.draw(c);
  },
  drawEvs(c) {
    const list = this.evList();
    this._bars = [];
    for (let i = 0; i < list.length; i++) {
      const ev = list[i];
      const col = i % 2, row = Math.floor(i / 2);
      const x = COL_X[col], y = BAR_Y + row * BAR_STEP;
      const sel = i === this.evSel, ex = this.excluded.has(ev.id);
      box(c, x, y, COL_W, BAR_H, sel ? "rgba(243,231,206,0.95)" : "rgba(243,231,206,0.5)",
        sel ? PURPLE : "rgba(138,108,74,0.45)", sel ? 2 : 1);
      seal(c, "推", x + 4, y + 1, 12, ex ? "rgba(42,36,48,0.3)" : PURPLE);
      txt(c, ev.name, x + 19, y + 2, ex ? INK3 : sel ? INK : INK2);
      if (ex) txt(c, "已驳回", x + COL_W - 3, y + 2, INK3, "right");
      this._bars.push({ kind: "ev", i, x, y, w: COL_W, h: BAR_H });
    }
  },
  drawAsks(c) {
    const r = this.round();
    this._bars = [];
    for (let i = 0; i < r.asks.length; i++) {
      const a = r.asks[i], y = ASK_Y + i * ASK_STEP, sel = i === this.askSel;
      box(c, ASK_X, y, ASK_W, ASK_H, sel ? "rgba(243,231,206,0.95)" : "rgba(243,231,206,0.5)",
        sel ? RED : "rgba(138,108,74,0.45)", sel ? 2 : 1);
      txt(c, String(i + 1), 16, y + 2, sel ? RED : INK3);
      txt(c, a.t, 32, y + 2, sel ? INK : INK2);
      this._bars.push({ kind: "ask", i, x: ASK_X, y, w: ASK_W, h: ASK_H });
    }
  },
  drawHit(c) {
    const k = Math.min(1, this.hitT / 0.16);
    c.save();
    c.globalAlpha = k;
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
