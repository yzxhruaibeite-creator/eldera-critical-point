// 入口：画布整数缩放、输入分发、场景切换（淡入淡出）、开发参数
import { loadAssets } from "./assets.js";
import { G, EGG_IDS } from "./state.js";
import { Snd } from "./audio.js";
import { W, H, FONT, txt, useFont, rgba, box } from "./ui.js";
import { Prologue } from "./prologue.js";
import { Landing } from "./landing.js";
import { Rooftop } from "./rooftop.js";
import { Office } from "./office.js";
import { Tower } from "./tower.js";
import { Journal } from "./journal.js";
import { Ending } from "./ending.js";
import { Battle } from "./battle.js";
import { Confront } from "./confront.js";
import { Vault } from "./vault.js";
import { City } from "./city.js";
import { Alley } from "./alley.js";
import { Chapter2, After } from "./chapter2.js";
import { AFF, TOWER_RESULTS } from "./data.js";
import { VAULT_RESULTS, NOTES, DERIVE_ALL } from "./story.js";
import { CH2 } from "./story2.js";

const scenes = {
  prologue: Prologue, landing: Landing, rooftop: Rooftop,
  office: Office, tower: Tower, journal: Journal, ending: Ending,
  battle: Battle, confront: Confront, vault: Vault, city: City, alley: Alley,
  ch2: Chapter2, after: After,
};
let cv, ctx, cur = null, pending = null, fade = 0, last = 0;

function resize() {
  const s = Math.max(1, Math.min(Math.floor(window.innerWidth / W), Math.floor(window.innerHeight / H)));
  cv.style.width = W * s + "px";
  cv.style.height = H * s + "px";
}

function setScene(name, params) {
  cur = scenes[name];
  G.scene = name;
  G.cur = cur;
  if (cur && cur.enter) cur.enter(params || {});
}

function transition(name, params) {
  if (pending) return;
  pending = { name, params };
}
G.goto = transition;

const KEYMAP = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Enter: "enter", Space: "enter", KeyE: "e", Tab: "tab", Escape: "esc",
  KeyR: "r", KeyM: "m", KeyZ: "enter", KeyX: "esc", KeyN: "n",
  KeyQ: "q", Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4",
  KeyJ: "j", KeyK: "k", KeyL: "l", ShiftLeft: "shift", ShiftRight: "shift",
};

function bindInput() {
  window.addEventListener("keydown", (ev) => {
    Snd.unlock();
    const k = KEYMAP[ev.code];
    if (ev.code === "Tab" || ev.code === "Space" || ev.code.startsWith("Arrow")) ev.preventDefault();
    G.held.add(ev.code);
    if (k === "m") { Snd.toggleMute(); return; }
    if (ev.repeat) return;
    if (cur && cur.key) cur.key(k, ev);
  });
  window.addEventListener("keyup", (ev) => G.held.delete(ev.code));
  window.addEventListener("blur", () => G.held.clear());

  const toGame = (ev) => {
    const r = cv.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  };
  cv.addEventListener("pointermove", (ev) => {
    const p = toGame(ev);
    if (cur && cur.pointer) cur.pointer("move", p.x, p.y);
  });
  cv.addEventListener("pointerdown", (ev) => {
    Snd.unlock();
    const p = toGame(ev);
    if (cur && cur.pointer) cur.pointer(ev.button === 2 ? "right" : "down", p.x, p.y);
  });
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
  const x = Math.round(318 - w * k), y = 26;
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

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  if (pending) {
    fade = Math.min(1, fade + dt * 10);
    if (fade >= 1) {
      const p = pending;
      pending = null;
      setScene(p.name, p.params);
      fade = 1;
    }
  } else if (fade > 0) {
    fade = Math.max(0, fade - dt * 5.5);
  }

  if (cur && cur.update) cur.update(dt);
  if (G.toast) {
    G.toast.t += dt;
    if (G.toast.t >= G.toast.dur) G.toast = null;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#07060d";
  ctx.fillRect(0, 0, W, H);
  if (cur && cur.draw) cur.draw(ctx);
  drawToast();
  if (fade > 0.004) {
    ctx.fillStyle = `rgba(7,6,13,${fade})`;
    ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- 开发参数
// 开发参数：按当前亲和预置取证结果（与真实流程同一套取值逻辑）
function seedClues(str) {
  (str || "").split(",").filter(Boolean).forEach((id) => {
    const res = TOWER_RESULTS[id];
    if (!res) return;
    const a = AFF[G.chosen || 0];
    const out = (res.byAff && res.byAff[a.s]) || res.base;
    G.clues.set(id, { name: out.name, grade: out.grade, rec: out.rec });
  });
}

function seedDeep(str) {
  (str || "").split(",").filter(Boolean).forEach((id) => {
    const res = VAULT_RESULTS[id];
    if (res) G.deep.set(id, { name: res.name, grade: res.grade });
  });
}

function seedNotes(str) {
  (str || "").split(",").filter(Boolean).forEach((id) => { if (NOTES[id]) G.notes.add(id); });
  if (G.notes.has("ballad")) G.side.ballad = true;
}

// 推证：t1..t3（塔内）/ v1..v3（深室），或用 "tower"/"vault" 一次全推
function seedDerived(str) {
  (str || "").split(",").filter(Boolean).forEach((id) => {
    if (id === "tower" || id === "vault") DERIVE_ALL.filter((d) => d.key[0] === (id === "tower" ? "t" : "v")).forEach((d) => G.derived.add(d.key));
    else if (DERIVE_ALL.some((d) => d.key === id)) G.derived.add(id);
  });
}

function seedEggs(str) {
  (str || "").split(",").filter(Boolean).forEach((id) => { if (EGG_IDS.includes(id)) G.eggs.add(id); });
}

// 夜城支线与彩蛋种子：soup / charm / ballad / aque（答应）/ aqueDone（纸风车交还）/ catpets
function seedSide(q) {
  if (q.get("soup") === "1") { G.side.soupUsed = true; G.side.warm = true; }
  if (q.get("charm") === "1") G.side.charmGiven = true;
  if (q.get("ballad") === "1") G.side.ballad = true;
  if (q.get("aque") === "1") G.side.aqueAsked = true;
  if (q.get("aqueDone") === "1") { G.side.aqueAsked = true; G.side.pinwheel = true; G.side.aqueDone = true; }
  if (q.get("catpets") === "1") G.side.catPets = 3;
}

// 第二章进度种子：seen / talked 用 "archive:chart" 这类 key；cleared 用战斗 id
function seedCh2(q) {
  const place = q.get("place") || "archive";
  G.ch2.place = place;
  (q.get("seen") || "").split(",").filter(Boolean).forEach((k) => {
    G.ch2.seen.add(k); G.ch2.intro.add(k.split(":")[0]);
  });
  (q.get("talked") || "").split(",").filter(Boolean).forEach((k) => {
    G.ch2.talked.add(k); G.ch2.intro.add(k.split(":")[0]);
  });
  (q.get("cleared") || "").split(",").filter(Boolean).forEach((id) => G.ch2.cleared.add(id));
  if (q.get("intro") === "1") G.ch2.intro.delete(place);
  else G.ch2.intro.add(place);
}

function runDev(q) {
  const dev = q.get("dev");
  G.dev = true;
  const aff = +(q.get("aff") ?? 0);
  const frags = (q.get("frags") || "").split(",").filter(Boolean);
  const found = (q.get("found") || "").split(",").filter(Boolean);
  switch (dev) {
    case "title": setScene("prologue", { phase: "title" }); break;
    case "talk": setScene("prologue", { phase: "talk", page: +(q.get("page") || 0) }); break;
    case "select": setScene("prologue", { phase: "select", mote: +(q.get("mote") || 0) }); break;
    case "confirm": setScene("prologue", { phase: "confirm", mote: +(q.get("mote") || 0) }); break;
    case "chosen": setScene("prologue", { phase: "chosen", mote: +(q.get("mote") || 0) }); break;
    case "land": G.chosen = aff; setScene("landing", { aff }); break;
    case "roof":
      G.chosen = aff; frags.forEach((f) => G.frags.add(f)); found.forEach((f) => G.found.add(f));
      G.flags.star = q.get("star") === "1";
      setScene("rooftop", { near: q.get("near") || null, dialog: q.get("dialog") === "1", keep: false });
      break;
    case "journal":
      G.chosen = aff;
      (frags.length ? frags : ["jia", "bing", "ding", "wu"]).forEach((f) => G.frags.add(f));
      found.forEach((f) => G.found.add(f));
      seedNotes(q.get("notes") || "");
      seedDerived(q.get("derived") || "");
      seedEggs(q.get("eggs") || "");
      seedClues(q.get("clues") || "");
      if (q.get("deep")) seedDeep(q.get("deep"));
      seedSide(q);
      G.flags.star = q.get("star") === "1";
      G.flags.filed = q.get("filed") === "1";
      if (q.get("solved") === "1") G.flags.solved = true;
      setScene("journal", {
        sel: q.get("sel") || "", mode: q.get("mode") || "browse",
        tab: q.get("tab") || null, vol: q.get("vol") || null, note: q.get("note") || null,
      });
      break;
    case "office":
      G.chosen = aff; frags.forEach((f) => G.frags.add(f)); found.forEach((f) => G.found.add(f));
      G.flags.solved = q.get("solved") !== "0";
      G.flags.commission = q.get("commission") === "1";
      G.flags.cat = q.get("cat") === "1";
      G.flags.star = q.get("star") === "1";
      seedClues(q.get("clues"));
      setScene("office", { near: q.get("near") || null, dialog: q.get("dialog") === "1" });
      break;
    case "tower":
      G.chosen = aff;
      G.flags.solved = true;
      G.flags.commission = true;
      G.flags.towerIntro = q.get("intro") === "1";
      seedClues(q.get("clues"));
      setScene("tower", { near: q.get("near") || null, dialog: q.get("dialog") === "1" });
      break;
    case "battle":
      G.chosen = aff;
      G.flags.solved = true; G.flags.commission = true;
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      if (q.get("deep") !== "0") seedDeep(q.get("deep") || "desk,lamps,wall,door");
      seedNotes(q.get("notes") || "");
      seedDerived(q.get("derived") || "");
      seedEggs(q.get("eggs") || "");
      seedSide(q);
      if (q.get("charm") === "1") G.side.charmGiven = true;
      if (q.get("warm") === "1") { G.side.soupUsed = true; G.side.warm = true; }
      if (q.get("perfect") === "1") G.flags.perfectNext = true;
      G.night = +(q.get("hour") || 3);
      setScene("battle", { id: q.get("id") || "spore", retry: q.get("retry") === "1" });
      break;
    case "confront": {
      G.chosen = aff;
      G.flags.solved = true; G.flags.commission = true;
      const cid = q.get("id") || "warden";
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      if (cid === "lantern") seedDeep(q.get("deep") || "desk,lamps,wall,door");
      else seedDeep(q.get("deep") || "");
      seedDerived(q.get("derived") || "");
      seedNotes(q.get("notes") || "ballad");
      seedSide(q);
      G.night = +(q.get("hour") || 2);
      setScene("confront", { id: cid });
      break;
    }
    case "alley":
      G.chosen = aff;
      G.flags.solved = true; G.flags.commission = true;
      G.flags.cityIntro = true;
      G.flags.alleyIntro = q.get("intro") === "1";
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      seedNotes(q.get("notes") || "");
      seedDerived(q.get("derived") || "");
      seedEggs(q.get("eggs") || "");
      G.night = +(q.get("hour") || 2);
      if (q.get("aqueDone") === "1") { G.side.aqueAsked = true; G.side.pinwheel = true; G.side.aqueDone = true; }
      else if (q.get("aque") === "1") G.side.aqueAsked = true;
      if (q.get("pinwheel") === "1") { G.side.aqueAsked = true; G.side.pinwheel = true; }
      setScene("alley", { near: q.get("near") || null });
      break;
    case "city":
      G.chosen = aff;
      G.flags.solved = true; G.flags.commission = true;
      G.flags.cityIntro = q.get("intro") === "1";
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      seedDerived(q.get("derived") || "");
      seedEggs(q.get("eggs") || "");
      G.night = +(q.get("hour") || 1);
      seedNotes(q.get("notes") || "");
      seedSide(q);
      setScene("city", { near: q.get("near") || null });
      break;
    case "vault":
      G.chosen = aff;
      G.flags.solved = true; G.flags.commission = true;
      G.flags.bellSeen = true; G.flags.vaultOpen = true; G.flags.towerIntro = true;
      G.flags.vaultIntro = q.get("intro") === "1";
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      seedDeep(q.get("deep"));
      seedNotes(q.get("notes") || "");
      G.night = +(q.get("hour") || 3);
      setScene("vault", { near: q.get("near") || null, keep: false });
      break;
    case "end":
      G.chosen = aff;
      ["jia", "bing", "ding", "wu"].forEach((f) => G.frags.add(f));
      ["p1", "p2", "p3"].forEach((f) => G.found.add(f));
      if (q.get("p4") === "1") G.found.add("p4");
      G.flags.star = q.get("star") !== "0";
      G.flags.filed = true; G.flags.chapterDone = true; G.flags.bossDone = true;
      G.flags.vaultOpen = true;
      seedClues(q.get("clues") === "0" ? "" : (q.get("clues") || "plinth,room,bell,grate"));
      seedDeep(q.get("deep") === "0" ? "" : (q.get("deep") || "desk,lamps,wall,door"));
      if (q.get("battles") !== "0") G.ch1.battles = ["spore", "lantern", "boss"];
      G.ch1.duizheng = +(q.get("dz") || 2);
      G.ch1.perfect = +(q.get("perfect") ?? 2);
      G.ch1.confronts = +(q.get("cf") ?? 2);
      G.ch1.downs = +(q.get("downs") || 0);
      if (q.get("notes") !== "0") seedNotes(q.get("notes") || "soup,ballad,poster,well,cat,tale");
      seedDerived(q.get("derived") ?? "t1,t2,v1");
      seedEggs(q.get("eggs") ?? "coin,wallmarks");
      if (q.get("side") !== "0") {
        G.side.soupUsed = true; G.side.charmGiven = true; G.side.ballad = G.notes.has("ballad");
        if (q.get("aqueDone") !== "0") { G.side.aqueAsked = true; G.side.pinwheel = true; G.side.aqueDone = true; }
      }
      G.night = +(q.get("hour") || 5);
      setScene("ending", {});
      break;
    // ---- v0.6 第二章：六处场景 / 战后过渡 / 第二章结局卡
    case "ch2":
      G.chosen = aff;
      G.flags.solved = true; G.flags.commission = true;
      G.flags.bossDone = true; G.flags.filed = true; G.flags.chapterDone = true;
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      if (q.get("deep") !== "0") seedDeep(q.get("deep") || "desk,lamps,wall,door");
      seedNotes(q.get("notes") || "");
      seedDerived(q.get("derived") || "");
      seedEggs(q.get("eggs") || "");
      seedSide(q);
      if (q.get("battles") !== "0") G.ch1.battles = ["spore", "lantern", "boss"];
      G.ch1.duizheng = +(q.get("dz") || 2);
      G.ch1.perfect = +(q.get("perfect") ?? 2);
      G.ch1.confronts = +(q.get("cf") ?? 2);
      G.ch1.downs = +(q.get("downs") || 0);
      G.night = +(q.get("hour") || 5);
      seedCh2(q);
      setScene("ch2", { place: q.get("place") || "archive", near: q.get("near") || null, fromBattle: q.get("from") || null, noIntro: q.get("intro") !== "1" });
      break;
    case "after":
      G.chosen = aff;
      seedCh2(q);
      setScene("after", { scene: q.get("scene") || "archive", fromBattle: q.get("from") || "nether" });
      break;
    case "ending2":
      G.chosen = aff;
      ["jia", "bing", "ding", "wu"].forEach((f) => G.frags.add(f));
      ["p1", "p2", "p3"].forEach((f) => G.found.add(f));
      G.flags.star = true; G.flags.filed = true; G.flags.chapterDone = true; G.flags.bossDone = true; G.flags.vaultOpen = true;
      seedClues(q.get("clues") || "plinth,room,bell,grate");
      seedDeep(q.get("deep") || "desk,lamps,wall,door");
      seedNotes(q.get("notes") || "soup,ballad,poster,well,cat,tale");
      seedDerived(q.get("derived") || "t1,t2,t3,v1,v2,v3");
      seedEggs(q.get("eggs") || "coin,wallmarks,catpet,cameo");
      seedSide(q);
      G.side.soupUsed = true; G.side.charmGiven = true; G.side.ballad = true; G.side.aqueAsked = true; G.side.pinwheel = true; G.side.aqueDone = true;
      G.ch1.battles = ["spore", "lantern", "boss", "nether", "rift", "walker", "tendril", "sentinel", "labyrinth"];
      G.ch1.duizheng = +(q.get("dz") || 2);
      G.ch1.perfect = +(q.get("perfect") ?? 2);
      G.ch1.confronts = +(q.get("cf") ?? 2);
      G.ch1.downs = +(q.get("downs") || 0);
      G.night = 5;
      G.ch2.place = "gate";
      Object.keys(CH2.look).forEach((k) => G.ch2.seen.add(k));
      Object.keys(CH2.talk).forEach((k) => G.ch2.talked.add(k));
      ["archive", "market", "mist", "shroom", "labyrinth", "gate"].forEach((p) => G.ch2.intro.add(p));
      ["nether", "rift", "walker", "tendril", "sentinel", "labyrinth"].forEach((id) => G.ch2.cleared.add(id));
      setScene("ending", { ch2: true, aff });
      break;
    default: setScene("prologue", {});
  }
  // 截图/调试用：把场景时间快进 n 个 50ms 步
  const ff = +(q.get("ff") || 0);
  for (let i = 0; i < ff && cur && cur.update; i++) cur.update(0.05);
}

async function boot() {
  cv = document.getElementById("game");
  ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  resize();
  window.addEventListener("resize", resize);
  await loadAssets();
  try {
    await document.fonts.load('12px "Fusion Pixel 12"', "艾尔德拉临界点纯白之间");
    await document.fonts.ready;
  } catch (e) {}
  bindInput();
  window.__G = G; // 便于自动化冒烟测试
  const q = new URLSearchParams(location.search);
  if (q.get("mute") === "1") Snd.setMuted(true);
  last = performance.now();
  requestAnimationFrame(frame);
  if (q.get("dev")) runDev(q);
  else { G.reset(); setScene("prologue", {}); }
}

boot();
