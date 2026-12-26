// 序章结局卡：异界之魂 · 完
import { AFF } from "./data.js?v=140";
import { ENDING0, JOURNAL0 } from "./story0.js?v=140";
import { G } from "./state.js?v=140";
import { Snd } from "./audio.js?v=140";
import { IMG } from "./assets.js?v=140";
import { W, H, INK, INK2, INK3, RED, txt, wrap, bigTxt, glow } from "./ui.js?v=140";

const AFF_NAMES = ["露米娜", "翁布拉", "奥雷利安", "塞勒涅", "伊格尼斯", "泽菲拉", "泰拉", "泰坦尼亚", "奈罗", "菲尼克斯",
  "利维坦", "奎扎尔", "卡奥斯", "世界树之血", "龙语聆听", "空白魔纹", "信仰容器", "英灵共感", "门之适性", "双魂回响"];

function rule(ctx, y) {
  ctx.fillStyle = "rgba(42,36,48,0.42)"; ctx.fillRect(36, y, 248, 1);
  ctx.fillStyle = "rgba(42,36,48,0.15)"; ctx.fillRect(36, y + 2, 248, 1);
}

export const Ending = {
  enter() {
    Snd.stopBgm();
    Snd.ambient(false);
    Snd.star();
  },
  key(k) {
    if (k === "r") {
      G.reset();
      Snd.ambient(false);
      G.goto("cover", {});
    } else if (k === "enter" || k === "e") {
      Snd.ok();
      G.goto("office", {});
    }
  },
  pointer(type) {
    if (type !== "down") return;
    Snd.ok();
    G.goto("office", {});
  },
  draw(ctx) {
    ctx.drawImage(IMG.paper, 0, 0);
    bigTxt(ctx, ENDING0.big, 160, 3, INK, 2);
    rule(ctx, 31);
    const LX = 14, VX = 84, RX = 314;
    const RY = [34, 48, 62, 76, 90, 104, 118];

    const a = AFF[G.chosen ?? 0];
    txt(ctx, "法则亲和", LX, RY[0], INK3);
    glow(ctx, 68, RY[0] + 6, 10, a.c, 0.95);
    ctx.fillStyle = a.c; ctx.beginPath(); ctx.arc(68, RY[0] + 6, 2.8, 0, Math.PI * 2); ctx.fill();
    txt(ctx, AFF_NAMES[G.chosen ?? 0] + " · " + (G.progress().name || "荒野来客"), VX, RY[0], INK);

    txt(ctx, "登记身份", LX, RY[1], INK3);
    txt(ctx, "弗雷吉亚 · S 级观察对象", VX, RY[1], INK);

    txt(ctx, "同行者", LX, RY[2], INK3);
    txt(ctx, "芙蕾雅 · 烬边守灯者（引导者）", VX, RY[2], INK);

    txt(ctx, "考据结论", LX, RY[3], INK3);
    txt(ctx, ENDING0.conclusion, VX, RY[3], RED);

    txt(ctx, "三处共振", LX, RY[4], INK3);
    txt(ctx, "学院地下 · 精灵世界树 · 天空岛", VX, RY[4], INK2);

    const nb = G.ch1.battles.length, dn = G.ch1.downs || 0;
    txt(ctx, "净化·战斗", LX, RY[5], INK3);
    txt(ctx, "净化 " + G.s0.purifies + " 次 · 战斗 " + nb + "/2 场" + (dn ? " · 倒下 " + dn + " 次" : " · 一次没倒"), VX, RY[5], nb >= 2 ? INK : INK2);

    txt(ctx, "手记", LX, RY[6], INK3);
    txt(ctx, "观察 " + G.s0.seen.size + "/" + JOURNAL0.records.length + " · 对白 " + G.s0.talked.size + "/3", VX, RY[6], INK2);

    ctx.fillStyle = "rgba(42,36,48,0.25)"; ctx.fillRect(18, 132, 284, 1);
    const cl = wrap(ctx, ENDING0.closing, 284);
    txt(ctx, cl[0] || "", 18, 137, INK);
    txt(ctx, "下一段：第一章 · 第一份委托（灰泉镇）", 18, 152, INK3);
    txt(ctx, ENDING0.hint, 160, 167, INK3, "center");
  },
};
