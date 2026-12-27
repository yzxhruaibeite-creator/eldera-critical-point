// 极简 WebAudio 芯片音效与配乐（无外部音频文件）

let ac = null;
let master = null;
let noiseBuf = null;
// 静音偏好落 localStorage（v0.17）：刷新/重开后保持 M 键切换的结果
const MUTE_KEY = "eldera.mute.v1";
function readMuted() {
  try { return localStorage.getItem(MUTE_KEY) === "1"; } catch (e) { return false; }
}
function writeMuted(v) {
  try { localStorage.setItem(MUTE_KEY, v ? "1" : "0"); } catch (e) {}
}
let muted = readMuted();

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

function ensure() {
  if (muted) return null;
  try {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.6;
      master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  } catch (e) {
    return null;
  }
}

function tone(freq, dur, type = "triangle", vol = 0.05, when = 0, slideTo = null) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, freq), t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.03);
}

function noise(dur, vol = 0.05, when = 0, freq = 1200, q = 0.8) {
  const c = ensure();
  if (!c) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + when;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

// ---------------- 环境：纯白之间的低频嗡鸣 ----------------
let pad = null;
function ambient(on) {
  if (on) {
    const c = ensure();
    if (!c || pad) return;
    const g = c.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(0.05, c.currentTime, 1.2);
    g.connect(master);
    const nodes = [];
    [[65.4, "sine", 0.9], [98.0, "sine", 0.55], [130.8, "triangle", 0.28]].forEach(([f, type, v]) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = type;
      o.frequency.value = f;
      og.gain.value = v;
      // 缓慢呼吸
      const lfo = c.createOscillator();
      const lg = c.createGain();
      lfo.frequency.value = 0.08 + Math.random() * 0.05;
      lg.gain.value = v * 0.35;
      lfo.connect(lg);
      lg.connect(og.gain);
      o.connect(og);
      og.connect(g);
      o.start();
      lfo.start();
      nodes.push(o, lfo);
    });
    pad = { g, nodes };
  } else if (pad) {
    const p = pad;
    pad = null;
    try {
      p.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.3);
      setTimeout(() => p.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }), 900);
    } catch (e) {}
  }
}

// ---------------- 配乐：每个场景一小段 ----------------
const TUNES = {
  roof: {
    step: 0.34,
    mel: [74, 0, 0, 69, 0, 0, 72, 0, 69, 0, 0, 67, 0, 0, 0, 0,
          74, 0, 0, 72, 0, 0, 69, 0, 67, 0, 0, 65, 0, 0, 67, 0],
    bass: { 0: 50, 8: 45, 16: 50, 24: 48 },
    melDur: 0.32, melVol: 0.032, bassDur: 1.05,
  },
  office: {
    step: 0.38,
    mel: [69, 0, 0, 0, 72, 0, 69, 0, 67, 0, 0, 0, 65, 0, 0, 0,
          69, 0, 0, 0, 72, 0, 74, 0, 72, 0, 69, 0, 67, 0, 0, 0],
    bass: { 0: 50, 8: 45, 16: 48, 24: 43 },
    melDur: 0.4, melVol: 0.022, bassDur: 0.95,
  },
  tower: {
    step: 0.52,
    mel: [0, 0, 0, 0, 0, 0, 0, 0, 62, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 57, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bass: { 0: 38, 16: 36 },
    melDur: 1.9, melVol: 0.05, bassDur: 2.6, bell: true,
  },
  vault: {
    step: 0.6,
    mel: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 62, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 0, 0, 0, 0, 57, 0, 0, 0, 0, 0, 0, 0],
    bass: { 0: 33, 32: 31 },
    melDur: 2.4, melVol: 0.04, bassDur: 3.4, bell: true,
  },
  cover: {
    step: 0.42,
    mel: [62, 0, 0, 0, 69, 0, 0, 0, 66, 0, 0, 0, 64, 0, 0, 0,
          62, 0, 0, 0, 69, 0, 0, 0, 71, 0, 0, 0, 69, 0, 0, 0,
          65, 0, 0, 0, 72, 0, 0, 0, 69, 0, 0, 0, 67, 0, 0, 0,
          66, 0, 0, 0, 69, 0, 0, 0, 74, 0, 0, 0, 69, 0, 0, 0],
    bass: { 0: 38, 8: 45, 16: 38, 24: 43, 32: 41, 40: 48, 48: 43, 56: 45, 60: 38 },
    melDur: 1.5, melVol: 0.034, bassDur: 2.0, bassVol: 0.08, bell: true,
  },
  battle: {
    step: 0.17,
    mel: [62, 0, 69, 0, 74, 0, 69, 0, 60, 0, 67, 0, 72, 0, 67, 0,
          62, 0, 69, 0, 74, 0, 76, 0, 74, 0, 72, 0, 69, 0, 67, 0,
          65, 0, 72, 0, 77, 0, 72, 0, 64, 0, 71, 0, 76, 0, 71, 0,
          62, 0, 69, 0, 74, 0, 0, 0, 72, 0, 69, 0, 67, 0, 0, 0],
    bass: { 0: 38, 8: 38, 16: 36, 24: 36, 32: 41, 40: 41, 48: 40, 56: 45 },
    melDur: 0.14, melVol: 0.03, bassDur: 0.22, bassVol: 0.06, drum: true,
  },
  boss: {
    step: 0.155,
    mel: [50, 50, 0, 53, 0, 50, 0, 48, 50, 0, 55, 0, 53, 0, 50, 0,
          50, 50, 0, 53, 0, 55, 0, 57, 55, 0, 53, 0, 50, 0, 48, 0,
          58, 0, 57, 0, 55, 0, 53, 0, 55, 0, 53, 0, 50, 0, 48, 0,
          50, 0, 53, 0, 55, 0, 57, 0, 62, 0, 0, 0, 57, 0, 0, 0],
    bass: { 0: 33, 4: 33, 8: 33, 12: 31, 16: 33, 20: 33, 24: 30, 28: 31, 32: 29, 40: 31, 48: 33, 56: 36 },
    melDur: 0.13, melVol: 0.035, bassDur: 0.26, bassVol: 0.085, drum: true, drumFast: true,
  },
};
let seq = null;

function stopSeq() {
  if (seq) {
    clearInterval(seq.timer);
    seq = null;
  }
}

function startSeq(kind) {
  stopSeq();
  const c = ensure();
  const tune = TUNES[kind];
  if (!c || !tune) return;
  const s = { step: 0, next: c.currentTime + 0.15, timer: null };
  seq = s;
  s.timer = setInterval(() => {
    if (!seq || seq !== s) return;
    try {
      while (s.next < ac.currentTime + 0.25) {
        const i = s.step % tune.mel.length;
        const when = Math.max(0, s.next - ac.currentTime);
        const n = tune.mel[i];
        if (n) {
          if (tune.bell) {
            tone(midi(n), tune.melDur, "sine", tune.melVol, when);
            tone(midi(n) * 2.0, tune.melDur * 0.55, "sine", tune.melVol * 0.35, when + 0.004);
            tone(midi(n) * 2.76, tune.melDur * 0.32, "sine", tune.melVol * 0.18, when + 0.008);
          } else {
            tone(midi(n), tune.melDur, "triangle", tune.melVol, when);
            tone(midi(n), tune.melDur * 0.62, "sine", tune.melVol * 0.56, when);
          }
        }
        if (tune.bass[i] !== undefined) {
          tone(midi(tune.bass[i]), tune.bassDur, kind === "tower" || kind === "vault" ? "sine" : "triangle", tune.bassVol || (kind === "tower" || kind === "vault" ? 0.085 : 0.07), when);
        }
        if (tune.drum) {
          if (i % 4 === 0) { noise(0.05, 0.07, when, 160, 0.9); tone(midi(tune.bass[i] !== undefined ? tune.bass[i] : 38), 0.09, "sine", 0.09, when, 44); }
          if (i % 4 === 2 && (!tune.drumFast || (s.step % 8 === 2 || s.step % 8 === 6))) noise(0.03, 0.04, when, 3200, 0.7);
          if (tune.drumFast && i % 8 === 7) noise(0.04, 0.05, when, 900, 0.8);
        }
        s.step++;
        s.next += tune.step;
      }
    } catch (e) {}
  }, 90);
}

export const Snd = {
  tick() { tone(540 + Math.random() * 140, 0.022, "square", 0.014); },
  move() { tone(520, 0.045, "triangle", 0.045); },
  ok() { tone(660, 0.07, "triangle", 0.06); tone(990, 0.12, "triangle", 0.05, 0.06); },
  back() { tone(440, 0.06, "triangle", 0.045); tone(330, 0.1, "triangle", 0.04, 0.05); },
  open() { noise(0.16, 0.06, 0, 1800, 0.6); tone(392, 0.1, "triangle", 0.04); },
  close() { noise(0.12, 0.05, 0, 900, 0.7); },
  stamp() {
    tone(90, 0.16, "sine", 0.16, 0, 50);
    noise(0.07, 0.09, 0, 380, 0.9);
  },
  paper() { noise(0.1, 0.045, 0, 2600, 0.5); },
  star() {
    [88, 91, 95, 98].forEach((m, i) => tone(midi(m), 0.28, "sine", 0.035, i * 0.07));
  },
  pick(i) {
    const base = 60 + [0, 2, 3, 5, 7, 8, 10][i % 7] + (i >= 10 ? 0 : 0);
    [0, 4, 7, 12, 16].forEach((d, k) => tone(midi(base + d), 0.34, "triangle", 0.055, k * 0.065));
    noise(0.5, 0.035, 0.05, 2200, 0.4);
  },
  fail() { tone(180, 0.16, "sawtooth", 0.05, 0, 110); },
  // ---- 战斗 / 钟下室音效 ----
  slash() { noise(0.12, 0.09, 0, 2600, 0.7); tone(880, 0.09, "sawtooth", 0.035, 0, 220); },
  hit(heavy = false) {
    noise(heavy ? 0.2 : 0.11, heavy ? 0.13 : 0.09, 0, heavy ? 320 : 520, 0.9);
    tone(heavy ? 110 : 160, heavy ? 0.22 : 0.12, "square", heavy ? 0.07 : 0.05, 0, heavy ? 48 : 70);
  },
  hurt() { noise(0.14, 0.1, 0, 300, 0.8); tone(240, 0.18, "sawtooth", 0.06, 0.01, 90); },
  cast(freq = 520) {
    [0, 4, 7, 12].forEach((d, i) => tone(freq * Math.pow(2, d / 12), 0.2, "triangle", 0.04, i * 0.035));
    noise(0.24, 0.03, 0.02, 3200, 0.5);
  },
  heal() { [72, 76, 79, 84].forEach((m, i) => tone(midi(m), 0.26, "sine", 0.045, i * 0.055)); },
  ward() { tone(300, 0.18, "sine", 0.07, 0, 460); tone(600, 0.14, "triangle", 0.035, 0.05); },
  prove() { tone(1200, 0.05, "square", 0.03); tone(1600, 0.09, "square", 0.03, 0.05); noise(0.08, 0.04, 0, 4000, 0.6); },
  knock() { tone(92, 0.2, "sine", 0.18, 0, 56); noise(0.06, 0.07, 0, 340, 0.9); },
  bellHalf() {
    tone(196, 0.9, "sine", 0.09); tone(392, 0.5, "sine", 0.04, 0.004); tone(588, 0.22, "sine", 0.02, 0.008);
    tone(185, 1.4, "sine", 0.05, 0.5, 150);
  },
  bellFull() {
    tone(196, 2.2, "sine", 0.12); tone(392, 1.5, "sine", 0.06, 0.004); tone(588, 1.1, "sine", 0.035, 0.008); tone(784, 0.8, "sine", 0.02, 0.01);
    noise(0.5, 0.03, 0, 900, 0.4);
  },
  ring() { tone(70, 0.5, "sawtooth", 0.09, 0, 40); noise(0.3, 0.07, 0.02, 240, 0.8); tone(392, 0.4, "sine", 0.04, 0.05); },
  win() { [60, 64, 67, 72, 76, 79].forEach((m, i) => tone(midi(m), 0.34, "triangle", 0.06, i * 0.09)); [48, 55].forEach((m, i) => tone(midi(m), 0.7, "sine", 0.07, i * 0.1)); },
  lose() { [64, 60, 57, 52, 48].forEach((m, i) => tone(midi(m), 0.42, "triangle", 0.055, i * 0.16)); },
  ambient,
  cover(on) { if (on) startSeq("cover"); else stopSeq(); },
  roof(on) { if (on) startSeq("roof"); else stopSeq(); },
  office(on) { if (on) startSeq("office"); else stopSeq(); },
  tower(on) { if (on) startSeq("tower"); else stopSeq(); },
  vault(on) { if (on) startSeq("vault"); else stopSeq(); },
  battle(on) { if (on) startSeq("battle"); else stopSeq(); },
  boss(on) { if (on) startSeq("boss"); else stopSeq(); },
  stopBgm() { stopSeq(); },
  toggleMute() {
    muted = !muted;
    writeMuted(muted);
    if (ac && master) {
      master.gain.setTargetAtTime(muted ? 0.0001 : 0.6, ac.currentTime, 0.05);
    }
    return muted;
  },
  setMuted(v) {
    muted = !!v;
    writeMuted(muted);
    if (ac && master) master.gain.value = muted ? 0.0001 : 0.6;
  },
  isMuted() { return muted; },
  unlock() { ensure(); },
};
