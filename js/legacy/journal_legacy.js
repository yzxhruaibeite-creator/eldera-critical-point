// 学者手记 v0.5：四分册（残片 / 见闻 / 综述 / 成长）· 分卷取证 + 二合一推演 · 白话综述随线索开放
import { FRAGS, PAIRS, PAIR_ORDER, CONCLUSION, TOWER_POINTS } from "./data.js";
import { NOTES, NOTE_ORDER, DERIVE, findDeriveByPair, TIERS, RECAP, VAULT_POINTS } from "./story.js";
import { INK, INK2, INK3, RED, txt, para, wrap, rgba, box, seal } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG } from "./assets.js";

const TABS = [
  { id: "frag", label: "残片" },
  { id: "notes", label: "见闻" },
  { id: "recap", label: "综述" },
  { id: "growth", label: "成长" },
];
const TAB_X = (i) => 68 + i * 42, TAB_Y = 3, TAB_W = 40, TAB_H = 15;

const VOLS = [
  { id: "yu", label: "卷一·半声钟", x: 8, w: 78 },
  { id: "tower", label: "塔内取证", x: 90, w: 66 },
  { id: "vault", label: "钟下室取证", x: 160, w: 78 },
];
const VOL_IDS = VOLS.map((v) => v.id);
const POINTS = { tower: TOWER_POINTS, vault: VAULT_POINTS };
const PSHORT = {};
for (const vol of ["tower", "vault"]) {
  PSHORT[vol] = {};
  for (const p of POINTS[vol]) PSHORT[vol][p.id] = p.short;
}
const DERIVED_ORDER = DERIVE.tower.map((d) => d.key).concat(DERIVE.vault.map((d) => d.key));

const cardRect = (i) => ({ x: 8, y: 39 + i * 28, w: 104, h: 25 });
const volRect = (i) => ({ x: VOLS[i].x, y: 23, w: VOLS[i].w, h: 13 });
const BTN = { x: 250, y: 151, w: 58, h: 16 };
const nRow = (i) => ({ x: 8, y: 23 + i * 22, w: 116, h: 20 });
const hit = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const clip = (s, n) => { const a = [...s]; return a.length > n ? a.slice(0, n - 1).join("") + "…" : s; };

const QSHORT = "那夜，警钟为何只响半声？";
const CONCLUSION_RIGHT = CONCLUSION.right;
const CONCLUSION_OPTS = CONCLUSION.opts;
const CONCLUSION_TEXT = CONCLUSION.result;
const CASE_LINES = [
  "大陆历 3999 年冬夜，光辉圣教会的警钟无风自鸣，只响半声而止。长老会说：从未只响半声。",
  "同夜，龙巢山脉一头侦察龙返回，口吐人言：“下面有东西在敲门。”",
];
const SIDE_ITEMS = [["一碗姜汤", "soupUsed"], ["艾尔的旧怀表", "charmGiven"], ["更夫的童谣", "ballad"], ["阿雀的纸风车", "aqueDone"]];
const EGG_ITEMS = [["全鸣铜板", "coin"], ["墙根刻痕", "wallmarks"], ["黑猫肚皮", "catpet"], ["斗笠旅人", "cameo"]];
const derivedColor = (id) => (id.startsWith("td") || id.startsWith("vd") ? TIERS["铁"].pline : null);
const SEAL_CH = { "铁": "铁", "实": "实", "旁": "旁", "口": "述" };

function recapMet(req) {
  if (!req) return true;
  if (req.any && !req.any.some(recapMet)) return false;
  if (req.frag && !G.frags.has(req.frag)) return false;
  if (req.pair && !G.found.has(req.pair)) return false;
  if (req.derived && !G.derived.has(req.derived)) return false;
  if (req.clue && !G.clues.has(req.clue)) return false;
  if (req.deep && !G.deep.has(req.deep)) return false;
  if (req.note && !G.notes.has(req.note)) return false;
  if (req.flag) for (const f of req.flag.split(",")) if (!G.flags[f]) return false;
  return true;
}

export const Journal = {
  // 卷一三则按语齐了，才能合卷
  get ready() { return G.found.has("p1") && G.found.has("p2") && G.found.has("p3"); },
  countNeed() { return ["p1", "p2", "p3"].filter((k) => G.found.has(k)).length; },

  enter(p = {}) {
    this.t = 0;
    this.from = p.from || "rooftop";
    this.shake = 0;
    this.fb = null;
    this.mode = "browse";
    this.tab = "frag";
    if (TABS.some((x) => x.id === p.tab)) this.tab = p.tab;
    if (p.mode === "notes") this.tab = "notes";
    if (p.mode === "recap") this.tab = "recap";
    if (p.mode === "growth") this.tab = "growth";
    this.vol = VOL_IDS.includes(p.vol) ? p.vol : "yu";
    this.conclFocus = 0;
    this.solvedT = 0;
    this.stampT = 0;
    this.stampName = null;
    this.nFocus = Math.max(0, NOTE_ORDER.indexOf(p.note || "soup"));
    this.nScroll = 0; this.nMax = 0;
    this.rScroll = 0; this.rMax = 0;
    this.focus = 0;
    this.sel = (p.sel || "").split(",").filter((s) => this.hasCard(s)).slice(0, 2);
    if (this.sel.length) {
      const idx = this.cardIds().indexOf(this.sel[this.sel.length - 1]);
      if (idx >= 0) this.focus = idx;
    }
    if (p.mode === "conclude" && this.ready) this.mode = "conclude";
    if (p.mode === "result") { this.mode = "result"; this.solvedT = 1; }
    this._opts = [
      { x: 14, y: 60, w: 292, h: 22, i: 0 },
      { x: 14, y: 86, w: 292, h: 22, i: 1 },
      { x: 14, y: 112, w: 292, h: 32, i: 2 },
    ];
    G.toast = null;
    Snd.open();
  },

  // ------------------------------------------------------------ 分卷数据
  clues() { return this.vol === "vault" ? G.deep : G.clues; },
  cardIds() { return this.vol === "yu" ? FRAGS.map((f) => f.id) : POINTS[this.vol].map((p) => p.id); },
  hasCard(id) {
    if (this.vol === "yu") return G.frags.has(id);
    return !!(POINTS[this.vol] && POINTS[this.vol].some((p) => p.id === id) && this.clues().get(id));
  },
  fragSlots() { return this.vol === "yu" && this.ready ? 5 : 4; },

  setTab(tab) {
    if (this.tab === tab) return;
    this.tab = tab;
    this.nScroll = 0; this.rScroll = 0; this.fb = null;
    Snd.open();
  },
  cycleTab(d) {
    const i = TABS.findIndex((x) => x.id === this.tab);
    this.setTab(TABS[(i + d + TABS.length) % TABS.length].id);
  },
  setVol(v) {
    if (this.vol === v) return;
    this.vol = v; this.sel = []; this.focus = 0; this.fb = null;
    Snd.open();
  },
  cycleVol(d) {
    const i = VOL_IDS.indexOf(this.vol);
    this.setVol(VOL_IDS[(i + d + VOL_IDS.length) % VOL_IDS.length]);
  },

  pairKey() {
    if (this.sel.length !== 2) return null;
    return [...this.sel].sort().join("|");
  },

  toggle(id) {
    if (!this.hasCard(id)) { Snd.fail(); this.shake = 0.22; return; }
    const i = this.sel.indexOf(id);
    if (i >= 0) { this.sel.splice(i, 1); Snd.close(); return; }
    if (this.sel.length >= 2) this.sel.shift();
    this.sel.push(id);
    Snd.open();
    if (this.sel.length === 2) this.checkPair();
  },

  checkPair() {
    if (this.vol === "yu") {
      const pr = PAIRS[this.pairKey()];
      if (pr && !G.found.has(pr.key)) {
        G.found.add(pr.key);
        this.stampT = 0.22;
        this.stampName = pr.name;
      }
      return;
    }
    const d = findDeriveByPair(this.vol, this.sel[0], this.sel[1]);
    if (d && !G.derived.has(d.key)) {
      G.derived.add(d.key);
      this.stampT = 0.22;
      this.stampName = d.name;
    }
  },

  choose(i) {
    if (i === CONCLUSION_RIGHT) {
      G.found.add("ok");
      this.mode = "result";
      this.fb = null;
      this.solvedT = 0;
      Snd.stamp();
      Snd.star();
    } else {
      this.fb = { text: CONCLUSION_OPTS[i].fb, t: 0 };
      this.shake = 0.3;
      Snd.fail();
    }
  },

  close() { Snd.close(); G.goto(this.from || "rooftop", { keep: true }); },

  finish() {
    if (this.mode !== "result" || this.solvedT < 0.35) return;
    Snd.ok();
    const from = this.from || "rooftop";
    if (from === "rooftop" && !G.flags.solved) {
      G.flags.solved = true;
      G.toastMsg("结论已封存 · 下梯子去咨询所", 3.6);
    }
    G.goto(from, { keep: true });
  },

  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.solvedT += dt;
    if (this.fb) this.fb.t += dt;
    if (this.stampT > 0) {
      this.stampT -= dt;
      if (this.stampT <= 0) { Snd.stamp(); this.stampName = null; }
    }
  },

  // ------------------------------------------------------------ 键盘
  key(k) {
    if (k === "tab") {
      if (this.tab === "frag" && this.mode === "result") this.finish();
      else this.close();
      return;
    }
    if (this.fb) {
      if (k === "enter" || k === "e" || k === "esc") { this.fb = null; Snd.close(); }
      return;
    }
    if (this.tab === "frag" && this.mode === "conclude") {
      if (k === "up") { this.conclFocus = (this.conclFocus + 2) % 3; Snd.move(); }
      else if (k === "down") { this.conclFocus = (this.conclFocus + 1) % 3; Snd.move(); }
      else if (k === "enter" || k === "e") this.choose(this.conclFocus);
      else if (k === "esc") { this.mode = "browse"; Snd.back(); }
      return;
    }
    if (this.tab === "frag" && this.mode === "result") {
      if (k === "enter" || k === "e" || k === "esc") this.finish();
      return;
    }
    if (k === "q") { this.cycleTab(1); return; }
    if (k === "1" || k === "2" || k === "3" || k === "4") { this.setTab(TABS[+k - 1].id); return; }
    if (k === "n") { this.setTab(this.tab === "notes" ? "frag" : "notes"); return; }

    if (this.tab === "frag") {
      const n = this.fragSlots();
      if (k === "up") { this.focus = (this.focus - 1 + n) % n; Snd.move(); }
      else if (k === "down") { this.focus = (this.focus + 1) % n; Snd.move(); }
      else if (k === "left") this.cycleVol(-1);
      else if (k === "right") this.cycleVol(1);
      else if (k === "esc") this.close();
      else if (k === "enter" || k === "e") {
        if (this.vol === "yu" && this.focus >= 4) {
          if (this.ready) { this.mode = "conclude"; this.conclFocus = 0; Snd.open(); } else Snd.fail();
        } else {
          this.toggle(this.cardIds()[this.focus]);
        }
      }
      return;
    }
    if (this.tab === "notes") {
      if (k === "up" || k === "down") {
        const d = k === "up" ? -1 : 1;
        this.nFocus = (this.nFocus + d + NOTE_ORDER.length) % NOTE_ORDER.length;
        this.nScroll = 0; Snd.move();
      } else if (k === "left") { this.nScroll = Math.max(0, this.nScroll - 2); }
      else if (k === "right") { this.nScroll = Math.min(this.nMax, this.nScroll + 2); }
      else if (k === "esc") this.close();
      return;
    }
    if (this.tab === "recap") {
      if (k === "up") this.rScroll = Math.max(0, this.rScroll - 26);
      else if (k === "down") this.rScroll = Math.min(this.rMax, this.rScroll + 26);
      else if (k === "left") this.rScroll = 0;
      else if (k === "right") this.rScroll = this.rMax;
      else if (k === "esc") this.close();
      return;
    }
    if (k === "esc") this.close();
  },

  // ------------------------------------------------------------ 指针
  pointer(type, x, y) {
    if (type === "down") {
      for (let i = 0; i < TABS.length; i++) {
        if (hit({ x: TAB_X(i), y: TAB_Y, w: TAB_W, h: TAB_H }, x, y)) { this.setTab(TABS[i].id); return; }
      }
    }
    if (this.tab === "notes") {
      if (type === "move" || type === "down") {
        for (let i = 0; i < NOTE_ORDER.length; i++) {
          if (hit(nRow(i), x, y)) {
            if (this.nFocus !== i) { this.nFocus = i; this.nScroll = 0; if (type === "move") Snd.move(); }
            return;
          }
        }
      }
      return;
    }
    if (this.tab !== "frag") return;

    if (this.mode === "result") { if (type === "down") this.finish(); return; }
    if (this.fb) { if (type === "down") { this.fb = null; Snd.close(); } return; }
    if (this.mode === "conclude") {
      if (type === "move" || type === "down") {
        const o = this._opts.find((r) => hit(r, x, y));
        if (o) {
          if (type === "move" && this.conclFocus !== o.i) { this.conclFocus = o.i; Snd.move(); }
          if (type === "down") { this.conclFocus = o.i; this.choose(o.i); }
        }
      }
      return;
    }
    if (type === "move" || type === "down") {
      // 卷签
      for (let i = 0; i < VOLS.length; i++) {
        if (hit(volRect(i), x, y)) {
          if (type === "down") this.setVol(VOL_IDS[i]);
          return;
        }
      }
      for (let i = 0; i < 4; i++) {
        if (hit(cardRect(i), x, y)) {
          if (type === "move") { if (this.focus !== i) { this.focus = i; Snd.move(); } }
          else { this.focus = i; this.toggle(this.cardIds()[i]); }
          return;
        }
      }
      if (this.vol === "yu" && this.ready && hit({ x: BTN.x - 4, y: BTN.y - 4, w: BTN.w + 8, h: BTN.h + 8 }, x, y)) {
        if (type === "move") { if (this.focus !== 4) { this.focus = 4; Snd.move(); } }
        else { this.focus = 4; this.mode = "conclude"; this.conclFocus = 0; Snd.open(); }
      }
      return;
    }
  },

  // ------------------------------------------------------------ 绘制
  draw(ctx) {
    ctx.drawImage(IMG.paper, 0, 0);
    const shx = this.shake > 0 ? Math.round(Math.sin(this.t * 74) * 2.2 * (this.shake / 0.3)) : 0;
    ctx.save();
    if (shx) ctx.translate(shx, 0);

    this.drawTop(ctx);
    if (this.tab === "frag") {
      if (this.mode === "result") { this.drawResult(ctx); ctx.restore(); return; }
      this.drawFragTab(ctx);
    } else if (this.tab === "notes") this.drawNotesTab(ctx);
    else if (this.tab === "recap") this.drawRecapTab(ctx);
    else this.drawGrowthTab(ctx);
    ctx.restore();
    if (this.fb) this.drawFb(ctx);
  },

  drawTop(ctx) {
    txt(ctx, "学者手记", 10, 4, INK);
    for (let i = 0; i < TABS.length; i++) {
      const tb = TABS[i], x = TAB_X(i), on = this.tab === tb.id;
      if (on) {
        ctx.fillStyle = RED;
        ctx.fillRect(x, TAB_Y, TAB_W, TAB_H);
      } else {
        ctx.fillStyle = rgba(RED, 0.05);
        ctx.fillRect(x, TAB_Y, TAB_W, TAB_H);
        ctx.strokeStyle = "rgba(90,70,50,0.45)"; ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, TAB_Y + 0.5, TAB_W - 1, TAB_H - 1);
      }
      txt(ctx, tb.label, x + TAB_W / 2, TAB_Y + 2, on ? "#f8f0dc" : INK2, "center");
    }
    txt(ctx, "Tab 合上", 312, 5, INK3, "right");
    ctx.fillStyle = "rgba(42,36,48,0.4)"; ctx.fillRect(8, 20, 304, 1);
    ctx.fillStyle = "rgba(42,36,48,0.15)"; ctx.fillRect(8, 22, 304, 1);
  },

  // ---------------------------------------------------------- 残片
  drawFragTab(ctx) {
    if (this.mode === "conclude") { this.drawConclude(ctx); return; }
    // 分卷签
    for (let i = 0; i < VOLS.length; i++) {
      const v = VOLS[i], r = volRect(i), on = this.vol === v.id;
      if (on) {
        ctx.fillStyle = rgba(RED, 0.14);
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = RED; ctx.lineWidth = 1.3;
      } else {
        ctx.strokeStyle = "rgba(90,70,50,0.45)"; ctx.lineWidth = 1;
      }
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      txt(ctx, v.label, r.x + r.w / 2, r.y + 1, on ? RED : INK2, "center");
    }
    txt(ctx, "←→ 换卷", 312, 24, INK3, "right");

    this.drawCards(ctx);
    if (this.vol === "yu") {
      ctx.fillStyle = "rgba(42,36,48,0.14)";
      ctx.fillRect(114, 39, 1, 108);
      this.drawPane(ctx);
      this.drawBar(ctx);
    } else {
      ctx.fillStyle = "rgba(42,36,48,0.14)";
      ctx.fillRect(114, 39, 1, 108);
      this.drawDerivePane(ctx);
      this.drawDeriveBar(ctx);
    }
  },

  drawCards(ctx) {
    for (let i = 0; i < 4; i++) {
      const r = cardRect(i);
      const id = this.cardIds()[i];
      const has = this.hasCard(id);
      const selected = this.sel.includes(id);
      const foc = this.focus === i;
      ctx.fillStyle = selected ? "#f8f0dc" : has ? "rgba(246,237,215,0.6)" : "rgba(203,188,156,0.35)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      if (selected) {
        ctx.fillStyle = rgba(RED, 0.06);
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      } else {
        const lw = foc ? 1.5 : 1;
        ctx.strokeStyle = foc ? "#6b4f3d" : "rgba(90,70,50,0.5)";
        ctx.lineWidth = lw;
        ctx.strokeRect(r.x + lw / 2, r.y + lw / 2, r.w - lw, r.h - lw);
      }
      if (this.vol === "yu") {
        const f = FRAGS[i];
        seal(ctx, f.tier, r.x + 6, r.y + 5, 15, has ? RED : "rgba(120,100,80,0.55)");
        txt(ctx, has ? f.card : "未 得", r.x + 26, r.y + 1, has ? INK : INK3);
        txt(ctx, has ? f.tierName : "——", r.x + 26, r.y + 13, has ? INK2 : INK3);
      } else {
        const pt = POINTS[this.vol][i], c = this.clues().get(pt.id);
        const tc = c ? TIERS[c.grade] : null;
        seal(ctx, c ? SEAL_CH[c.grade] : "？", r.x + 6, r.y + 5, 15, c ? tc.pline : "rgba(120,100,80,0.55)");
        txt(ctx, c ? pt.short : "未取证", r.x + 26, r.y + 1, c ? INK : INK3);
        txt(ctx, c ? tc.name : "——", r.x + 26, r.y + 13, c ? tc.pline : INK3);
      }
      if (selected && has) {
        const ord = this.sel.indexOf(id);
        ctx.fillStyle = RED;
        ctx.fillRect(r.x + r.w - 15, r.y + 3, 12, 12);
        txt(ctx, ord === 0 ? "一" : "二", r.x + r.w - 9, r.y + 3, "#f8f0dc", "center");
      }
    }
  },

  drawPane(ctx) {
    const X = 120, MW = 192;
    const TW = 178;
    if (this.sel.length === 0) {
      txt(ctx, "卷宗 · 半声钟", X, 39, RED);
      let y = 52;
      for (const cl of CASE_LINES) {
        y = para(ctx, cl, X, y, TW, INK, 12) + 3;
      }
      if (y + 10 <= 148) txt(ctx, "读左边的残片，再把两张并置。", X, Math.min(148 - 12, y), INK3);
      return;
    }
    const getFrag = (id) => FRAGS.find((f) => f.id === id);
    if (this.sel.length === 1) {
      const f = getFrag(this.sel[0]);
      txt(ctx, f.title, X, 39, INK);
      txt(ctx, f.tier + "档 · " + f.tierName + "｜可信度：" + f.cred, X, 51, INK2);
      txt(ctx, f.src, X, 63, INK3);
      ctx.fillStyle = "rgba(42,36,48,0.25)";
      ctx.fillRect(X, 76, MW, 1);
      const y = para(ctx, f.body, X, 80, TW, INK, 12);
      if (y + 10 <= 148) txt(ctx, "再点一张卡 —— 并置对照", X, Math.min(146, y + 1), INK3);
      return;
    }
    const fa = getFrag(this.sel[0]), fb = getFrag(this.sel[1]);
    const pr = PAIRS[this.pairKey()];
    txt(ctx, "并置 ｜ " + fa.tier + " × " + fb.tier, X, 39, INK2);
    ctx.fillStyle = "rgba(42,36,48,0.25)";
    ctx.fillRect(X, 51, MW, 1);
    if (pr) {
      txt(ctx, pr.name, X, 55, RED);
      const y = para(ctx, pr.text.replace(/\n/g, ""), X, 69, TW, INK, 12);
      const st = pr.need
        ? "—— 已录入按语（" + this.countNeed() + " / 3）"
        : "—— 旁证，不计入三则按语";
      txt(ctx, st, X, Math.min(148 - 12, y + 1), RED);
    } else {
      txt(ctx, "两份记载对不上。", X, 55, INK);
      para(ctx, "纸面上什么也没发生。把讲同一件事的两份材料并排放：讲钟的、讲“半声”的、讲“之后怎么办”的。", X, 70, TW, INK2, 12);
    }
  },

  drawBar(ctx) {
    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 151, 300, 1);
    txt(ctx, "按语", 12, 155, INK2);
    for (let i = 0; i < 3; i++) {
      const got = G.found.has(PAIR_ORDER[i]);
      const bx = 38 + i * 14, by = 154;
      if (got) { ctx.fillStyle = RED; ctx.fillRect(bx, by, 11, 11); }
      ctx.strokeStyle = RED; ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, 10, 10);
      if (!got) { ctx.fillStyle = "rgba(42,36,48,0.28)"; ctx.fillRect(bx + 4, by + 5, 3, 1); }
    }
    txt(ctx, "旁证", 86, 155, INK3);
    const p4 = G.found.has("p4");
    if (p4) { ctx.fillStyle = "#b98a4a"; ctx.fillRect(114, 154, 11, 11); }
    ctx.strokeStyle = "#b98a4a"; ctx.lineWidth = 1;
    ctx.strokeRect(114.5, 154.5, 10, 10);

    if (this.ready) {
      const foc = this.focus === 4;
      ctx.fillStyle = foc ? INK : RED;
      ctx.fillRect(BTN.x, BTN.y, BTN.w, BTN.h);
      txt(ctx, "合卷", BTN.x + 20, BTN.y + 2, "#f8f0dc", "center");
      ctx.fillStyle = "#f8f0dc";
      ctx.fillRect(BTN.x + 34, BTN.y + 4, 2, 2);
      ctx.fillRect(BTN.x + 36, BTN.y + 6, 2, 2);
      ctx.fillRect(BTN.x + 38, BTN.y + 8, 2, 2);
      ctx.fillRect(BTN.x + 36, BTN.y + 10, 2, 2);
      ctx.fillRect(BTN.x + 34, BTN.y + 12, 2, 2);
      txt(ctx, "点两张卡并置", 132, 155, INK3);
    } else if (G.frags.size < 4) {
      txt(ctx, "还缺一张 · 讲“之后该怎么办”的那份", 132, 155, INK3);
    } else {
      txt(ctx, "点两张卡并置", 132, 155, INK3);
    }
  },

  // ---------------------------------------------------------- 塔内 / 钟下室：二合一推演
  drawDerivePane(ctx) {
    const X = 120, MW = 192;
    const vol = this.vol;
    const label = vol === "tower" ? "塔内取证" : "钟下室取证";
    const tierC = TIERS["铁"].pline;
    const pts = POINTS[vol];
    if (this.sel.length === 0) {
      txt(ctx, label + " · 二合一推演", X, 39, RED);
      let y = para(ctx, "四处取证，两两并排。对上的那一对，会推出一条新证「推证」。", X, 52, 178, INK2, 12);
      y += 4;
      const ds = DERIVE[vol];
      const got = ds.filter((d) => G.derived.has(d.key)).length;
      txt(ctx, "推证 " + got + "/" + ds.length, X, y, tierC);
      y += 14;
      for (let i = 0; i < ds.length; i++) {
        const d = ds[i], has = G.derived.has(d.key);
        seal(ctx, "推", X, y, 13, has ? tierC : "rgba(120,100,80,0.5)");
        if (has) txt(ctx, d.name, X + 18, y + 1, INK);
        else {
          const a = PSHORT[vol][d.pair[0]], b = PSHORT[vol][d.pair[1]];
          txt(ctx, a + " × " + b + " · 未推", X + 18, y + 1, INK3);
        }
        y += 15;
      }
      return;
    }
    const g = (id) => {
      const c = this.clues().get(id);
      return c ? TIERS[c.grade] : null;
    };
    if (this.sel.length === 1) {
      const id = this.sel[0], c = this.clues().get(id), tc = g(id);
      const pt = pts.find((p) => p.id === id);
      txt(ctx, pt.short, X, 39, RED);
      let y = para(ctx, c.name, X, 51, 178, INK, 12) + 2;
      txt(ctx, tc.name + " · " + tc.tag, X, y, tc.pline);
      y += 15;
      ctx.fillStyle = "rgba(42,36,48,0.25)";
      ctx.fillRect(X, y, 178, 1);
      y += 4;
      if (c.rec) y = para(ctx, "咨询所登记 · " + c.rec, X, y, 178, INK2, 12);
      else y = para(ctx, vol === "vault" ? "钟下室的取证。石室里冷，纸面无风。" : "亲眼所见，录于手记。", X, y, 178, INK2, 12);
      if (y + 10 <= 148) txt(ctx, "再点一处取证 —— 并置推演", X, Math.min(146, y + 1), INK3);
      return;
    }
    const d = findDeriveByPair(vol, this.sel[0], this.sel[1]);
    if (d) {
      txt(ctx, "二合一推证", X, 39, INK3);
      if (G.derived.has(d.key)) txt(ctx, "已入库 · 对质可用", X + 180, 39, tierC, "right");
      txt(ctx, d.name, X, 51, tierC);
      para(ctx, d.text, X, 65, 180, INK, 12);
    } else {
      txt(ctx, "两份对不上。", X, 39, INK);
      para(ctx, "这两处取证说的不是同一件事。换一对并排——找能互相印证的两处取证。", X, 54, 178, INK2, 12);
    }
  },

  drawDeriveBar(ctx) {
    const vol = this.vol;
    const ds = DERIVE[vol];
    const got = ds.filter((d) => G.derived.has(d.key)).length;
    const tierC = TIERS["铁"].pline;
    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 151, 300, 1);
    txt(ctx, "推证", 12, 155, INK2);
    for (let i = 0; i < ds.length; i++) {
      const has = G.derived.has(ds[i].key);
      const bx = 38 + i * 14, by = 154;
      if (has) { ctx.fillStyle = tierC; ctx.fillRect(bx, by, 11, 11); }
      ctx.strokeStyle = tierC; ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, 10, 10);
      if (!has) { ctx.fillStyle = "rgba(42,36,48,0.28)"; ctx.fillRect(bx + 4, by + 5, 3, 1); }
    }
    txt(ctx, "已推 " + got + "/" + ds.length, 86, 155, got === ds.length ? tierC : INK3);
    txt(ctx, this.sel.length < 2 ? "点两处取证并置" : "换一对再试", 144, 155, INK3);
    txt(ctx, "Q 分册", 312, 155, INK3, "right");
  },

  drawConclude(ctx) {
    txt(ctx, "合卷 · 半声钟", 16, 25, RED);
    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(14, 38, 292, 1);
    txt(ctx, QSHORT, 16, 42, INK);
    for (let i = 0; i < 3; i++) {
      const o = CONCLUSION_OPTS[i], r = this._opts[i];
      const foc = this.conclFocus === i;
      if (foc) {
        ctx.fillStyle = rgba(RED, 0.08);
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = rgba(RED, 0.6); ctx.lineWidth = 1;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      }
      ctx.strokeStyle = foc ? RED : "rgba(90,70,50,0.7)"; ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 6.5, r.y + 4.5, 13, 13);
      txt(ctx, ["1", "2", "3"][i], r.x + 13, r.y + 5, foc ? RED : INK2, "center");
      para(ctx, o.t, r.x + 26, r.y + 5, 258, INK, 14);
    }
    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 151, 300, 1);
    txt(ctx, "↑↓ 选择 · Enter 落笔", 16, 155, INK3);
    txt(ctx, "Esc 返回手记", 306, 155, INK2, "right");
  },

  drawFb(ctx) {
    ctx.fillStyle = "rgba(20,14,16,0.35)";
    ctx.fillRect(0, 0, 320, 180);
    box(ctx, 40, 58, 240, 96, "#f8f0dc", "#2a2430", 2, rgba("#8a6c4a", 0.35));
    txt(ctx, "—— 按语被墨迹吞了回去 ——", 160, 65, RED, "center");
    para(ctx, this.fb.text, 52, 85, 216, INK, 14);
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.t * 6);
    txt(ctx, "点击 / Enter 继续", 160, 135, INK3, "center");
    ctx.globalAlpha = 1;
  },

  // ---------------------------------------------------------- 见闻录
  drawNotesTab(ctx) {
    const got = NOTE_ORDER.filter((id) => G.notes.has(id)).length;
    for (let i = 0; i < NOTE_ORDER.length; i++) {
      const id = NOTE_ORDER[i], nt = NOTES[id], r = nRow(i);
      const has = G.notes.has(id), foc = this.nFocus === i;
      if (foc) {
        ctx.fillStyle = rgba(RED, has ? 0.07 : 0.04);
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = has ? rgba(RED, 0.55) : "rgba(90,70,50,0.45)";
        ctx.lineWidth = 1;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      } else {
        ctx.strokeStyle = "rgba(90,70,50,0.25)";
        ctx.lineWidth = 1;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      }
      seal(ctx, "闻", r.x + 4, r.y + 3, 14, has ? RED : "rgba(120,100,80,0.4)");
      txt(ctx, has ? nt.n : "未 得", r.x + 23, r.y + 4, has ? (foc ? INK : INK2) : INK3);
    }
    ctx.fillStyle = "rgba(42,36,48,0.14)";
    ctx.fillRect(128, 23, 1, 130);

    const X = 134, MW = 174;
    const id = NOTE_ORDER[this.nFocus], nt = NOTES[id];
    if (G.notes.has(id)) {
      txt(ctx, nt.n, X, 23, RED);
      const sy = para(ctx, "来源 · " + nt.by, X, 36, MW, INK3, 11);
      // 正文窗（可滚动）
      const lines = [];
      for (const p of nt.d.split("\n")) {
        if (!p) { lines.push({ t: "", c: INK }); continue; }
        for (const l of wrap(ctx, p, MW)) lines.push({ t: l, c: INK });
      }
      if (nt.use) {
        lines.push({ t: "", c: INK });
        lines.push({ t: "用处", c: RED });
        for (const l of wrap(ctx, nt.use, MW)) lines.push({ t: l, c: INK2 });
      }
      const TOP = Math.max(56, sy + 2), LH = 12, VIS = Math.max(1, Math.floor((152 - TOP) / LH));
      this.nMax = Math.max(0, lines.length - VIS);
      const sc = Math.max(0, Math.min(this.nScroll, this.nMax));
      this.nScroll = sc;
      for (let k = 0; k < VIS && sc + k < lines.length; k++) {
        const ln = lines[sc + k];
        if (ln.t) txt(ctx, ln.t, X, TOP + k * LH, ln.c);
      }
      if (this.nMax > 0) {
        // 滚动条
        ctx.fillStyle = "rgba(42,36,48,0.14)";
        ctx.fillRect(312, TOP, 2, VIS * LH - 2);
        const hh = Math.max(8, (VIS * LH - 2) * VIS / lines.length);
        const ty = TOP + ((VIS * LH - 2 - hh) * sc) / this.nMax;
        ctx.fillStyle = rgba(RED, 0.55);
        ctx.fillRect(312, ty, 2, hh);
      }
    } else {
      txt(ctx, "—— 未曾见闻 ——", X, 24, INK3);
      txt(ctx, "这条见闻还没入册。", X, 40, INK2);
      para(ctx, "去处 · " + nt.where, X, 58, MW, INK, 12);
      para(ctx, "街上的人和物随更次会变：在灯下歇一会儿，就能等到下一更。", X, 96, MW, INK3, 12);
    }

    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 156, 300, 1);
    txt(ctx, "见闻 " + got + "/" + NOTE_ORDER.length, 12, 159, got === NOTE_ORDER.length ? RED : INK2);
    txt(ctx, "↑↓ 选条", 76, 159, INK3);
    if (this.nMax > 0) txt(ctx, "←→ 滚动", 140, 159, INK3);
    txt(ctx, "N 残片 · Q 分册", 312, 159, INK3, "right");
  },

  // ---------------------------------------------------------- 白话综述
  drawRecapTab(ctx) {
    const segs = RECAP.map((s, i) => ({ s, i, open: recapMet(s.req) }));
    const openN = segs.filter((x) => x.open).length;
    const locked = segs.filter((x) => !x.open);
    const lines = [];
    for (const x of segs) {
      if (!x.open) continue;
      const dc = derivedColor(x.s.id);
      const ls = wrap(ctx, x.s.text, 276);
      for (let k = 0; k < ls.length; k++) lines.push({ t: ls[k], c: dc || INK, mark: k === 0 ? (dc || "rgba(165,55,44,0.6)") : null });
      lines.push({ t: "", c: INK, mark: null });
    }
    if (locked.length) {
      const first = locked[0];
      lines.push({ t: "", c: INK, mark: null });
      lines.push({ t: "…… 还有 " + locked.length + " 段，尚未看清。", c: INK3, mark: null, head: true });
      if (first.s.hint) {
        for (const l of wrap(ctx, "下一段：" + first.s.hint, 270)) lines.push({ t: l, c: INK2, mark: null });
      }
    }
    const TOP = 24, BOT = 153, LH = 13, VIEW = BOT - TOP;
    const total = lines.length * LH;
    this.rMax = Math.max(0, total - VIEW);
    this.rScroll = Math.max(0, Math.min(this.rScroll, this.rMax));
    const sc = this.rScroll;

    ctx.save();
    ctx.beginPath(); ctx.rect(6, TOP - 1, 300, VIEW + 2); ctx.clip();
    for (let i = 0; i < lines.length; i++) {
      const y = TOP + i * LH - sc;
      if (y < TOP - LH || y > BOT) continue;
      const ln = lines[i];
      if (ln.mark) {
        ctx.fillStyle = ln.mark;
        ctx.fillRect(12, y + 2, 2, 9);
      }
      if (ln.t) txt(ctx, ln.t, 18, y, ln.c);
    }
    ctx.restore();

    // 滚动条
    if (this.rMax > 0) {
      ctx.fillStyle = "rgba(42,36,48,0.14)";
      ctx.fillRect(311, TOP, 2, VIEW);
      const hh = Math.max(14, VIEW * VIEW / total);
      const ty = TOP + (VIEW - hh) * (sc / this.rMax);
      ctx.fillStyle = rgba(RED, 0.55);
      ctx.fillRect(311, ty, 2, hh);
    }

    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 156, 300, 1);
    txt(ctx, "综述 " + openN + "/" + RECAP.length, 12, 159, openN === RECAP.length ? RED : INK2);
    txt(ctx, "↑↓ 滚动", 92, 159, INK3);
    txt(ctx, "←→ 首尾", 160, 159, INK3);
    txt(ctx, "Q 分册", 312, 159, INK3, "right");
  },

  // ---------------------------------------------------------- 成长
  drawGrowthTab(ctx) {
    const p = G.progress();
    // 顶两行：等级 + 阅历进度 / 当前与下一级加成
    txt(ctx, "Lv " + p.lv + " · " + p.cur.name, 10, 24, RED);
    const xpTxt = p.next ? "阅历 " + p.xp + " / " + p.next.xp + " → " + p.next.name : "阅历 " + p.xp + " · 已到顶";
    txt(ctx, xpTxt, 310, 24, INK2, "right");
    txt(ctx, "当前 " + p.cur.perk, 10, 39, INK2);
    if (p.next) txt(ctx, "下级 " + p.next.perk, 310, 39, INK3, "right");

    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 53, 300, 1);

    // 五级阶梯（节点 + 阶名）
    const CX = [34, 97, 160, 223, 286], NY = 61;
    ctx.fillStyle = "rgba(42,36,48,0.22)";
    ctx.fillRect(CX[0], NY - 1, CX[4] - CX[0], 1);
    if (p.lv > 0) { ctx.fillStyle = RED; ctx.fillRect(CX[0], NY - 1, CX[p.lv] - CX[0], 1); }
    const NAMES = ["外乡人", "街坊", "熟客", "半个本地人", "青石街的人"];
    for (let i = 0; i < 5; i++) {
      const cx = CX[i], reached = i <= p.lv, cur = i === p.lv;
      if (cur) {
        ctx.strokeStyle = RED; ctx.lineWidth = 1;
        ctx.strokeRect(cx - 5.5, NY - 5.5, 11, 11);
        ctx.fillStyle = RED; ctx.fillRect(cx - 3, NY - 3, 6, 6);
      } else if (reached) {
        ctx.fillStyle = RED; ctx.fillRect(cx - 3, NY - 3, 6, 6);
      } else {
        ctx.fillStyle = "#f5ecd6"; ctx.fillRect(cx - 3, NY - 3, 6, 6);
        ctx.strokeStyle = "rgba(42,36,48,0.45)"; ctx.lineWidth = 1;
        ctx.strokeRect(cx - 3.5, NY - 3.5, 7, 7);
      }
      txt(ctx, NAMES[i], cx, 72, cur ? RED : reached ? INK2 : INK3, "center");
    }

    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 87, 300, 1);

    // 计数行：见闻 / 推证 / 塔内·钟下室推证点
    const nN = G.notes.size, dN = G.derived.size;
    const purple = TIERS["铁"].pline;
    txt(ctx, "见闻", 10, 90, INK3);
    txt(ctx, nN + "/" + NOTE_ORDER.length, 34, 90, nN === NOTE_ORDER.length ? RED : INK);
    txt(ctx, "推证", 76, 90, INK3);
    txt(ctx, dN + "/6", 100, 90, dN === 6 ? purple : INK);
    txt(ctx, "塔内", 138, 90, INK3);
    for (let i = 0; i < 3; i++) {
      const on = G.derived.has("t" + (i + 1)), bx = 166 + i * 9, by = 94;
      if (on) { ctx.fillStyle = purple; ctx.fillRect(bx, by, 6, 6); }
      else { ctx.strokeStyle = "rgba(122,82,192,0.6)"; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, 5, 5); }
    }
    txt(ctx, "钟下室", 204, 90, INK3);
    for (let i = 0; i < 3; i++) {
      const on = G.derived.has("v" + (i + 1)), bx = 244 + i * 9, by = 94;
      if (on) { ctx.fillStyle = purple; ctx.fillRect(bx, by, 6, 6); }
      else { ctx.strokeStyle = "rgba(122,82,192,0.6)"; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, 5, 5); }
    }

    // 支线 / 彩蛋：每块两行，勾是一条，没勾是灰字
    const item = (x, y, label, on) => {
      if (on) { txt(ctx, "✓", x, y, RED); txt(ctx, label, x + 13, y, INK); }
      else txt(ctx, "· " + label, x, y, INK3);
    };
    txt(ctx, "支线", 10, 106, INK3);
    txt(ctx, p.sides + "/4", 34, 106, p.sides === 4 ? RED : INK);
    item(64, 106, SIDE_ITEMS[0][0], !!G.side[SIDE_ITEMS[0][1]]);
    item(136, 106, SIDE_ITEMS[1][0], !!G.side[SIDE_ITEMS[1][1]]);
    item(64, 120, SIDE_ITEMS[2][0], !!G.side[SIDE_ITEMS[2][1]]);
    item(148, 120, SIDE_ITEMS[3][0], !!G.side[SIDE_ITEMS[3][1]]);

    txt(ctx, "彩蛋", 10, 134, INK3);
    txt(ctx, p.eggs + "/4", 34, 134, p.eggs === 4 ? RED : INK);
    item(64, 134, EGG_ITEMS[0][0], G.eggs.has(EGG_ITEMS[0][1]));
    item(136, 134, EGG_ITEMS[1][0], G.eggs.has(EGG_ITEMS[1][1]));
    item(64, 148, EGG_ITEMS[2][0], G.eggs.has(EGG_ITEMS[2][1]));
    item(148, 148, EGG_ITEMS[3][0], G.eggs.has(EGG_ITEMS[3][1]));

    ctx.fillStyle = "rgba(42,36,48,0.3)";
    ctx.fillRect(10, 163, 300, 1);
    txt(ctx, "见闻+1 · 支线+2 · 彩蛋+1 · 推证+1", 12, 166, INK3);
    txt(ctx, "Q 分册", 312, 166, INK3, "right");
  },

  // ---------------------------------------------------------- 结论页
  drawResult(ctx) {
    txt(ctx, "结论 · 甲档（乌然 记）", 16, 24, RED);
    ctx.fillStyle = "rgba(165,55,44,0.35)";
    ctx.fillRect(10, 40, 300, 1);
    let y = 46;
    for (const p of CONCLUSION_TEXT.split("\n")) {
      if (!p) { y += 5; continue; }
      y = para(ctx, p, 16, y, 288, INK, 15) + 2;
    }
    const st = Math.min(1, this.solvedT / 0.3);
    if (st > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, st * 1.3);
      const sc = 1.7 - 0.7 * st;
      ctx.translate(283, 141);
      ctx.rotate(-0.14);
      ctx.scale(sc, sc);
      seal(ctx, "考", -12, -12, 24, RED);
      ctx.restore();
    }
    if (this.solvedT > 0.5) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this.t * 5);
      txt(ctx, "按任意键 —— 封存此页", 16, 160, RED);
      ctx.globalAlpha = 1;
    }
  },
};
