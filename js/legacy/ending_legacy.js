// 结局卡：第一章「半声钟」与第二章「雾中四客 · 序」各有一张存档页
// 第一章：Enter / 点击 → 续读第二章（雾中四客）；R → 重选亲和再走一次
// 第二章：Enter / 点击 → 回到落点；R → 重选亲和再走一次
import { AFF } from "./data.js";
import { ENDING, NOTES, NOTE_ORDER, RECAP } from "./story.js";
import { CH2, ENDING2 } from "./story2.js";
import { W, H, INK, INK2, INK3, RED, txt, wrap, bigTxt, glow } from "./ui.js";
import { Snd } from "./audio.js";
import { G } from "./state.js";
import { IMG } from "./assets.js";

const CH2_BATTLE_IDS = ["nether", "rift", "walker", "tendril", "sentinel", "labyrinth"];

function rule(ctx, y) {
  ctx.fillStyle = "rgba(42,36,48,0.42)"; ctx.fillRect(36, y, 248, 1);
  ctx.fillStyle = "rgba(42,36,48,0.15)"; ctx.fillRect(36, y + 2, 248, 1);
}

function drawAff(ctx, a, y) {
  const LX = 14, VX = 84;
  txt(ctx, "法则亲和", LX, y, INK3);
  glow(ctx, 68, y + 6, 10, a.c, 0.95);
  ctx.fillStyle = a.c; ctx.beginPath(); ctx.arc(68, y + 6, 2.8, 0, Math.PI * 2); ctx.fill();
  txt(ctx, a.n, VX, y, INK);
}

export const Ending = {
  enter(p = {}) {
    this.t = 0;
    this.ch2 = !!p.ch2;
    this.i = p.aff ?? G.chosen ?? 0;
    if (!this.ch2) G.reachHour(5);   // 合上手记时，天已五更
    Snd.stopBgm();
    Snd.ambient(false);
    Snd.star();
  },
  update(dt) { this.t += dt; },
  key(k) {
    if (k === "r") {
      G.reset();
      Snd.ambient(true);
      G.goto("prologue", {});
    } else if (k === "enter" || k === "e") {
      Snd.ok();
      if (this.ch2) G.goto("landing", { aff: this.i });
      else { Snd.ambient(true); G.goto("ch2", { place: "archive" }); }
    }
  },
  pointer(type) {
    if (type !== "down") return;
    Snd.ok();
    if (this.ch2) G.goto("landing", { aff: this.i });
    else { Snd.ambient(true); G.goto("ch2", { place: "archive" }); }
  },
  draw(ctx) {
    if (this.ch2) return this.drawCh2(ctx);
    ctx.drawImage(IMG.paper, 0, 0);
    const a = AFF[this.i];

    bigTxt(ctx, ENDING.title || "第一章 · 半声钟 · 完", 160, 3, INK, 2);
    rule(ctx, 31);

    // 版面（v0.5 重排）：标题 → 七行档案 → 被谁记住（两行）→ 按语（一行）→ 提示
    const LX = 14, VX = 84, RX = 314;
    const RY = [32, 44, 56, 68, 80, 92, 104];
    drawAff(ctx, a, RY[0]);

    txt(ctx, "考据结论", LX, RY[1], INK3);
    txt(ctx, ENDING.conclusion || "下面有东西在敲门。", VX, RY[1], RED);
    // 客星：并到结论行右侧，作为一条小注
    txt(ctx, G.flags.star ? "客星 · 看过" : "客星 · 未看", RX, RY[1], G.flags.star ? INK2 : INK3, "right");

    // 现场取证：塔内 4 + 钟下 4 + 推证 6（强弱：实/旁/述）
    const cnt = { "实": 0, "旁": 0, "口": 0 };
    for (const c of G.clues.values()) cnt[c.grade] = (cnt[c.grade] || 0) + 1;
    for (const c of G.deep.values()) cnt[c.grade] = (cnt[c.grade] || 0) + 1;
    const tc = G.clues.size, dc = G.deep.size, dv = G.derived.size;
    const p = G.progress();
    txt(ctx, "现场取证", LX, RY[2], INK3);
    const summ = "塔" + tc + "/4 深" + dc + "/4 · 实" + cnt["实"] + " 旁" + cnt["旁"] + " 述" + cnt["口"] + " · 推" + dv + "/6";
    txt(ctx, summ, VX, RY[2], tc >= 4 && dc >= 4 ? INK : INK2);

    // 对证与战斗
    txt(ctx, "对证·战斗", LX, RY[3], INK3);
    const dz = G.ch1.duizheng || 0, nb = G.ch1.battles.length, dn = G.ch1.downs || 0;
    const battleTxt = nb === 0 && dz === 0 && dn === 0
      ? "——（这一夜，你没有动手）"
      : "对证 " + dz + " 次 · 战斗 " + nb + " 场 · 倒下 " + dn + " 次";
    txt(ctx, battleTxt, VX, RY[3], nb || dz ? INK : INK3);

    // 完美对质：问中破绽的那几句（分母只算对质次数，不算战斗里用证据打断）
    txt(ctx, "完美对质", LX, RY[4], INK3);
    const pf = G.ch1.perfect || 0, cf = G.ch1.confronts || 0;
    let pfTxt, pfC = INK2;
    if (!cf) { pfTxt = "——（没有对过证）"; pfC = INK3; }
    else if (pf >= cf) { pfTxt = pf + "/" + cf + " 次 · 每一问都戳在痛处"; pfC = INK; }
    else if (pf > 0) { pfTxt = pf + "/" + cf + " 次 · 有一问落了空"; }
    else { pfTxt = "0/" + cf + " 次 · 只是把证据摆了出来"; }
    txt(ctx, pfTxt, VX, RY[4], pfC);

    // 夜城一夜：见闻 / 支线 / 彩蛋 / 阅历等级
    txt(ctx, "夜城一夜", LX, RY[5], INK3);
    const nn = G.notes.size, nt = NOTE_ORDER.length;
    const nightTxt = "见闻" + nn + "/" + nt + " · 支线" + p.sides + "/4 · 彩蛋" + p.eggs + "/4 · Lv" + p.lv;
    txt(ctx, nightTxt, VX, RY[5], nn >= nt ? INK : nn > 0 || p.sides > 0 ? INK2 : INK3);

    // 阅历成长：青石街的街坊规（见闻/支线/彩蛋/推证换来的等级）
    txt(ctx, "阅历成长", LX, RY[6], INK3);
    const lvTxt = "Lv" + p.lv + " " + p.cur.name + " · 阅历" + p.xp + " · 走到" + G.hourName();
    txt(ctx, lvTxt, VX, RY[6], p.lv >= 1 ? INK : INK2);

    // 被谁记住：值夜房那一处，执事在登记册上怎么写你（最多两行，右栏宽 238）
    const REC_Y = 119, REC_W = RX - VX - 2;
    txt(ctx, "被谁记住", LX, REC_Y, INK3);
    const rec = (G.clues.get("room") || {}).rec || "——";
    const all = wrap(ctx, rec, REC_W);
    const lines = all.slice(0, 2);
    if (all.length > 2) lines[1] = [...lines[1]].slice(0, -1).join("") + "…";
    for (let i = 0; i < lines.length; i++) txt(ctx, lines[i], VX, REC_Y + i * 12, INK2);
    const dy = REC_Y + Math.max(1, lines.length) * 12 + 3;

    ctx.fillStyle = "rgba(42,36,48,0.25)"; ctx.fillRect(18, dy, 284, 1);

    // 按语（一行，放不下时截断）
    const cl = wrap(ctx, ENDING.closing || a.end, 284);
    let cl1 = cl[0] || "";
    if (cl.length > 1) cl1 = [...cl1].slice(0, -1).join("") + "…";
    txt(ctx, cl1, 18, dy + 3, INK);

    ctx.globalAlpha = 0.76 + 0.24 * Math.sin(this.t * 4);
    txt(ctx, "R 重选亲和再走一次 ｜ Enter 续读第二章 · 雾中四客", 160, 168, RED, "center");
    ctx.globalAlpha = 1;
  },

  // 第二章结局卡：雾中四客 · 序 的存档页
  drawCh2(ctx) {
    ctx.drawImage(IMG.paper, 0, 0);
    const a = AFF[this.i];
    const LX = 14, VX = 84, RX = 314;

    bigTxt(ctx, ENDING2.big, 160, 3, INK, 2);
    rule(ctx, 31);
    const RY = [32, 44, 56, 68, 80, 92, 104];

    drawAff(ctx, a, RY[0]);

    // 考据结论（右侧小注：序完）
    txt(ctx, "考据结论", LX, RY[1], INK3);
    txt(ctx, ENDING2.conclusion, VX, RY[1], RED);
    txt(ctx, ENDING2.sub, RX, RY[1], INK2, "right");

    // 门后之路
    txt(ctx, "门后之路", LX, RY[2], INK3);
    txt(ctx, "雾 → 菌 → 石 → 门 · 六处走尽", VX, RY[2], INK);

    // 四客来意
    txt(ctx, "四客来意", LX, RY[3], INK3);
    txt(ctx, "换回门里的第五人 · 只认账上有的名字", VX, RY[3], INK2);

    // 门后战斗（只数第二章的六场）
    txt(ctx, "门后战斗", LX, RY[4], INK3);
    const cb = CH2_BATTLE_IDS.filter((id) => G.ch2.cleared.has(id)).length;
    const dn = G.ch1.downs || 0;
    txt(ctx, "战斗 " + cb + "/" + CH2_BATTLE_IDS.length + " 场" + (dn ? " · 倒下 " + dn + " 次" : " · 一次没倒"), VX, RY[4], cb >= CH2_BATTLE_IDS.length ? INK : INK2);

    // 同行与旧物
    const relic = G.ch2.cleared.has("tendril") ? "艾拉同行 · 守夜人的「全鸣」旧铜钱" : (G.ch2.talked.has("shroom:aila") ? "艾拉同行" : "——");
    txt(ctx, "同行·旧物", LX, RY[5], INK3);
    txt(ctx, relic, VX, RY[5], relic === "——" ? INK3 : INK);

    // 手记：这一趟记下的
    txt(ctx, "手记", LX, RY[6], INK3);
    const noteTxt = "观察" + G.ch2.seen.size + "/" + Object.keys(CH2.look).length + " · 对白" + G.ch2.talked.size + "/" + Object.keys(CH2.talk).length
      + " · 夜城见闻" + G.notes.size + "/" + NOTE_ORDER.length;
    txt(ctx, noteTxt, VX, RY[6], INK2);

    // 守夜人的话（最多两行，右栏宽 230）
    const REC_Y = 119, REC_W = RX - VX - 2;
    txt(ctx, "守夜人说", LX, REC_Y, INK3);
    const rec = "“明天，会有人来敲这扇门。到时候，它只认名字。”";
    const all = wrap(ctx, rec, REC_W);
    const lines = all.slice(0, 2);
    if (all.length > 2) lines[1] = [...lines[1]].slice(0, -1).join("") + "…";
    for (let i = 0; i < lines.length; i++) txt(ctx, lines[i], VX, REC_Y + i * 12, INK2);
    const dy = REC_Y + Math.max(1, lines.length) * 12 + 3;

    ctx.fillStyle = "rgba(42,36,48,0.25)"; ctx.fillRect(18, dy, 284, 1);

    const cl = wrap(ctx, ENDING2.closing, 284);
    let cl1 = cl[0] || "";
    if (cl.length > 1) cl1 = [...cl1].slice(0, -1).join("") + "…";
    txt(ctx, cl1, 18, dy + 3, INK);

    ctx.globalAlpha = 0.76 + 0.24 * Math.sin(this.t * 4);
    txt(ctx, ENDING2.hint, 160, 168, RED, "center");
    ctx.globalAlpha = 1;
  },
};
