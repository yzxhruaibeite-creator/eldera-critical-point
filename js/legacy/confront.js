// 对质（v0.5）：对方咬定一句证词 → 先「问一句」（问中破绽＝完美对质）→ 再出示能戳穿它的证据
// 证据按强弱分四等（铁·推证 / 实·实证 / 旁·旁证 / 口·口述），底色、边框、印章同色区分。
import { CONFRONT, VAULT_POINTS, TIERS, findDerive } from "./story.js";
import { G } from "./state.js";
import { TOWER_POINTS } from "./data.js";
import { W, H, txt, wrap, box, glow, Dialog, bigTxt, rect, seal } from "./ui.js";
import { Snd } from "./audio.js";
import { IMG, drawNpc } from "./assets.js";

const COLS = 3;
const ITEM_W = 100, ITEM_H = 14, ITEM_GAP = 2, ROW_H = 15, ITEM_Y0 = 100;
const itemRect = (i) => ({ x: 8 + (i % COLS) * (ITEM_W + ITEM_GAP), y: ITEM_Y0 + Math.floor(i / COLS) * ROW_H, w: ITEM_W, h: ITEM_H });
// 质询选项（只问一句）
const ASK_X = 8, ASK_W = 286, ASK_H = 20, ASK_Y0 = 98, ASK_GAP = 3;
const askRect = (i) => ({ x: ASK_X, y: ASK_Y0 + i * (ASK_H + ASK_GAP), w: ASK_W, h: ASK_H });

function clipName(s) {
  const a = [...s];
  return a.length > 6 ? a.slice(0, 5).join("") + "…" : s;
}
const hitR = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const SEAL_CH = { "铁": "铁", "实": "实", "旁": "旁", "口": "述" };

export const Confront = {
  enter(p = {}) {
    this.id = p.id;
    this.def = CONFRONT[this.id];
    this.t = 0; this.shake = 0;
    this.holed = false;             // 是否问出了破绽
    this.askList = this.buildAsks();
    this.askFocus = 0;
    this.phase = this.askList.length ? "ask" : "pick";   // ask →（askReply）→ pick → hit（矛盾！）→ rebut（对话）
    this.focus = 0;
    this.excluded = new Set();
    this.fb = null;
    this.hitT = 0;
    this.hitEv = null;
    this.dlg = null;
    this.evi = this.buildEvidence();
    this.focus = Math.max(0, this.evi.findIndex((e) => !this.excluded.has(e.id)));
    G.toast = null;
    Snd.open();
    if (this.def.bg === "vault") Snd.vault(true); else Snd.tower(true);
  },

  buildEvidence() {
    const out = [];
    // 推证（铁）：二合一推出的新证，排在最前
    for (const k of [...G.derived].sort()) {
      const d = findDerive(k[0] === "t" ? "tower" : "vault", k);
      if (d) out.push({ id: k, name: d.name, grade: "铁", derived: true });
    }
    for (const pt of TOWER_POINTS) {
      const c = G.clues.get(pt.id);
      if (c) out.push({ id: pt.id, name: c.name, grade: c.grade });
    }
    for (const pt of VAULT_POINTS) {
      const c = G.deep.get(pt.id);
      if (c) out.push({ id: pt.id, name: c.name, grade: c.grade });
    }
    return out;
  },

  // 按见闻 / 证据解锁的追问
  buildAsks() {
    const out = [];
    for (const a of (this.def.asks || [])) {
      if (a.needNote && !G.notes.has(a.needNote)) continue;
      if (a.needClue && !G.clues.has(a.needClue) && !G.deep.has(a.needClue)) continue;
      out.push(a);
    }
    return out;
  },

  doAsk(i) {
    if (this.phase !== "ask" || (this.dlg && this.dlg.open)) return;
    const a = this.askList[i];
    if (!a) return;
    this.askFocus = i;
    this.holed = !!a.key;
    this.asked = a;
    Snd.prove();
    this.phase = "askReply";
    this.dlg = new Dialog(a.reply, {
      onDone: () => {
        this.dlg = null;
        this.phase = "pick";
        this.focus = Math.max(0, this.evi.findIndex((e) => !this.excluded.has(e.id)));
        if (this.holed) Snd.stamp();
      },
    });
  },

  moveAsk(d) {
    const n = this.askList.length;
    if (!n) return;
    this.askFocus = (this.askFocus + d + n) % n;
    Snd.move();
  },

  moveFocus(d) {
    const n = this.evi.length;
    if (!n) return;
    let i = this.focus;
    for (let k = 0; k < n; k++) {
      i = (i + d + n * 4) % n;
      if (!this.excluded.has(this.evi[i].id)) { this.focus = i; Snd.move(); return; }
    }
  },

  wrongText(ev) {
    const t = this.def.wrong && this.def.wrong[ev.id];
    if (t) return t;
    if (ev.derived) return "推证虽硬，推的不是他这句话。换一条能直接戳在他说辞上的。";
    if (ev.grade === "口") return "一句口述，他一句“记错了”就挡了回来。换一条更硬的。";
    return "这条证据跟这句话对不上。再找找。";
  },

  present(i) {
    if (this.phase !== "pick" || this.fb) return;
    const ev = this.evi[i];
    if (!ev || this.excluded.has(ev.id)) { Snd.fail(); return; }
    const rights = Array.isArray(this.def.right) ? this.def.right : [this.def.right];
    if (rights.includes(ev.id)) {
      this.phase = "hit";
      this.hitT = 0;
      this.hitEv = ev;
      G.ch1.confronts = (G.ch1.confronts || 0) + 1;
      // 完美对质：问出了破绽 → 记次数，下一场战斗敌人开场带「破绽」
      // 推证是二合一推出的最硬一档：推证戳中，同样记作完美对质
      if (this.holed || ev.derived) {
        G.ch1.perfect = (G.ch1.perfect || 0) + 1;
        G.flags.perfectNext = true;
      }
      Snd.hit(true);
      Snd.star();
      Snd.stamp();
      return;
    }
    this.fb = { text: this.wrongText(ev), t: 0, id: ev.id };
    this.shake = 0.3;
    Snd.fail();
  },

  closeFb() {
    if (!this.fb) return;
    this.excluded.add(this.fb.id);
    this.fb = null;
    Snd.close();
    const next = this.evi.findIndex((e) => !this.excluded.has(e.id));
    if (next >= 0) this.focus = next;
  },

  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    if (this.phase === "hit") {
      this.hitT += dt;
      if (this.hitT > 0.85) {
        this.phase = "rebut";
        Snd.close();
        const pages = this.def.rebut.slice();
        if (this.holed && this.def.perfect) pages.splice(1, 0, ...this.def.perfect);
        this.dlg = new Dialog(pages, {
          onDone: () => {
            this.dlg = null;
            const nx = this.def.next || { scene: "tower", params: {} };
            G.goto(nx.scene, nx.params || {});
          },
        });
      }
      return;
    }
    if (this.dlg && this.dlg.open) this.dlg.update(dt);
  },

  key(k) {
    if (this.phase === "hit") return;
    if (this.dlg && this.dlg.open) {
      if (k === "enter" || k === "e") this.dlg.advance();
      return;
    }
    if (this.phase === "ask") {
      if (k === "up") this.moveAsk(-1);
      else if (k === "down") this.moveAsk(1);
      else if (k === "enter" || k === "e") this.doAsk(this.askFocus);
      return;
    }
    if (this.phase === "rebut") return;
    if (this.fb) {
      if (k === "enter" || k === "e" || k === "esc") this.closeFb();
      return;
    }
    if (this.phase !== "pick") return;
    if (k === "left") this.moveFocus(-1);
    else if (k === "right") this.moveFocus(1);
    else if (k === "up") this.moveFocus(-COLS);
    else if (k === "down") this.moveFocus(COLS);
    else if (k === "enter" || k === "e") this.present(this.focus);
  },

  pointer(type, x, y) {
    if (this.phase === "hit") return;
    if (this.dlg && this.dlg.open) {
      if (type === "down") this.dlg.advance();
      return;
    }
    if (this.phase === "ask") {
      for (let i = 0; i < this.askList.length; i++) {
        if (hitR(askRect(i), x, y)) {
          if (type === "move") { if (this.askFocus !== i) { this.askFocus = i; Snd.move(); } }
          else this.doAsk(i);
          return;
        }
      }
      return;
    }
    if (this.fb) {
      if (type === "down") this.closeFb();
      return;
    }
    if (this.phase !== "pick") return;
    for (let i = 0; i < this.evi.length; i++) {
      const r = itemRect(i);
      if (hitR(r, x, y)) {
        if (type === "move") { if (this.focus !== i && !this.excluded.has(this.evi[i].id)) { this.focus = i; Snd.move(); } }
        else this.present(i);
        return;
      }
    }
  },

  drawClaim(ctx) {
    box(ctx, 8, 20, 286, 66, "rgba(16,12,28,0.9)", "rgba(255,217,138,0.55)");
    txt(ctx, "◆ " + this.def.speaker, 15, 23, "#ff9a8a");
    const lines = wrap(ctx, this.def.claim, 270);
    for (let i = 0; i < lines.length && i < 4; i++) txt(ctx, lines[i], 15, 36 + i * 12, "#f3ead4");
  },

  drawItem(ctx, i) {
    const e = this.evi[i], r = itemRect(i);
    const t = TIERS[e.grade] || TIERS["口"];
    const off = this.excluded.has(e.id);
    const foc = this.focus === i && !off;
    // 底色：同档同色（三六九等一眼可辨）
    rect(ctx, r.x, r.y, r.w, r.h, "rgba(16,13,30,0.92)", null);
    ctx.fillStyle = off ? "rgba(34,30,46,0.75)" : t.fill;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (foc) {
      ctx.fillStyle = "rgba(255,217,138,0.10)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    // 左缘色条
    ctx.fillStyle = off ? "rgba(90,84,110,0.7)" : t.seal;
    ctx.fillRect(r.x, r.y, 2, r.h);
    // 边框
    ctx.strokeStyle = off ? "rgba(70,62,88,0.55)" : foc ? "#ffd98a" : t.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    seal(ctx, SEAL_CH[e.grade] || e.grade, r.x + 3, r.y + 1, 12, off ? "rgba(110,100,124,0.75)" : t.seal);
    txt(ctx, off ? "× " + clipName(e.name) : clipName(e.name), r.x + 19, r.y + 1, off ? "#5c546e" : foc ? "#fff2cc" : t.ink);
  },

  drawLegend(ctx) {
    const rows = Math.ceil(this.evi.length / COLS);
    const y = ITEM_Y0 + rows * ROW_H + 2;
    if (y > 168) return;
    const items = [["铁", "推证"], ["实", "实证"], ["旁", "旁证"], ["口", "口述"]];
    let x = 8;
    for (const [g, name] of items) {
      const t = TIERS[g];
      ctx.fillStyle = t.fill; ctx.fillRect(x, y + 3, 8, 7);
      ctx.fillStyle = t.seal; ctx.fillRect(x, y + 3, 2, 7);
      txt(ctx, name, x + 11, y + 1, t.sub);
      x += 58;
    }
    txt(ctx, "越硬越靠前", 312, y + 1, "#7f7396", "right");
  },

  draw(ctx) {
    const bg = IMG[this.def.bg] || IMG.tower;
    ctx.save();
    const shx = this.shake > 0 ? Math.round(Math.sin(this.t * 78) * 2.2 * (this.shake / 0.3)) : 0;
    if (shx) ctx.translate(shx, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.fillStyle = "rgba(7,6,16,0.76)";
    ctx.fillRect(0, 0, W, H);

    // 标题条
    txt(ctx, this.def.title, 8, 5, "#ffe2a6");
    txt(ctx,
      this.phase === "ask" ? "↑↓ 选择 · Enter 问这一句" : this.phase === "pick" ? "↑↓←→ 选择 · Enter 出示" : "",
      312, 5, "#9c8dbb", "right");

    // 说话的人
    glow(ctx, 303, 118, 18, "#ffd98a", 0.16 + 0.06 * Math.sin(this.t * 3));
    drawNpc(ctx, this.def.npc, 303, 134);

    if (this.phase === "hit") {
      // 「矛盾！」盖印
      const k = Math.min(1, this.hitT / 0.16);
      const sc = 3.2 - 1.1 * k; // 由大砸小
      ctx.fillStyle = `rgba(255,230,170,${0.5 * (1 - k)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(160, 76);
      ctx.rotate(-0.08);
      ctx.scale(sc / 2, sc / 2);
      bigTxt(ctx, "矛 盾", 0, -13, "#a5372c", 2, "center");
      ctx.restore();
      if (this.hitT > 0.18 && this.hitEv) {
        const t = TIERS[this.hitEv.grade] || TIERS["口"];
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(this.t * 14);
        txt(ctx, "—— " + this.hitEv.name + " ——", 160, 102, t.seal, "center");
        ctx.globalAlpha = 1;
        txt(ctx, t.name + " · " + t.tag, 160, 116, t.ink, "center");
      }
      if (this.holed && this.hitT > 0.34) {
        txt(ctx, "完美对质 ｜ 他没能接上那一问", 160, 134, "#ffd98a", "center");
      } else if (this.hitEv && this.hitEv.derived && this.hitT > 0.34) {
        txt(ctx, "推证戳中 ｜ 他没能接上这条推证", 160, 134, TIERS["铁"].seal, "center");
      }
      ctx.restore();
      return;
    }

    // 证词（至多四行）
    this.drawClaim(ctx);

    if (this.phase === "rebut" || this.phase === "askReply") {
      ctx.restore();
      if (this.dlg && this.dlg.open) this.dlg.draw(ctx);
      return;
    }

    if (this.phase === "ask") {
      // 质询：先问一句
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.t * 4);
      txt(ctx, this.def.askPrompt || "先问一句——挑一句最扎心的。", 10, 88, "#ffe2a6");
      ctx.globalAlpha = 1;
      for (let i = 0; i < this.askList.length; i++) {
        const r = askRect(i), foc = this.askFocus === i;
        rect(ctx, r.x, r.y, r.w, r.h, foc ? "rgba(255,217,138,0.13)" : "rgba(18,14,32,0.86)", foc ? "#ffd98a" : "rgba(96,82,132,0.6)");
        seal(ctx, "问", r.x + 3, r.y + 3, 14, foc ? "#ffd98a" : "#8a7ab0");
        txt(ctx, this.askList[i].t, r.x + 22, r.y + 4, foc ? "#fff2cc" : "#cfc3e2");
      }
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(this.t * 5);
      txt(ctx, "只问一句 · 问对了，后面的对证会顺手得多", 160, 166, "#9c8dbb", "center");
      ctx.globalAlpha = 1;
      ctx.restore();
      return;
    }

    if (this.phase === "pick") {
      // pick：出示证据
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.t * 4);
      txt(ctx, this.def.ask, 8, 88, "#ffe2a6");
      ctx.globalAlpha = 1;
      const exN = this.excluded.size;
      const rt = (this.holed ? "破绽 ✓" : "") + (this.holed && exN ? " · " : "") + (exN ? "排除 " + exN : "");
      if (rt) txt(ctx, rt, 312, 88, this.holed ? "#ffd98a" : "#9c8dbb", "right");

      for (let i = 0; i < this.evi.length; i++) this.drawItem(ctx, i);
      this.drawLegend(ctx);
    }

    // 驳回反馈
    if (this.fb) {
      ctx.fillStyle = "rgba(6,5,14,0.55)";
      ctx.fillRect(0, 0, W, H);
      box(ctx, 26, 50, 268, 76, "rgba(18,13,30,0.97)", "#c9a45a");
      txt(ctx, "—— 被挡了回来 ——", 160, 55, "#ff9a8a", "center");
      const fl = wrap(ctx, this.fb.text, 242);
      for (let i = 0; i < fl.length && i < 3; i++) txt(ctx, fl[i], 39, 72 + i * 13, "#f3ead4");
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.t * 6);
      txt(ctx, "点击 / Enter 继续", 282, 109, "#9c8dbb", "right");
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  },
};
