// 全局状态（v0.13 封面五档 + 序章「异界之魂」+ 第一章「第一份委托 · 灰泉镇」+ 第二节「带纹的钉」+ 第三节「迷途之雾」+ 第四节「树海之缚」；跨场景共享）
// v0.14 封面章节入口六档（新增第一章终幕「根下的星」）+ 终幕状态 s1e
// v0.15 章末卡底部按钮条：继续下一节 / 重走本节 / 回封面（endnav.js）
// v0.16 对白半身像扩展到芙蕾雅；对话页 ex 字段 ≈20% 用 8 表情差分，其余（≥80%）用初始表情
// v0.17 检查点自动存档（save.js：按场景进入时快照 G，封面「继续上次」恢复）+ snapshot/restore
export const VER = "v0.18.0";   // 版本号：同时用于模块缓存破坏（index.html / import 查询串）
const FRESH_FLAGS = () => ({
  feigned: false,        // 荒野装死观察完成
  lured: false,          // 已用地形引开大半魔物
  purified: false,       // 已净化魔化头狼
  hollowNight: false,    // 树洞一夜已过
  resonance: false,      // 三处共振已发生
  rescue: false,         // 救援队已到
  freyaIntro: false,     // 已听芙蕾雅讲过身世
  registered: false,     // 弗雷吉亚公会登记完成（S 级观察对象）
  hooks: false,          // 三个钩子已亮
});

export const FRESH_S0 = () => ({
  place: "wild",         // wild / hollow / guild
  seen: new Set(),       // 观察点 id: "wild:wagon" 等
  talked: new Set(),     // 对白 id: "hollow:freya" 等
  intro: new Set(),      // 到过的场景（开场白只播一次）
  cleared: new Set(),    // 已胜战斗：pack / wolf
  purifies: 0,           // 净化／打断次数
});

const FRESH_S1_FLAGS = () => ({
  recommended: false,    // 已看柜台上的原籍安置文书
  freyaReady: false,     // 已在咨询所与芙蕾雅谈过
  refused: false,        // 没签《委托回执》（「先看看泉」）
  hagenSaid: false,      // 哈根说「不是魔物」
  timSaw: false,         // 提姆说夜里看见泉里冒冷光
  margGossip: false,     // 玛格讲过奥托改字与「上一个下井的人」
  night: false,          // 天黑了（冷光 + 奥托催签）
  mataDay: false,        // 白天与井婆讲过话
  mataPermit: false,     // 井婆点头允许下井
  downWell: false,       // 已下井
  backFromWell: false,   // 已从井底回到地面
  sawStar: false,        // 听到「上一个下井的人，是个会看星星的」
  published: false,      // 已张贴《勘查纪要》
  pageTorn: false,       // 副页被撕
  letter: false,         // 王城协查函已到
});

export const FRESH_S1 = () => ({
  place: "office",       // office / town / well
  phase: "day",          // 灰泉镇：day（阴 · 将晚）/ night（夜 · 冷光）/ late（下井归来待署名）
  seen: new Set(),       // 观察点：office:desk / town:board / well:nail 等
  talked: new Set(),     // 对白：office:freya / town:otto / town:mata 等（共 7）
  intro: new Set(),      // 到过的场景（开场白只播一次）
  flags: FRESH_S1_FLAGS(),
});

const FRESH_S1B_FLAGS = () => ({
  rebut: false,          // 三轮驳斥奥托已完成
  ottoWin: false,        // 战胜奥托
  reveal: false,         // 井婆道破禁魔钉与「五条支流」
  nailWin: false,        // 击败禁魔钉怪
  resonance: false,      // 学院地下封印实验体的共鸣
  letter: false,         // 世界之根的委托（点名乌然）
});

export const FRESH_S1B = () => ({
  place: "c1town",       // c1town / c1well
  ev: new Set(),         // 证物 id：receipt / water / rub / marg / tim / hagen
  derived: new Set(),    // 推证：d1 / d2 / d3
  intro: new Set(),      // 到过的场景（开场白只播一次）
  flags: FRESH_S1B_FLAGS(),
});

const FRESH_S1C_FLAGS = () => ({
  letter: false,         // 看过委托纸（丙级事由 / 甲级价 / 署名）
  forged: false,         // 比对旧卷，确认委托人签名伪造
  route: false,          // 芙蕾雅把路线记在灯油账本背面（后手）
  crossed: false,        // 牵着芙蕾雅穿过迷途之雾
  blood: false,          // 看见血在雾中微光，提出「精灵血统」假设
  freyaOpen: false,      // 芙蕾雅打开心扉，讲起「从雾里来的孩子」
  elder: false,          // 守雾长老确认：祖上有人进过世界树内圈，血脉被雾「认得」
  permit: false,         // 血脉 + 异界之魂 → 获准面见第七长老塞拉芬
  seraphin: false,       // 塞拉芬呓语「有人在偷走我们的年代」
  curse: false,          // 人类魔法体系的咒痕 → 塞拉芬长眠
  suspect: false,        // 乌然一行成最大嫌疑人
});

export const FRESH_S1C = () => ({
  place: "c1off",        // c1off / c1mist / c1grove / c1inner
  seen: new Set(),       // 记事：off:letter / off:archive / off:route / mist:blood / mist:freya / grove:tree / grove:elder / inner:seraphin / inner:curse
  intro: new Set(),      // 到过的场景（开场白只播一次）
  flags: FRESH_S1C_FLAGS(),
});

const FRESH_S1D_FLAGS = () => ({
  rebut: false,          // 三轮驳斥伊瑟恩已完成
  oath: false,           // 芙蕾雅以血验誓，树心镜认了她的血
  cleared: false,        // 乌然以推证洗脱嫌疑
  released: false,       // 树海放行，获准离境
  world: false,          // 马车上听过：这片大陆
  frey: false,           // 马车上听过：弗雷吉亚
  elf: false,            // 马车上听过：树海精灵
  edge: false,           // 马车上听过：临界点
  root: false,           // 马车上听过：世界之根的意图
  carriageDone: false,   // 归途话题全部听完
});

export const FRESH_S1D = () => ({
  place: "c1court",      // c1court / c1bridge / c1dead / c1oath / c1carriage
  ev: new Set(),         // 九件证物：rolls / tear / bell / char / root / wheel / alfu / tia / woen
  derived: new Set(),    // 六条推证：d1..d6
  intro: new Set(),      // 到过的场景（开场白只播一次）
  perfect: 0,            // 驳斥三轮中「问中破绽」的次数（0..3）
  flags: FRESH_S1D_FLAGS(),
});

// 第一章终幕「根下的星」：收容所 → 后墙潜行 → 学院卫兵三战 → 封印区搜证 → 低语 → 封印体 → 墙外 → 章末
const FRESH_S1E_FLAGS = () => ({
  brief: false,          // 收容所灯下已整理三条线索
  star: false,           // 大阿尔卡夏「星」已现身并留下目的地
  stealth: false,        // 后墙潜行通过，进了排水栅口
  g1: false,             // 卫兵战一（2 小）已胜
  g2: false,             // 卫兵战二（2 小 1 大）已胜
  g3: false,             // 卫兵战三（2 大 1 特大）已胜
  whisper: false,        // 在地下封印区正面遭遇世界之根低语并拒绝
  sealWin: false,        // 击败封印实验体（星加入战斗）
  tempted: false,        // 星在封印区开价利诱
  refused: false,        // 乌然拒绝利诱，带走证据
  freyaHurt: false,      // 墙外看到以灯作饵受伤的芙蕾雅
  done: false,           // 终幕剧情完成（章末卡收尾钩子解锁）
});

export const FRESH_S1E = () => ({
  place: "c1shelter",    // c1shelter / c1wall / c1vault / c1exit
  ev: new Set(),         // 六件证物：meter / log / bill / residue / drain / sap
  derived: new Set(),    // 四条推证：d1..d4
  intro: new Set(),      // 到过的场景（开场白只播一次）
  caught: 0,             // 潜行中被巡逻卫兵发现的次数（被发现退回起点重来）
  flags: FRESH_S1E_FLAGS(),
});

// ---------------------------------------------------------------- 快照编解码（内部）
function encState(v) {
  if (v instanceof Set) return { __set: [...v] };
  if (Array.isArray(v)) return v.map(encState);
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) o[k] = encState(v[k]);
    return o;
  }
  return v;
}
function decState(v) {
  if (Array.isArray(v)) return v.map(decState);
  if (v && typeof v === "object") {
    if (Array.isArray(v.__set)) return new Set(v.__set);
    const o = {};
    for (const k of Object.keys(v)) o[k] = decState(v[k]);
    return o;
  }
  return v;
}
// 以 fresh 为骨架合并一份存档块：Set/数组/数字/字符串/布尔逐项校验类型，flags 单独合并
function mergeState(fresh, got, flagsFn) {
  if (!got || typeof got !== "object") return fresh;
  for (const k of Object.keys(fresh)) {
    if (k === "flags" || !(k in got)) continue;
    const dv = fresh[k], gv = got[k];
    if (dv instanceof Set) { if (gv instanceof Set) fresh[k] = gv; }
    else if (Array.isArray(dv)) { if (Array.isArray(gv)) fresh[k] = gv; }
    else if (typeof dv === typeof gv) fresh[k] = gv;
  }
  if (flagsFn) fresh.flags = Object.assign(flagsFn(), (got.flags && typeof got.flags === "object") ? got.flags : {});
  return fresh;
}

export const G = {
  chosen: null,            // 选中的法则亲和下标 0..19
  flags: FRESH_FLAGS(),
  s0: FRESH_S0(),
  s1: FRESH_S1(),
  s1b: FRESH_S1B(),
  s1c: FRESH_S1C(),
  s1d: FRESH_S1D(),
  s1e: FRESH_S1E(),
  ch1: { duizheng: 0, battles: [], downs: 0 },   // 战斗统计（净化 / 已胜战斗 / 倒下次数）
  held: new Set(),         // 当前按住的物理键 code
  toast: null,             // { text, t, dur }
  flash: 0,
  dev: false,
  goto: null,              // 由 main 注入：(sceneName, params) => void
  reset() {
    this.chosen = null;
    this.flags = FRESH_FLAGS();
    this.s0 = FRESH_S0();
    this.s1 = FRESH_S1();
    this.s1b = FRESH_S1B();
    this.s1c = FRESH_S1C();
    this.s1d = FRESH_S1D();
    this.s1e = FRESH_S1E();
    this.ch1 = { duizheng: 0, battles: [], downs: 0 };
    this.toast = null;
    this.flash = 0;
  },
  toastMsg(text, dur = 2.8) { this.toast = { text, t: 0, dur }; },
  // 存档快照：把跨场景状态编码成可 JSON 化的普通对象（Set → { __set: [...] }）
  snapshot() {
    return encState({
      chosen: this.chosen, flags: this.flags,
      s0: this.s0, s1: this.s1, s1b: this.s1b, s1c: this.s1c, s1d: this.s1d, s1e: this.s1e,
      ch1: this.ch1,
    });
  },
  // 读档：先整份重置，再按默认结构逐字段校验合并（缺字段/类型不对一律退回默认值）
  restore(data) {
    this.reset();
    const d = decState(data);
    if (!d || typeof d !== "object") return false;
    if (typeof d.chosen === "number" && d.chosen >= 0 && d.chosen < 20) this.chosen = d.chosen;
    if (d.flags && typeof d.flags === "object") this.flags = Object.assign(FRESH_FLAGS(), d.flags);
    this.s0 = mergeState(FRESH_S0(), d.s0, null);
    this.s1 = mergeState(FRESH_S1(), d.s1, FRESH_S1_FLAGS);
    this.s1b = mergeState(FRESH_S1B(), d.s1b, FRESH_S1B_FLAGS);
    this.s1c = mergeState(FRESH_S1C(), d.s1c, FRESH_S1C_FLAGS);
    this.s1d = mergeState(FRESH_S1D(), d.s1d, FRESH_S1D_FLAGS);
    this.s1e = mergeState(FRESH_S1E(), d.s1e, FRESH_S1E_FLAGS);
    if (d.ch1 && typeof d.ch1 === "object") {
      this.ch1 = {
        duizheng: typeof d.ch1.duizheng === "number" ? d.ch1.duizheng : 0,
        battles: Array.isArray(d.ch1.battles) ? d.ch1.battles.filter((x) => typeof x === "string") : [],
        downs: typeof d.ch1.downs === "number" ? d.ch1.downs : 0,
      };
    }
    return true;
  },
  // 序章成长：观察点 + 对白 + 净化 + 战斗（只用于结局卡与战斗轻联动）
  progress() {
    const xp = this.s0.seen.size + this.s0.talked.size + this.ch1.battles.length * 2;
    const lv = xp >= 14 ? 3 : xp >= 9 ? 2 : xp >= 5 ? 1 : 0;
    const names = ["荒野来客", "有身份的人", "芙蕾雅的引导对象", "S 级观察对象"];
    return { xp, lv, name: names[lv], cur: { lv, name: names[lv] }, next: null };
  },
};
