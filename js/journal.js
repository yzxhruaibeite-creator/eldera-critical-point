// 手记
// 序章（from = wild/hollow/guild）读 JOURNAL0 / G.s0；第一章（from = office/town/well）读 JOURNAL1 / G.s1。
// 第一章第二节（from = c1town/c1well）进入「案卷」模式：搜证（证物）→ 两条并置 → 三选一 → 推证（CASE1 / G.s1b）。
// 第一章第三节（from = c1off/c1mist/c1grove/c1inner）沿用两页签手记：记事 / 同行·钩子（JOURNAL3 / G.s1c）。
// 第一章第四节（from = c1court/c1bridge/c1dead/c1oath/c1carriage）进入「案卷」模式（CASE4 / G.s1d）：9 证物 / 6 推证。
// 第一章终幕（from = c1shelter/c1wall/c1vault/c1exit）沿用同一案卷布局（CASE5 / G.s1e）：6 证物 / 4 推证。
import { JOURNAL0 } from "./story0.js?v=140";
import { JOURNAL1 } from "./story1.js?v=140";
import { CASE1 } from "./story1b.js?v=140";
import { CASE4 } from "./story1d.js?v=140";
import { CASE5 } from "./story1e.js?v=140";
import { JOURNAL3 } from "./story1c.js?v=140";
import { G } from "./state.js?v=140";
import { Snd } from "./audio.js?v=140";
import { IMG } from "./assets.js?v=140";
import { INK, INK2, INK3, RED, txt, wrap, box, seal, rgba } from "./ui.js?v=140";

const AFF_NAMES = ["露米娜", "翁布拉", "奥雷利安", "塞勒涅", "伊格涅斯", "泽菲拉", "泰拉", "泰坦尼亚", "奈罗", "菲尼克斯",
  "利维坦", "奎扎尔", "卡奥斯", "世界树之血", "龙语聆听", "空白魔纹", "信仰容器", "英灵共感", "门之适性", "双魂回响"];
const CH1_PLACES = ["office", "town", "well"];
const C1B_PLACES = ["c1town", "c1well"];
const C1C_PLACES = ["c1off", "c1mist", "c1grove", "c1inner"];
const C1D_PLACES = ["c1court", "c1bridge", "c1dead", "c1oath", "c1carriage"];
const C1E_PLACES = ["c1shelter", "c1wall", "c1vault", "c1exit"];
const TIER = {
  "实": { c: "#a5372c", name: "实证" },
  "旁": { c: "#8a6c2c", name: "旁证" },
  "推": { c: "#6a3fa8", name: "推证" },
};
const FAINT = "rgba(42,36,48,0.28)";

export const Journal = {
  enter(p = {}) {
    this.from = p.from || "wild";
    this.mode = C1E_PLACES.includes(this.from) ? 5 : C1D_PLACES.includes(this.from) ? 4 : C1B_PLACES.includes(this.from) ? 2 : CH1_PLACES.includes(this.from) ? 1 : C1C_PLACES.includes(this.from) ? 3 : 0;
    this.tab = p.tab || 0;
    this.sel = p.sel || 0;
    if (this.mode === 2 || this.mode === 4 || this.mode === 5) {
      this.tab = 0;
      this.cT = 0;
      this.cFocus = 0;
      this.cPick = [];
      this.cStage = "browse";   // browse / pick（三选一）/ got（推证已成）
      this.cOpt = 0;
      this.cDed = null;
      this.cFb = null;          // { kind: "bad" | "opt", text }
      this.cShake = 0;
      this.cGotNew = false;
      this._optY = 0;
    }
    Snd.open();
  },
  update(dt) {
    if (this.mode !== 2 && this.mode !== 4 && this.mode !== 5) return;
    this.cT = (this.cT || 0) + dt;
    if (this.cShake > 0) this.cShake = Math.max(0, this.cShake - dt);
  },

  // ================================================================ 序章 / 第一章（两页签手记）
  data() { return this.mode === 3 ? JOURNAL3 : this.mode ? JOURNAL1 : JOURNAL0; },
  st() { return this.mode === 3 ? G.s1c : this.mode ? G.s1 : G.s0; },
  items(tab = this.tab) { return tab === 0 ? this.data().records : this.data().sides; },
  talkTotal() { return this.mode ? 7 : 3; },
  isLocked(item, i) {
    if (this.mode === 3) return !!(item.req && !G.s1c.flags[item.req]);
    if (this.mode) return !!(item.req && !G.s1.flags[item.req]);
    return i >= 2 && !G.flags.registered;
  },
  close() {
    Snd.close();
    G.goto(this.from, { keep: true });
  },
  moveSel(d) {
    const n = this.items().length;
    this.sel = ((this.sel + d) % n + n) % n;
    Snd.move();
  },
  key(k) {
    if (this.mode === 2 || this.mode === 4 || this.mode === 5) { this.keyCase(k); return; }
    if (k === "tab" || k === "esc" || k === "enter" || k === "e") { this.close(); return; }
    if (k === "left" || k === "right" || k === "1" || k === "2") {
      this.tab = k === "left" || k === "1" ? 0 : 1;
      this.sel = Math.min(this.sel, this.items().length - 1);
      Snd.move();
    }
    if (k === "up") this.moveSel(-1);
    if (k === "down") this.moveSel(1);
  },
  pointer(type, x, y) {
    if (this.mode === 2 || this.mode === 4 || this.mode === 5) { this.pointerCase(type, x, y); return; }
    if (type !== "down") return;
    if (y < 34) {
      this.tab = x < 160 ? 0 : 1;
      this.sel = Math.min(this.sel, this.items().length - 1);
      Snd.move();
      return;
    }
    if (x < 148 && y >= 36 && y < 162) {
      const n = this.items().length;
      const unit = n > 8 ? 14 : n > 7 ? 15 : 18;
      const i = Math.floor((y - 37) / unit);
      if (i >= 0 && i < n) { this.sel = i; Snd.move(); return; }
    }
    this.close();
  },
  draw(c) {
    c.drawImage(IMG.paper, 0, 0);
    if (this.mode === 2 || this.mode === 4 || this.mode === 5) { this.drawCase(c); return; }
    const J = this.data();
    txt(c, this.mode === 3 ? "手记 · 第三节 迷途之雾" : this.mode ? "手记 · 第一章 第一份委托" : "手记 · 序章 异界之魂", 10, 5, INK);
    txt(c, "Tab / Enter 合上", 310, 5, INK3, "right");
    for (let i = 0; i < 2; i++) {
      const x = 8 + i * 154, w = 150, on = this.tab === i;
      box(c, x, 18, w, 15, on ? "#f3e7ce" : "rgba(42,36,48,0.06)", on ? "#8a6c4a" : "rgba(42,36,48,0.22)", 1);
      txt(c, J.tabs[i], x + 6, 21, on ? RED : INK3);
    }
    this.drawBody(c);
    const s = this.st();
    if (this.mode === 3) txt(c, "记事 " + s.seen.size + "/" + J.records.length, 10, 168, INK3);
    else txt(c, "观察 " + s.seen.size + "/" + J.records.length + " · 对白 " + s.talked.size + "/" + this.talkTotal(), 10, 168, INK3);
    txt(c, "↑↓ 选条 · ←→ 翻页", 310, 168, INK3, "right");
  },
  drawBody(c) {
    const J = this.data();
    const items = this.items();
    const n = items.length;
    const unit = n > 8 ? 14 : n > 7 ? 15 : 18;
    const isRec = this.tab === 0;
    // 左：条目列表
    for (let i = 0; i < n; i++) {
      const it = items[i], y = 37 + i * unit;
      const locked = !isRec && this.isLocked(it, i);
      const got = isRec && this.st().seen.has(it.k);
      if (i === this.sel) box(c, 8, y - 1, 136, unit - 1, "rgba(190,150,70,0.16)", "rgba(138,108,74,0.5)");
      const ty = unit >= 18 ? y + 2 : unit === 15 ? y + 1 : y;
      if (isRec) {
        txt(c, got ? "◆ " : "◇ ", 12, ty, got ? RED : INK3);
        txt(c, got ? it.n : "未记下", 28, ty, got ? INK : INK3);
      } else {
        txt(c, locked ? "？ " : "◆ ", 12, ty, locked ? INK3 : RED);
        txt(c, locked ? "未解锁" : (it.short || it.n), 28, ty, locked ? INK3 : INK);
      }
    }
    // 右：条目详情
    box(c, 152, 36, 160, 124, "rgba(255,252,244,0.62)", "rgba(138,108,74,0.4)");
    const cur = items[Math.min(this.sel, n - 1)];
    if (!cur) return;
    if (isRec) {
      const got = this.st().seen.has(cur.k);
      txt(c, cur.n, 160, 43, got ? INK : INK3);
      c.fillStyle = "rgba(42,36,48,0.25)"; c.fillRect(160, 57, 144, 1);
      const body = got ? cur.d : "（还没看清这一处。回到场景里靠近目标，按 E 查看。）";
      const lines = wrap(c, body, 144);
      lines.slice(0, 6).forEach((ln, i) => txt(c, ln, 160, 64 + i * 13, got ? INK2 : INK3));
      if (this.mode === 3) txt(c, "第三节 · 迷途之雾", 160, 148, INK3);
      else if (this.mode) txt(c, "第一章 · 灰泉镇", 160, 148, INK3);
      else txt(c, "法则亲和 · " + (G.chosen != null ? AFF_NAMES[G.chosen] : "—"), 160, 148, INK3);
    } else {
      const locked = this.isLocked(cur, this.sel);
      txt(c, locked ? "？" : cur.n, 160, 43, locked ? INK3 : RED);
      c.fillStyle = "rgba(42,36,48,0.25)"; c.fillRect(160, 57, 144, 1);
      const body = locked ? "（尚未发生。）" : cur.d;
      const lines = wrap(c, body, 144);
      lines.slice(0, 6).forEach((ln, i) => txt(c, ln, 160, 64 + i * 13, locked ? INK3 : INK2));
      txt(c, this.mode === 3 ? "第三节 · 同行与钩子" : this.mode ? "第一章 · 同行与钩子" : "序章 · 同行与钩子", 160, 148, INK3);
    }
  },

  // ================================================================ 案卷模式（第二节 6 证物 / 3 推证；第四节 9 / 6；终幕 6 / 4）
  cD() { return this.mode === 5 ? CASE5 : this.mode === 4 ? CASE4 : CASE1; },
  cEv() { return this.mode === 5 ? G.s1e.ev : this.mode === 4 ? G.s1d.ev : G.s1b.ev; },
  cDer() { return this.mode === 5 ? G.s1e.derived : this.mode === 4 ? G.s1d.derived : G.s1b.derived; },
  cFlags() { return this.mode === 5 ? G.s1e.flags : this.mode === 4 ? G.s1d.flags : G.s1b.flags; },
  isWide() { return this.mode === 4 || this.mode === 5; },
  // ================================================================ 案卷模式（第一章第二节）
  cAllDone() { return this.cD().deductions.every((d) => this.cDer().has(d.key)); },
  cTabTo(i) {
    if (this.tab === i) return;
    this.tab = i;
    this.sel = Math.min(this.sel, this.cD().sides.length - 1);
    Snd.move();
  },
  keyCase(k) {
    if (k === "tab") { this.close(); return; }
    if (this.cFb) {
      if (k === "enter" || k === "e" || k === "esc") { this.cFb = null; Snd.back(); }
      return;
    }
    if (k === "esc") {
      if (this.cStage === "pick") { this.cStage = "browse"; this.cDed = null; Snd.back(); }
      else if (this.cStage === "got") this.caseNext();
      else this.close();
      return;
    }
    if (this.cStage === "pick") {
      const n = this.cDed.opts.length;
      if (k === "up") { this.cOpt = (this.cOpt - 1 + n) % n; Snd.move(); }
      else if (k === "down") { this.cOpt = (this.cOpt + 1) % n; Snd.move(); }
      else if (k === "enter" || k === "e") this.caseChoose(this.cOpt);
      else if (k === "1" || k === "2" || k === "3") {
        const i = +k - 1;
        if (i < n) { this.cOpt = i; this.caseChoose(i); }
      }
      return;
    }
    if (this.cStage === "got") {
      if (k === "enter" || k === "e") this.caseNext();
      return;
    }
    // browse
    if (k === "left" || k === "1") { this.cTabTo(0); return; }
    if (k === "right" || k === "2") { this.cTabTo(1); return; }
    if (this.tab === 0) {
      const evs = this.cD().evidence;
      if (k === "up") { this.cFocus = (this.cFocus - 1 + evs.length) % evs.length; Snd.move(); }
      else if (k === "down") { this.cFocus = (this.cFocus + 1) % evs.length; Snd.move(); }
      else if (k === "enter" || k === "e") this.caseToggle(evs[this.cFocus].id);
    } else {
      const n = this.cD().sides.length;
      if (k === "up") { this.sel = (this.sel - 1 + n) % n; Snd.move(); }
      else if (k === "down") { this.sel = (this.sel + 1) % n; Snd.move(); }
    }
  },
  pointerCase(type, x, y) {
    if (this.cFb) {
      if (type === "down") { this.cFb = null; Snd.back(); }
      return;
    }
    if (this.cStage === "pick") {
      const n = this.cDed.opts.length;
      for (let i = 0; i < n; i++) {
        const r = this.caseOptRect(i);
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          if (type === "move") {
            if (this.cOpt !== i) { this.cOpt = i; Snd.move(); }
          } else { this.cOpt = i; this.caseChoose(i); }
          return;
        }
      }
      return;
    }
    if (type !== "down") return;
    if (this.cStage === "got") { this.caseNext(); return; }
    if (x >= 250 && y <= 17) { this.close(); return; }   // 「Tab / Esc 合上」
    if (y >= 161) { this.close(); return; }               // 底栏
    if (y >= 18 && y <= 34) {
      if (x >= 8 && x < 86) this.cTabTo(0);
      else if (x >= 90 && x < 168) this.cTabTo(1);
      return;
    }
    if (this.tab === 1) {
      if (x < 150 && y >= 36 && y < 162) {
        const n = this.cD().sides.length;
        const i = Math.floor((y - 37) / (this.isWide() ? 15 : 18));
        if (i >= 0 && i < n) { this.sel = i; Snd.move(); }
      }
      return;
    }
    if (this.isWide()) {
      if (x >= 6 && x <= 110 && y >= 38 && y <= 158) {
        const n = this.cD().evidence.length;
        const i = Math.floor((y - 39) / 13);
        if (i >= 0 && i < n) { this.cFocus = i; this.caseToggle(this.cD().evidence[i].id); }
      }
      return;
    }
    if (x >= 6 && x <= 150 && y >= 38 && y <= 156) {
      const n = this.cD().evidence.length;
      const i = Math.floor((y - 40) / 19);
      if (i >= 0 && i < n) { this.cFocus = i; this.caseToggle(this.cD().evidence[i].id); }
    }
  },
  caseOptRect(i) {
    return { x: 18, y: this._optY + i * 29, w: 284, h: 27 };
  },
  caseToggle(id) {
    if (!this.cEv().has(id)) {
      Snd.fail();
      this.cShake = 0.3;
      G.toastMsg("这件证物还没到手", 1.6);
      return;
    }
    const i = this.cPick.indexOf(id);
    if (i >= 0) { this.cPick.splice(i, 1); Snd.back(); return; }
    if (this.cPick.length >= 2) this.cPick.shift();
    this.cPick.push(id);
    Snd.move();
    if (this.cPick.length === 2) this.caseCheck();
  },
  caseCheck() {
    const key = this.cPick.slice().sort().join("|");
    const ded = this.cD().deductions.find((d) => d.pair.slice().sort().join("|") === key);
    if (!ded) {
      this.cPick = [];
      this.cFb = { kind: "bad", text: this.cD().tips.badPair };
      this.cShake = 0.3;
      Snd.fail();
      return;
    }
    this.cPick = [];
    this.cDed = ded;
    if (this.cDer().has(ded.key)) {
      this.cGotNew = false;
      this.cStage = "got";
      Snd.stamp();
      return;
    }
    this.cOpt = 0;
    this.cStage = "pick";
    Snd.open();
  },
  caseChoose(i) {
    const ded = this.cDed;
    if (!ded) return;
    if (i !== ded.right) {
      const opt = ded.opts[i];
      this.cFb = { kind: "opt", text: (opt && opt.fb) || "这个结论推不出来。再想想这两条放在一起说明什么。" };
      this.cShake = 0.3;
      Snd.fail();
      return;
    }
    this.cDer().add(ded.key);
    this.cGotNew = true;
    this.cStage = "got";
    Snd.stamp();
    Snd.star();
  },
  caseNext() {
    this.cStage = "browse";
    this.cDed = null;
    this.cPick = [];
    this.cFb = null;
    this.cGotNew = false;
    Snd.back();
  },

  // ---------------------------------------------------------------- 绘制
  drawCase(c) {
    const sh = this.cShake > 0 ? Math.round(Math.sin(this.cShake * 70) * 2) : 0;
    txt(c, this.mode === 5 ? "手记 · 案卷「根下的星」" : this.isWide() ? "手记 · 案卷「树海之缚」" : "手记 · 案卷「带纹的钉」", 10, 5, INK);
    txt(c, "Tab / Esc 合上", 310, 5, INK3, "right");
    const tabs = ["搜证", "同行·钩子"];
    for (let i = 0; i < 2; i++) {
      const x = 8 + i * 82, w = 78, on = this.tab === i;
      box(c, x, 18, w, 15, on ? "#f3e7ce" : "rgba(42,36,48,0.06)", on ? "#8a6c4a" : "rgba(42,36,48,0.22)", 1);
      txt(c, tabs[i], x + 6, 21, on ? RED : INK3);
    }
    txt(c, "证物 " + this.cEv().size + "/" + this.cD().evidence.length + " ｜ 推证 " + this.cDer().size + "/" + this.cD().deductions.length, 310, 21, INK3, "right");
    if (this.tab === 0) { if (this.isWide()) this.drawCaseSearch4(c, sh); else this.drawCaseSearch(c, sh); }
    else this.drawCaseSides(c);
    // 底栏
    let left, right = "←→ 翻页签";
    if (this.tab === 0) {
      if (this.cPick.length === 1) {
        const it = this.cD().evidence.find((e) => e.id === this.cPick[0]);
        left = "已选「" + it.short + "」· 再选一条并排";
      } else left = "↑↓ 选条 · Enter 取 / 取消证物";
    } else {
      left = "↑↓ 选条 · Tab / Esc 合上";
      right = "←→ 翻页签";
    }
    txt(c, left, 8, 168, INK3);
    txt(c, right, 310, 168, INK3, "right");
    // 浮层
    if (this.cStage === "pick") this.drawCasePick(c);
    else if (this.cStage === "got") this.drawCaseGot(c);
    if (this.cFb) this.drawCaseFb(c);
  },
  drawCaseSearch(c, sh) {
    const evs = this.cD().evidence;
    // 左：证物列表
    box(c, 6 + sh, 35, 142, 124, "rgba(255,252,244,0.62)", "rgba(138,108,74,0.4)");
    for (let i = 0; i < evs.length; i++) {
      const it = evs[i], y = 40 + i * 19, got = this.cEv().has(it.id);
      if (i === this.cFocus) box(c, 9, y - 2, 136, 17, "rgba(190,150,70,0.18)", "rgba(138,108,74,0.5)");
      if (got) {
        seal(c, it.grade, 13, y + 1, 13, TIER[it.grade].c);
        txt(c, it.short, 31, y + 1, INK);
        const pi = this.cPick.indexOf(it.id);
        if (pi >= 0) {
          box(c, 126, y + 1, 13, 13, pi === 0 ? "#a5372c" : "#8a6c2c", null);
          txt(c, pi === 0 ? "一" : "二", 132.5, y + 2, "#fff6e4", "center");
        }
      } else {
        seal(c, "？", 13, y + 1, 13, FAINT);
        txt(c, "未搜到", 31, y + 1, INK3);
        txt(c, it.where, 142, y + 1, INK3, "right");
      }
    }
    // 右：详情 / 玩法
    box(c, 152, 35, 160, 124, "rgba(255,252,244,0.62)", "rgba(138,108,74,0.4)");
    if (this.cPick.length === 1) {
      const it = evs.find((e) => e.id === this.cPick[0]);
      const tier = TIER[it.grade];
      txt(c, it.short, 160, 41, INK);
      txt(c, tier.name + " · " + it.where, 160, 56, tier.c);
      c.fillStyle = "rgba(42,36,48,0.25)"; c.fillRect(160, 70, 144, 1);
      wrap(c, it.desc, 144).slice(0, 5).forEach((ln, i) => txt(c, ln, 160, 76 + i * 13, INK2));
      txt(c, "再选一条并排 → 三选一", 160, 146, RED);
      return;
    }
    txt(c, "怎么查", 160, 41, INK);
    const n = this.cDer().size;
    if (n === 0) {
      wrap(c, this.cD().tips.empty, 144).slice(0, 5).forEach((ln, i) => txt(c, ln, 160, 55 + i * 12, INK2));
      c.fillStyle = "rgba(42,36,48,0.2)"; c.fillRect(160, 117, 144, 1);
      txt(c, "还没有推证", 160, 123, INK3);
      txt(c, "选两条证物并排 → 三选一", 160, 139, RED);
      return;
    }
    const done = this.cAllDone();
    if (done) {
      wrap(c, this.cD().tips.allDone, 144).slice(0, 3).forEach((ln, i) => txt(c, ln, 160, 55 + i * 12, RED));
    } else {
      txt(c, "搜证：收进证物", 160, 55, INK2);
      txt(c, "并排：选中两条", 160, 67, INK2);
      txt(c, "三选一 → 推证", 160, 79, INK2);
    }
    c.fillStyle = "rgba(42,36,48,0.2)"; c.fillRect(160, 94, 144, 1);
    txt(c, "推证 " + n + "/" + this.cD().deductions.length, 160, 99, INK3);
    for (let k = 0; k < this.cD().deductions.length; k++) {
      const d = this.cD().deductions[k], y = 112 + k * 15, got = this.cDer().has(d.key);
      seal(c, "推", 160, y, 13, got ? TIER["推"].c : FAINT);
      txt(c, got ? d.short : "？？？", 177, y + 1, got ? INK : INK3);
    }
  },
  // 第四节：9 证物 / 6 推证（左栏收窄到 104，右栏两列三行摆推证）
  drawCaseSearch4(c, sh) {
    const evs = this.cD().evidence, der = this.cD().deductions;
    const n = this.cDer().size;
    // 左：证物列表
    box(c, 6 + sh, 35, 104, 127, "rgba(255,252,244,0.62)", "rgba(138,108,74,0.4)");
    for (let i = 0; i < evs.length; i++) {
      const it = evs[i], y = 39 + i * 13, got = this.cEv().has(it.id);
      if (i === this.cFocus) box(c, 8, y - 1, 100, 13, "rgba(190,150,70,0.18)", "rgba(138,108,74,0.5)");
      if (got) {
        seal(c, it.grade, 10, y, 12, TIER[it.grade].c);
        txt(c, it.short, 25, y, INK);
        const pi = this.cPick.indexOf(it.id);
        if (pi >= 0) {
          box(c, 92, y, 12, 12, pi === 0 ? "#a5372c" : "#8a6c2c", null);
          txt(c, pi === 0 ? "一" : "二", 98, y + 1, "#fff6e4", "center");
        }
      } else {
        seal(c, "？", 10, y, 12, FAINT);
        txt(c, "未搜到", 25, y, INK3);
      }
    }
    // 右：详情 / 玩法 + 六条推证（两列三行）
    box(c, 112, 35, 202, 127, "rgba(255,252,244,0.62)", "rgba(138,108,74,0.4)");
    if (this.cPick.length === 1) {
      const it = evs.find((e) => e.id === this.cPick[0]);
      const tier = TIER[it.grade];
      txt(c, it.short, 118, 40, INK);
      txt(c, tier.name + " · " + it.where, 118, 55, tier.c);
      c.fillStyle = "rgba(42,36,48,0.25)"; c.fillRect(118, 69, 190, 1);
      wrap(c, it.desc, 188).slice(0, 5).forEach((ln, i) => txt(c, ln, 118, 75 + i * 12, INK2));
      txt(c, "再选一条并排 → 三选一", 118, 146, RED);
      return;
    }
    txt(c, "怎么查", 118, 40, INK);
    const done = this.cAllDone();
    const tip = done ? this.cD().tips.allDone : n === 0 ? this.cD().tips.empty : "搜证：收进证物；并排：选中两条；三选一 → 推证。";
    wrap(c, tip, 188).slice(0, 4).forEach((ln, i) => txt(c, ln, 118, 54 + i * 12, done ? RED : INK2));
    c.fillStyle = "rgba(42,36,48,0.2)"; c.fillRect(118, 102, 190, 1);
    txt(c, "推证 " + n + "/" + der.length, 118, 106, INK3);
    for (let k = 0; k < der.length; k++) {
      const d = der[k], col = k % 2, row = Math.floor(k / 2);
      const x = 118 + col * 96, y = 119 + row * 14, got = this.cDer().has(d.key);
      c.fillStyle = got ? TIER["推"].c : FAINT;
      c.fillRect(x, y + 3, 5, 5);
      txt(c, got ? d.short : "？？？", x + 9, y, got ? INK : INK3);
    }
  },
  drawCaseSides(c) {
    const items = this.cD().sides, n = items.length;
    const unit = n > 7 ? 15 : 18;
    for (let i = 0; i < n; i++) {
      const it = items[i], y = 37 + i * unit;
      const locked = !!(it.req && !this.cFlags()[it.req]);
      if (i === this.sel) box(c, 8, y - 1, 136, unit - 1, "rgba(190,150,70,0.16)", "rgba(138,108,74,0.5)");
      txt(c, locked ? "？ " : "◆ ", 12, y + 2, locked ? INK3 : RED);
      txt(c, locked ? "未解锁" : it.short, 28, y + 2, locked ? INK3 : INK);
    }
    box(c, 152, 36, 160, 124, "rgba(255,252,244,0.62)", "rgba(138,108,74,0.4)");
    const cur = items[Math.min(this.sel, n - 1)];
    if (!cur) return;
    const locked = !!(cur.req && !this.cFlags()[cur.req]);
    txt(c, locked ? "？" : cur.n, 160, 43, locked ? INK3 : RED);
    c.fillStyle = "rgba(42,36,48,0.25)"; c.fillRect(160, 57, 144, 1);
    const lines = wrap(c, locked ? "（尚未发生。）" : cur.d, 144);
    lines.slice(0, 7).forEach((ln, i) => txt(c, ln, 160, 64 + i * 13, locked ? INK3 : INK2));
  },
  drawCasePick(c) {
    const ded = this.cDed;
    if (!ded) return;
    c.fillStyle = "rgba(10,8,20,0.52)";
    c.fillRect(0, 0, 320, 180);
    const sh = this.cShake > 0 ? Math.round(Math.sin(this.cShake * 70) * 2) : 0;
    const X = 10 + sh;
    box(c, X, 8, 300, 164, "#f8f0dc", "#4b3a30", 2, rgba("#8a6c4a", 0.45));
    txt(c, "并置推论 · 三选一", 18 + sh, 14, RED);
    txt(c, "推证待成", 302 + sh, 14, INK3, "right");
    const ql = wrap(c, ded.q, 284).slice(0, 2);
    ql.forEach((ln, i) => txt(c, ln, 18 + sh, 30 + i * 12, INK));
    const oy = 30 + ql.length * 12 + 4;
    this._optY = oy;
    for (let i = 0; i < ded.opts.length; i++) {
      const y = oy + i * 29, sel = i === this.cOpt;
      box(c, 18 + sh, y, 284, 27, sel ? "rgba(165,55,44,0.10)" : "rgba(255,252,244,0.55)",
        sel ? RED : "rgba(138,108,74,0.42)", sel ? 2 : 1);
      txt(c, String(i + 1), 27 + sh, y + 8, sel ? RED : INK3);
      const lines = wrap(c, ded.opts[i].t, 244).slice(0, 2);
      const ty = y + (lines.length === 1 ? 8 : 2);
      lines.forEach((ln, k) => txt(c, ln, 42 + sh, ty + k * 12, sel ? INK : INK2));
    }
    txt(c, "↑↓ 选择 · Enter 落笔 · 1/2/3 直选 · Esc 返回", 160, 155, INK3, "center");
  },
  drawCaseGot(c) {
    const ded = this.cDed;
    if (!ded) return;
    c.fillStyle = "rgba(10,8,20,0.52)";
    c.fillRect(0, 0, 320, 180);
    box(c, 14, 24, 292, 130, "#f8f0dc", "#4b3a30", 2, rgba("#8a6c4a", 0.45));
    seal(c, "推", 24, 33, 20, TIER["推"].c);
    txt(c, ded.name, 50, 37, "#5b3494");
    c.fillStyle = "rgba(42,36,48,0.25)"; c.fillRect(24, 58, 272, 1);
    wrap(c, ded.text, 272).slice(0, 5).forEach((ln, i) => txt(c, ln, 24, 66 + i * 13, INK2));
    txt(c, this.cGotNew ? "推证已成 · 已录案卷 ｜ Enter 收入手记" : "此证已在案卷中 ｜ Enter 返回",
      160, 138, this.cGotNew ? RED : INK3, "center");
  },
  drawCaseFb(c) {
    const fb = this.cFb;
    c.fillStyle = "rgba(10,8,20,0.55)";
    c.fillRect(0, 0, 320, 180);
    const sh = this.cShake > 0 ? Math.round(Math.sin(this.cShake * 70) * 2) : 0;
    box(c, 24 + sh, 46, 272, 92, "#f8f0dc", "#4b3a30", 2, rgba("#8a6c4a", 0.45));
    txt(c, fb.kind === "bad" ? "—— 两份对不上 ——" : "—— 墨迹被吞了回去 ——", 160 + sh, 53, RED, "center");
    wrap(c, fb.text, 252).slice(0, 3).forEach((ln, i) => txt(c, ln, 34 + sh, 72 + i * 12, INK2));
    txt(c, "Enter / 点击 继续", 160 + sh, 122, INK3, "center");
  },
};
