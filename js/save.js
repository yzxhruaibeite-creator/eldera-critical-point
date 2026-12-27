// 检查点自动存档：进入下列白名单场景（各节起点 / 探索场景 / 两处驳斥 / 各章末卡之后的下一节）时，
// 在 enter 之前快照跨场景状态 G；封面「继续上次」、暂停面板「回存档点」从这里恢复。
// dev 参数模式（G.dev）不读写存档，避免调试串改进度。
import { G, VER } from "./state.js?v=150";

const KEY = "eldera.save.v1";
const V = 1;

// 六节元数据（与封面 ITEMS 对应；short 用于封面小卡片，full 用于暂停/回看类文字）
export const SECTIONS = [
  { idx: 0, full: "序章 · 异界之魂", short: "序章" },
  { idx: 1, full: "第一章 · 第一份委托", short: "第一份委托" },
  { idx: 2, full: "第二节 · 带纹的钉", short: "带纹的钉" },
  { idx: 3, full: "第三节 · 迷途之雾", short: "迷途之雾" },
  { idx: 4, full: "第四节 · 树海之缚", short: "树海之缚" },
  { idx: 5, full: "终幕 · 根下的星", short: "根下的星" },
];

// 白名单场景 → 所属节（不在表里的场景不存档：封面、手记、战斗、章末卡）
export const SCENE_SEC = {
  prologue: 0, landing: 0, wild: 0, hollow: 0, guild: 0,
  office: 1, town: 1, well: 1,
  c1town: 2, c1well: 2, rebut: 2,
  c1off: 3, c1mist: 3, c1grove: 3, c1inner: 3,
  c1court: 4, c1bridge: 4, c1dead: 4, c1oath: 4, c1carriage: 4, rebut4: 4,
  c1shelter: 5, c1wall: 5, c1vault: 5, c1exit: 5,
};

// 章末卡 → 所属节（暂停面板显示「章末卡 · 第三节」用）
const CARD_SEC = { ending: 0, ch1end: 1, c1end: 2, c1end3: 3, c1end4: 4, c1end5: 5 };

export function sectionOf(scene) {
  if (scene in SCENE_SEC) return SECTIONS[SCENE_SEC[scene]];
  if (scene in CARD_SEC) return SECTIONS[CARD_SEC[scene]];
  return null;
}

// 暂停面板「当前位置」文字
export function locate(scene) {
  if (scene === "cover") return "封面 · 选择章节";
  if (scene === "journal") return "手记";
  if (scene === "battle") return "战斗";
  const sec = sectionOf(scene);
  if (!sec) return scene || "";
  return (scene in CARD_SEC ? "章末卡 · " : "") + sec.full;
}

function cleanParams(params) {
  const out = {};
  if (!params || typeof params !== "object") return out;
  for (const k of Object.keys(params)) {
    const v = params[k];
    if (v === undefined || typeof v === "function") continue;
    if (v === null || typeof v === "number" || typeof v === "string" || typeof v === "boolean") out[k] = v;
  }
  return out;
}

function pad2(n) { return String(n).padStart(2, "0"); }
export function fmtTime(ts) {
  const d = new Date(ts);
  return pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
}

// 进入白名单场景前调用（main.setScene）：写入「scene/params + 当前 G 快照」，ts 为本次存档时间
export function noteSceneEnter(scene, params) {
  if (G.dev) return false;
  const sec = SCENE_SEC[scene];
  if (sec === undefined) return false;
  try {
    const rec = {
      v: V, ver: VER, ts: Date.now(),
      scene, params: cleanParams(params), sec,
      g: G.snapshot(),
    };
    localStorage.setItem(KEY, JSON.stringify(rec));
    return true;
  } catch (e) {
    return false;
  }
}

// 读档记录（校验失败/旧版损坏一律当没有存档）
export function readSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const rec = JSON.parse(raw);
    if (!rec || rec.v !== V || typeof rec.scene !== "string" || !rec.g || typeof rec.g !== "object") return null;
    if (!(rec.scene in SCENE_SEC)) return null;
    return rec;
  } catch (e) {
    return null;
  }
}

// 封面小卡片 / 暂停面板用：{ scene, sec, full, short, ts, time }
export function saveInfo() {
  const rec = readSave();
  if (!rec) return null;
  const sec = SECTIONS[rec.sec] || sectionOf(rec.scene);
  if (!sec) return null;
  return { scene: rec.scene, sec: rec.sec, full: sec.full, short: sec.short, ts: rec.ts, time: fmtTime(rec.ts) };
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch (e) {}
}
