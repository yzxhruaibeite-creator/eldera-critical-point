// 入口：画布整数缩放、输入分发、场景切换（淡入淡出）、开发参数
// v0.13 封面「弗雷吉亚王都 · 千塔之城」↔「森之精灵王国 · 世界树都城」轮换 + 序章「异界之魂」+ 第一章「第一份委托 · 灰泉镇」
//      + 第二节「带纹的钉」+ 第三节「迷途之雾」+ 第四节「树海之缚」
// v0.17 检查点自动存档（save.js + G.snapshot/restore）+ 对白回看 H / 按住 Ctrl 快进（ui.js Dialog + panels.js）+ 暂停帮助面板 P
import { loadAssets } from "./assets.js?v=150";
import { G } from "./state.js?v=150";
import { Snd } from "./audio.js?v=150";
import { W, H, txt, useFont, getHistory } from "./ui.js?v=150";
import { saveInfo, locate, noteSceneEnter, readSave } from "./save.js?v=150";
import { drawLog, drawPause, LOG_ROWS } from "./panels.js?v=150";
import { CardNav } from "./endnav.js?v=150";
import { Cover } from "./cover.js?v=150";
import { Prologue } from "./prologue.js?v=150";
import { Landing } from "./landing.js?v=150";
import { Wild, Hollow, Guild, bindDrawContext } from "./ch0.js?v=150";
import { Journal } from "./journal.js?v=150";
import { Ending } from "./ending.js?v=150";
import { Office, Town, Well, Ending1 } from "./ch1.js?v=150";
import { C1Town, C1Well, Ending1b } from "./ch1b.js?v=150";
import { C1Office, C1Mist, C1Grove, C1Inner, Ending1c } from "./ch1c.js?v=150";
import { C1Court, C1Bridge, C1Dead, C1Oath, C1Carriage, Ending1d } from "./ch1d.js?v=150";
import { C1Shelter, C1Wall, C1Vault, C1Exit, Ending1e } from "./ch1e.js?v=150";
import { Rebuttal4 } from "./rebut4.js?v=150";
import { Rebuttal } from "./rebut.js?v=150";
import { Battle } from "./battle.js?v=150";

const scenes = {
  cover: Cover, prologue: Prologue, landing: Landing,
  wild: Wild, hollow: Hollow, guild: Guild,
  office: Office, town: Town, well: Well,
  c1town: C1Town, c1well: C1Well, rebut: Rebuttal,
  c1off: C1Office, c1mist: C1Mist, c1grove: C1Grove, c1inner: C1Inner,
  c1court: C1Court, c1bridge: C1Bridge, c1dead: C1Dead, c1oath: C1Oath, c1carriage: C1Carriage, rebut4: Rebuttal4,
  journal: Journal, battle: Battle, ending: Ending, ch1end: Ending1, c1end: Ending1b, c1end3: Ending1c, c1end4: Ending1d,
  c1shelter: C1Shelter, c1wall: C1Wall, c1vault: C1Vault, c1exit: C1Exit, c1end5: Ending1e,
};
let cv, ctx, cur = null, pending = null, fade = 0, last = 0;
let overlay = null;   // 覆盖层：null | { kind: "log", ... } | { kind: "pause", ... }（打开时冻结场景更新与按键）
let lastErr = "", lastErrAt = 0;
let errFlash = 0;   // 最近一次异常的时间戳（用于在画面上提示，方便定位）

// 任何一处出错都必须能被看见：写控制台 + 右上角 toast + 画布底部红条，且绝不能让渲染循环停掉
function reportErr(e) {
  const msg = (e && (e.stack || e.message)) || String(e || "unknown error");
  const short = String(msg).split("\n")[0];
  try { console.error("[game]", e); } catch (_) {}
  const now = performance.now();
  errFlash = now;
  if (short === lastErr && now - lastErrAt < 2500) return;
  lastErr = short; lastErrAt = now;
  try { if (G && G.toastMsg) G.toastMsg("运行异常：" + short.slice(0, 36), 4.2); } catch (_) {}
}
function safe(fn) {
  try { return fn(); } catch (e) { reportErr(e); }
}
window.addEventListener("error", (ev) => reportErr(ev.error || ev.message));
window.addEventListener("unhandledrejection", (ev) => reportErr(ev.reason));

function resize() {
  const s = Math.max(1, Math.min(Math.floor(window.innerWidth / W), Math.floor(window.innerHeight / H)));
  cv.style.width = W * s + "px";
  cv.style.height = H * s + "px";
}

function setScene(name, params) {
  // 白名单场景在 enter 之前快照当前 G（dev 模式与封面/手记/战斗/章末卡不写档）
  if (!G.dev) safe(() => noteSceneEnter(name, params || {}));
  cur = scenes[name];
  G.scene = name;
  G.cur = cur;
  if (cur && cur.enter) cur.enter(params || {});
}

function transition(name, params) {
  // 过渡进行中再次切场时覆盖排队，而不是丢弃：避免连点 / 对话收尾触发时“没反应、卡住”
  pending = { name, params };
}
G.goto = transition;

// 从检查点恢复：读存档 → 用快照还原 G → 淡入淡出切回保存时的场景（enter 参数一并保存）
function continueFromSave() {
  const rec = readSave();
  if (!rec || !scenes[rec.scene]) return false;
  if (!G.restore(rec.g)) return false;
  Snd.stopBgm();
  Snd.ambient(false);
  G.goto(rec.scene, rec.params || {});
  return true;
}

// 当前打开中的对白（场景把 Dialog 挂在 this.dlg 或 this.bye；战斗/序章告别用同一个类）
function liveDialog() {
  if (!cur) return null;
  for (const k of ["dlg", "bye"]) {
    const d = cur[k];
    if (d && d.open && d.pages) return d;
  }
  return null;
}

// ---------------------------------------------------------------- 覆盖层：对白回看 / 暂停帮助
const pauseNav = new CardNav([
  { id: "resume", label: "继续", kind: "primary", run: () => { closeOverlay(); } },
  { id: "restore", label: "回存档点", kind: "ghost", run: () => { restoreFromPause(); } },
  { id: "cover", label: "回封面", kind: "ghost", run: () => { pauseToCover(); } },
  { id: "mute", label: "静音：关", kind: "ghost", keep: true, run: () => { Snd.toggleMute(); } },
]);

function canOverlay() { return !!cur && !pending && fade < 0.3; }

function openPause() {
  if (overlay || !canOverlay()) return;
  overlay = { kind: "pause", t: 0, nav: pauseNav };
  G.held.clear();
  pauseNav.reset();
  Snd.open();
}

function openLog() {
  if (overlay || !canOverlay()) return;
  overlay = { kind: "log", t: 0, scroll: null, lines: null, maxScroll: 0, count: 0, btns: [] };
  G.held.clear();
  Snd.open();
}

function closeOverlay(play = true) {
  if (!overlay) return;
  overlay = null;
  G.held.clear();
  if (play) Snd.close();
}

function restoreFromPause() {
  if (!readSave()) {
    Snd.fail();
    pauseNav.locked = false;
    G.toastMsg("还没有自动存档", 2.2);
    return;
  }
  overlay = null;
  G.held.clear();
  if (!continueFromSave()) {
    Snd.fail();
    G.toastMsg("存档无法读取", 2.2);
  }
}

function pauseToCover() {
  if (G.scene === "cover") { closeOverlay(); return; }
  overlay = null;
  G.held.clear();
  Snd.stopBgm();
  Snd.ambient(false);
  G.reset();
  G.goto("cover", {});
}

function overlayKey(k) {
  if (!overlay) return;
  if (overlay.kind === "log") {
    const ov = overlay, max = ov.maxScroll || 0;
    const s0 = ov.scroll == null ? max : ov.scroll;
    const step = (d) => {
      const ns = Math.max(0, Math.min(max, s0 + d));
      if (ns !== s0) { ov.scroll = ns; Snd.move(); }
    };
    if (k === "h" || k === "esc" || k === "enter" || k === "e") closeOverlay();
    else if (k === "up") step(-1);
    else if (k === "down") step(1);
    else if (k === "left") step(-2);
    else if (k === "right") step(2);
    else if (k === "pgup") step(-LOG_ROWS);
    else if (k === "pgdn" || k === "space") step(LOG_ROWS);
    else if (k === "p") { closeOverlay(false); openPause(); }
    return;
  }
  if (overlay.kind === "pause") {
    if (k === "esc" || k === "p") { closeOverlay(); return; }
    if (k === "h") { closeOverlay(false); openLog(); return; }
    pauseNav.key(k);
  }
}

function overlayPointer(type, x, y) {
  if (!overlay) return;
  if (overlay.kind === "pause") { pauseNav.pointer(type, x, y); return; }
  if (overlay.kind === "log" && type === "down") {
    const ov = overlay;
    const b = (ov.btns || []).find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    if (b) {
      const max = ov.maxScroll || 0;
      const s0 = ov.scroll == null ? max : ov.scroll;
      ov.scroll = Math.max(0, Math.min(max, s0 + (b.id === "up" ? -4 : 4)));
      Snd.move();
    } else if (x < 8 || x > 312 || y < 8 || y > 172) {
      closeOverlay();
    }
  }
}

function pauseInfo() {
  const info = saveInfo();
  return { loc: locate(G.scene), save: info ? info.full + " · " + info.time : null };
}

function drawOverlay(ctx) {
  if (!overlay) return;
  if (overlay.kind === "log") drawLog(ctx, overlay, getHistory());
  else if (overlay.kind === "pause") {
    const act = pauseNav.actions.find((a) => a.id === "mute");
    if (act) act.label = "静音：" + (Snd.isMuted() ? "开" : "关");
    drawPause(ctx, overlay, pauseInfo(), pauseNav);
  }
}

function drawFFBadge(ctx) {
  useFont(ctx);
  const label = "▶▶ 快进中 · 松开 Ctrl 停止";
  const w = Math.ceil(ctx.measureText(label).width) + 12;
  const x = Math.min(W - w - 6, Math.round((W - w) / 2) + 14), y = 89;   // 让开左侧半身像（x 8..76）与顶栏
  ctx.fillStyle = "rgba(8,6,18,0.78)";
  ctx.fillRect(x, y, w, 16);
  ctx.fillStyle = "rgba(255,217,138,0.42)";
  ctx.fillRect(x, y + 15, w, 1);
  txt(ctx, label, W / 2, y + 2, "#ffe2a6", "center");
}

const KEYMAP = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Enter: "enter", Space: "enter", KeyE: "e", Tab: "tab", Escape: "esc",
  KeyR: "r", KeyM: "m", KeyZ: "enter", KeyX: "esc", KeyN: "n",
  KeyH: "h", KeyP: "p", KeyC: "c", KeyQ: "q",
  PageUp: "pgup", PageDown: "pgdn",
  Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4", Digit5: "5", Digit6: "6",
  KeyJ: "j", KeyK: "k", KeyL: "l", ShiftLeft: "shift", ShiftRight: "shift",
};

function bindInput() {
  window.addEventListener("keydown", (ev) => {
    Snd.unlock();
    // Ctrl 本身按住 = 对白快进（帧循环读 G.held）；Ctrl/⌘/Alt 组合键留给浏览器，不触发游戏快捷键
    if (ev.code === "ControlLeft" || ev.code === "ControlRight") { G.held.add(ev.code); return; }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = KEYMAP[ev.code];
    if (ev.code === "Tab" || ev.code === "Space" || ev.code.startsWith("Arrow") || ev.code === "PageUp" || ev.code === "PageDown") ev.preventDefault();
    G.held.add(ev.code);
    if (ev.repeat) return;
    if (k === "m") { Snd.toggleMute(); return; }
    if (overlay) { safe(() => overlayKey(k)); return; }
    if (k === "p") { safe(() => openPause()); return; }
    if (k === "h") { safe(() => openLog()); return; }
    if (cur && cur.key) safe(() => cur.key(k, ev));
  });
  window.addEventListener("keyup", (ev) => G.held.delete(ev.code));
  window.addEventListener("blur", () => G.held.clear());

  const toGame = (ev) => {
    const r = cv.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  };
  cv.addEventListener("pointermove", (ev) => {
    const p = toGame(ev);
    if (overlay) { safe(() => overlayPointer("move", p.x, p.y)); return; }
    if (cur && cur.pointer) safe(() => cur.pointer("move", p.x, p.y));
  });
  cv.addEventListener("pointerdown", (ev) => {
    Snd.unlock();
    const p = toGame(ev);
    const type = ev.button === 2 ? "right" : "down";
    if (overlay) { safe(() => overlayPointer(type, p.x, p.y)); return; }
    if (cur && cur.pointer) safe(() => cur.pointer(type, p.x, p.y));
  });
  cv.addEventListener("wheel", (ev) => {
    if (!overlay || overlay.kind !== "log") return;
    ev.preventDefault();
    const ov = overlay, max = ov.maxScroll || 0;
    const s0 = ov.scroll == null ? max : ov.scroll;
    ov.scroll = Math.max(0, Math.min(max, s0 + (ev.deltaY > 0 ? 2 : -2)));
  }, { passive: false });
  cv.addEventListener("contextmenu", (ev) => ev.preventDefault());
}

function drawToast() {
  const t = G.toast;
  if (!t) return;
  const kIn = Math.min(1, t.t / 0.16);
  const kOut = Math.min(1, Math.max(0, (t.dur - t.t) / 0.28));
  const k = Math.min(kIn, kOut);
  useFont(ctx);
  const tw = Math.ceil(ctx.measureText(t.text).width);
  const w = tw + 28, h = 21;
  const x = Math.round(318 - w * k), y = 32;
  ctx.fillStyle = "rgba(8,6,16,0.5)";
  ctx.fillRect(x + 2, y + 2, w, h);
  ctx.fillStyle = "#f3ead4";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#3a2c24"; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = "#a5372c";
  ctx.fillRect(x + 7, y + 7, 7, 7);
  txt(ctx, t.text, x + 19, y + 4, "#2a2430");
}

function drawErrBar(now) {
  if (!lastErr || now - errFlash > 4000) return;
  try {
    useFont(ctx);
    const a = Math.min(1, (4000 - (now - errFlash)) / 500);
    const msg = "⚠ " + lastErr.slice(0, 46);
    const w = Math.min(W - 8, Math.ceil(ctx.measureText(msg).width) + 10);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = "rgba(120,24,28,0.88)";
    ctx.fillRect(4, H - 13, w, 12);
    txt(ctx, msg, 8, H - 12, "#ffe9d6");
    ctx.globalAlpha = 1;
  } catch (_) {}
}

function frame(now) {
  // 先排下一帧：无论本帧哪里抛错，渲染循环都不会死（黑屏卡死的根源就是循环被打断）
  requestAnimationFrame(frame);

  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  if (pending) {
    fade = Math.min(1, fade + dt * 10);
    if (fade >= 1) {
      const p = pending;
      pending = null;
      cur = scenes[p.name] || cur;
      safe(() => setScene(p.name, p.params));
      fade = 1;
    }
  } else if (fade > 0) {
    fade = Math.max(0, fade - dt * 5.5);
  }
  // 兜底：万一黑幕因异常停在 1，强制散开，避免“黑屏没法操作”
  if (!pending && fade >= 1) fade = 0.999;

  // 覆盖层打开时冻结场景（对白、计时、潜行巡逻都停住）；对白快进只在非覆盖层且按住 Ctrl 时生效
  const ctrlHeld = G.held.has("ControlLeft") || G.held.has("ControlRight");
  const dlgNow = liveDialog();
  if (dlgNow) dlgNow.ff = ctrlHeld && !overlay;
  if (overlay) overlay.t += dt;
  else if (cur && cur.update) safe(() => cur.update(dt));
  if (G.toast) {
    G.toast.t += dt;
    if (G.toast.t >= G.toast.dur) G.toast = null;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#07060d";
  ctx.fillRect(0, 0, W, H);
  if (cur && cur.draw) {
    ctx.save();
    safe(() => cur.draw(ctx));
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (overlay) safe(() => drawOverlay(ctx));
  else if (dlgNow && dlgNow.open && dlgNow.ff) drawFFBadge(ctx);
  drawToast();
  drawErrBar(now);
  if (fade > 0.004) {
    ctx.fillStyle = `rgba(7,6,13,${fade})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------- 开发参数
function seedS0(q, place) {
  const pref = place + ":";
  (q.get("seen") || "").split(",").filter(Boolean).forEach((k) => {
    G.s0.seen.add(k.includes(":") ? k : pref + k);
  });
  (q.get("talked") || "").split(",").filter(Boolean).forEach((k) => {
    G.s0.talked.add(k.includes(":") ? k : pref + k);
  });
  (q.get("cleared") || "").split(",").filter(Boolean).forEach((id) => G.s0.cleared.add(id));
  ["feigned", "lured", "purified", "hollowNight", "resonance", "rescue", "freyaIntro", "registered", "hooks"]
    .forEach((f) => { if (q.get(f) === "1") G.flags[f] = true; });
  if (q.get("intro") !== "1") ["wild", "hollow", "guild"].forEach((p) => G.s0.intro.add(p));
}

const CH1_PLACES = ["office", "town", "well"];
function seedS1(q, place) {
  const pref = place + ":";
  const add = (set, raw, fallbackPrefix) => {
    (raw || "").split(",").filter(Boolean).forEach((k) => {
      set.add(k.includes(":") ? k : (fallbackPrefix || pref) + k);
    });
  };
  add(G.s1.seen, q.get("seen"), pref);
  add(G.s1.talked, q.get("talked"), pref);
  (q.get("flags") || "").split(",").filter(Boolean).forEach((f) => {
    if (f in G.s1.flags) G.s1.flags[f] = true;
  });
  const ph = q.get("phase");
  if (ph === "night" || ph === "late") {
    G.s1.phase = ph;
    G.s1.flags.night = true;
  }
  if (q.get("intro") !== "1") ["office", "town", "well"].forEach((p) => G.s1.intro.add(p));
}

const C1B_PLACES = ["c1town", "c1well"];
function seedS1b(q, place) {
  const add = (set, raw) => { (raw || "").split(",").filter(Boolean).forEach((k) => set.add(k)); };
  add(G.s1b.ev, q.get("ev"));
  add(G.s1b.derived, q.get("derived"));
  (q.get("flags") || "").split(",").filter(Boolean).forEach((f) => {
    if (f in G.s1b.flags) G.s1b.flags[f] = true;
  });
  if (q.get("intro") !== "1") { G.s1b.intro.add("c1town"); G.s1b.intro.add("c1well"); }
}

const C1C_PLACES = ["c1off", "c1mist", "c1grove", "c1inner"];
function seedS1c(q, place) {
  (q.get("seen") || "").split(",").filter(Boolean).forEach((k) => G.s1c.seen.add(k));
  (q.get("flags") || "").split(",").filter(Boolean).forEach((f) => {
    if (f in G.s1c.flags) G.s1c.flags[f] = true;
  });
  if (q.get("intro") !== "1") C1C_PLACES.forEach((p) => G.s1c.intro.add(p));
}

const C1D_PLACES = ["c1court", "c1bridge", "c1dead", "c1oath", "c1carriage"];
function seedS1d(q) {
  (q.get("ev") || "").split(",").filter(Boolean).forEach((k) => G.s1d.ev.add(k));
  (q.get("derived") || "").split(",").filter(Boolean).forEach((k) => G.s1d.derived.add(k));
  (q.get("flags") || "").split(",").filter(Boolean).forEach((f) => {
    if (f in G.s1d.flags) G.s1d.flags[f] = true;
  });
  if (q.get("perfect") != null) G.s1d.perfect = +(q.get("perfect") || 0);
  if (q.get("intro") !== "1") C1D_PLACES.forEach((p) => G.s1d.intro.add(p));
}

const C1E_PLACES = ["c1shelter", "c1wall", "c1vault", "c1exit"];
function seedS1e(q) {
  (q.get("ev") || "").split(",").filter(Boolean).forEach((k) => G.s1e.ev.add(k));
  (q.get("derived") || "").split(",").filter(Boolean).forEach((k) => G.s1e.derived.add(k));
  (q.get("flags") || "").split(",").filter(Boolean).forEach((f) => {
    if (f in G.s1e.flags) G.s1e.flags[f] = true;
  });
  if (q.get("caught") != null) G.s1e.caught = +(q.get("caught") || 0);
  if (q.get("intro") !== "1") C1E_PLACES.forEach((p) => G.s1e.intro.add(p));
}

function runDev(q) {
  G.dev = true;
  G.reset();
  const aff = +(q.get("aff") ?? 0);
  G.chosen = aff;
  const scene = q.get("dev");
  const place = q.get("place") || "wild";
  const from = q.get("from") || place;   // 手记 dev：from 指定从哪个场景打开（决定读序章 / 第一章 / 第二节案卷）
  if (["wild", "hollow", "guild", "journal"].includes(scene)) seedS0(q, scene === "journal" ? from : scene);
  if (["office", "town", "well", "ch1end"].includes(scene)) seedS1(q, scene === "ch1end" ? "town" : scene);
  if (scene === "journal" && CH1_PLACES.includes(from)) seedS1(q, from);
  if (C1B_PLACES.includes(scene) || (scene === "journal" && C1B_PLACES.includes(from))) {
    seedS1b(q, scene === "journal" ? from : scene);
  }
  if (C1C_PLACES.includes(scene) || (scene === "journal" && C1C_PLACES.includes(from))) {
    seedS1c(q, scene === "journal" ? from : scene);
  }
  if (C1D_PLACES.includes(scene) || scene === "rebut4" || scene === "c1end4"
      || (scene === "journal" && C1D_PLACES.includes(from))) {
    seedS1d(q);
  }
  if (C1E_PLACES.includes(scene) || scene === "c1end5"
      || (scene === "journal" && C1E_PLACES.includes(from))) {
    seedS1d(q);
    seedS1e(q);
  }
  if (scene === "ending" && q.get("battles") !== "0") {
    ["pack", "wolf"].forEach((id) => G.ch1.battles.push(id));
    G.s0.purifies = +(q.get("purifies") ?? 3);
  }
  switch (scene) {
    case "cover": setScene("cover", { sel: +(q.get("sel") || 0), bg: +(q.get("bg") || 0) }); break;
    case "title": setScene("prologue", { phase: "title" }); break;
    case "talk": setScene("prologue", { phase: "talk", page: +(q.get("page") || 0) }); break;
    case "select": setScene("prologue", { phase: "select", mote: aff }); break;
    case "confirm": setScene("prologue", { phase: "confirm", mote: aff }); break;
    case "chosen": setScene("prologue", { phase: "chosen", mote: aff }); break;
    case "land": setScene("landing", { aff }); break;
    case "wild": setScene("wild", {}); break;
    case "hollow": setScene("hollow", {}); break;
    case "guild": setScene("guild", {}); break;
    case "journal": setScene("journal", { from, tab: +(q.get("tab") || 0) }); break;
    case "office": setScene("office", {}); break;
    case "town": setScene("town", { after: q.get("after") || undefined }); break;
    case "well": setScene("well", {}); break;
    case "c1town": setScene("c1town", { after: q.get("after") || undefined }); break;
    case "c1well": setScene("c1well", {}); break;
    case "rebut":
      if (!G.s1b.derived.size) ["d1", "d2", "d3"].forEach((k) => G.s1b.derived.add(k));
      setScene("rebut", {});
      break;
    case "c1end":
      ["receipt", "water", "rub", "marg", "tim", "hagen"].forEach((id) => G.s1b.ev.add(id));
      ["d1", "d2", "d3"].forEach((k) => G.s1b.derived.add(k));
      Object.keys(G.s1b.flags).forEach((f) => { G.s1b.flags[f] = true; });
      ["c1town", "c1well"].forEach((p) => G.s1b.intro.add(p));
      setScene("c1end", {});
      break;
    case "c1off": setScene("c1off", {}); break;
    case "c1mist": setScene("c1mist", {}); break;
    case "c1grove": setScene("c1grove", {}); break;
    case "c1inner": setScene("c1inner", {}); break;
    case "c1end3":
      Object.keys(G.s1c.flags).forEach((f) => { G.s1c.flags[f] = true; });
      ["off:letter", "off:archive", "off:route", "mist:blood", "mist:freya", "grove:tree", "grove:elder", "inner:seraphin", "inner:curse"]
        .forEach((k) => G.s1c.seen.add(k));
      C1C_PLACES.forEach((p) => G.s1c.intro.add(p));
      setScene("c1end3", {});
      break;
    case "c1court": setScene("c1court", {}); break;
    case "c1bridge": setScene("c1bridge", {}); break;
    case "c1dead": setScene("c1dead", {}); break;
    case "c1oath": setScene("c1oath", {}); break;
    case "c1carriage": setScene("c1carriage", {}); break;
    case "rebut4":
      if (!G.s1d.derived.size) ["d1", "d2", "d3", "d4", "d5", "d6"].forEach((k) => G.s1d.derived.add(k));
      setScene("rebut4", {});
      break;
    case "c1end4":
      ["rolls", "tear", "bell", "char", "root", "wheel", "alfu", "tia", "woen"].forEach((id) => G.s1d.ev.add(id));
      ["d1", "d2", "d3", "d4", "d5", "d6"].forEach((k) => G.s1d.derived.add(k));
      Object.keys(G.s1d.flags).forEach((f) => { G.s1d.flags[f] = true; });
      G.s1d.perfect = 3;
      C1D_PLACES.forEach((p) => G.s1d.intro.add(p));
      setScene("c1end4", {});
      break;
    case "c1shelter": setScene("c1shelter", {}); break;
    case "c1wall": setScene("c1wall", {}); break;
    case "c1vault": setScene("c1vault", {}); break;
    case "c1exit": setScene("c1exit", {}); break;
    case "c1end5":
      ["meter", "log", "bill", "residue", "drain", "sap"].forEach((id) => G.s1e.ev.add(id));
      ["d1", "d2", "d3", "d4"].forEach((k) => G.s1e.derived.add(k));
      Object.keys(G.s1e.flags).forEach((f) => { G.s1e.flags[f] = true; });
      C1E_PLACES.forEach((p) => G.s1e.intro.add(p));
      setScene("c1end5", {});
      break;
    case "ch1end":
      ["office:desk", "office:notice", "town:board", "town:stone", "town:well", "well:water", "well:nail", "town:post"].forEach((k) => G.s1.seen.add(k));
      ["office:freya", "town:otto", "town:hagen", "town:mata", "town:marg", "town:tim", "town:freya"].forEach((k) => G.s1.talked.add(k));
      Object.keys(G.s1.flags).forEach((f) => { G.s1.flags[f] = true; });
      G.s1.phase = "late";
      ["office", "town", "well"].forEach((p) => G.s1.intro.add(p));
      setScene("ch1end", {});
      break;
    case "battle": setScene("battle", { id: q.get("id") || "pack", retry: q.get("retry") === "1" }); break;
    case "ending":
      ["wild:wagon", "wild:pattern", "wild:terrain", "hollow:lamp", "guild:board", "guild:crystal"].forEach((k) => G.s0.seen.add(k));
      ["hollow:freya", "guild:freya", "guild:clerk"].forEach((k) => G.s0.talked.add(k));
      ["pack", "wolf"].forEach((id) => G.s0.cleared.add(id));
      G.flags.feigned = G.flags.lured = G.flags.purified = true;
      G.flags.freyaIntro = G.flags.resonance = G.flags.rescue = true;
      G.flags.hollowNight = G.flags.registered = G.flags.hooks = true;
      ["wild", "hollow", "guild"].forEach((p) => G.s0.intro.add(p));
      setScene("ending", {});
      break;
    default: setScene("prologue", {});
  }
  const ff = +(q.get("ff") || 0);
  for (let i = 0; i < ff && cur && cur.update; i++) cur.update(0.05);
}

async function boot() {
  cv = document.getElementById("game");
  ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  bindDrawContext(ctx);
  resize();
  window.addEventListener("resize", resize);
  await loadAssets();
  try {
    await document.fonts.load('12px "Fusion Pixel 12"', "艾尔德拉临界点纯白之间");
    await document.fonts.ready;
  } catch (e) {}
  bindInput();
  window.__G = G;
  window.__Snd = Snd;
  G.continueSaved = continueFromSave;   // 封面「继续上次」/ 暂停「回存档点」调用
  G.saveInfo = saveInfo;
  G.getOverlay = () => overlay;         // 测试 / 调试用
  G.history = getHistory;
  const q = new URLSearchParams(location.search);
  if (q.get("mute") === "1") Snd.setMuted(true);
  last = performance.now();
  requestAnimationFrame(frame);
  if (q.get("dev")) runDev(q);
  else { G.reset(); setScene("cover", {}); }
}

boot();
