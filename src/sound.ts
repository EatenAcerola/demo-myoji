// 効果音。すべて WebAudio の合成で、「キラリン」系の鉄琴・ベルの音色にそろえている。
// 音量は TRIM（効果音ごとの倍率）でそろえる。測り直しは measureSfx()（下のほう）。

let ctx: BaseAudioContext | null = null;
let master: GainNode | null = null;
let verb: ConvolverNode | null = null;
/** いま鳴らしている効果音の出口（音量補正込み） */
let out: AudioNode | null = null;
let wetOut: AudioNode | null = null;
/** 発音時刻のずらし（計測でドラムロールを再現するため） */
let tOff = 0;
let muted = false;

/** 全体の音量 */
const MASTER = 0.8;

/**
 * そろえる目標の音量（dBFS、聴感補正つき・400ms 窓の最大 RMS）。
 * 何度も鳴る操作音は小さめ、当たりの音は少しだけ大きめ。差は最大 7dB に収める。
 */
export const TARGET_DB: Record<string, number> = {
  tap: -29, flip: -29, drop: -27, charge: -28, roll: -29, tear: -27,
  promote: -25, announce: -24, cymbal: -26, boom: -24, levelup: -24,
  revealN: -25, revealR: -24.5, revealSR: -24, revealSSR: -22.5, revealLR: -22,
};

/** 効果音ごとの音量の倍率。measureSfx() の suggested をそのまま写す */
const TRIM: Record<string, number> = {
  tap: 2.822, flip: 1.812, drop: 0.992, charge: 0.658, promote: 0.586, announce: 0.543, cymbal: 0.48, tear: 0.972, boom: 0.469, levelup: 0.523, revealN: 0.653, revealR: 0.542, revealSR: 0.512, revealSSR: 0.472, revealLR: 0.4, roll: 0.568,
};

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.02);
}

function setup(a: BaseAudioContext, measuring = false) {
  ctx = a;
  master = a.createGain();
  master.gain.value = measuring ? 1 : muted ? 0 : MASTER;
  // 重なったときのピークだけ抑える
  const comp = a.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 6;
  comp.ratio.value = 6;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  master.connect(comp);
  if (measuring) {
    // 聴感補正の近似（低音を下げ、耳につく高域を少し上げる）
    const hp = a.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 100;
    const sh = a.createBiquadFilter();
    sh.type = 'highshelf';
    sh.frequency.value = 2000;
    sh.gain.value = 4;
    comp.connect(hp).connect(sh).connect(a.destination);
  } else comp.connect(a.destination);
  verb = a.createConvolver();
  verb.buffer = impulse(a, 1.8);
  const wet = a.createGain();
  wet.gain.value = 0.25;
  verb.connect(wet).connect(master);
}

function ac(): BaseAudioContext | null {
  try {
    if (!ctx) setup(new (window.AudioContext || (window as any).webkitAudioContext)());
    if (typeof AudioContext !== 'undefined' && ctx instanceof AudioContext && ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function impulse(a: BaseAudioContext, sec: number) {
  const len = Math.floor(a.sampleRate * sec);
  const buf = a.createBuffer(2, len, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return buf;
}

/** 効果音1つぶんの出口を作って fn を実行する（その中で鳴らした音に TRIM がかかる） */
function bus(name: string, fn: () => void) {
  const a = ac();
  if (!a || !master || !verb) return;
  const trim = TRIM[name] ?? 1;
  const d = a.createGain();
  d.gain.value = trim;
  d.connect(master);
  const w = a.createGain();
  w.gain.value = trim;
  w.connect(verb);
  out = d;
  wetOut = w;
  try {
    fn();
  } finally {
    out = null;
    wetOut = null;
  }
}

// ───── 音色 ─────

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number, wet = true) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + tOff + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out ?? master);
  if (wet && verb) g.connect(wetOut ?? verb);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** ヨナ抜き（ド・レ・ミ・ソ・ラ）の i 番目。0 = C5 */
function pn(i: number) {
  const step = [0, 2, 4, 7, 9][((i % 5) + 5) % 5];
  return 523.25 * 2 ** ((12 * Math.floor(i / 5) + step) / 12);
}

/** 鉄琴の1音。打鍵の「チン」と、すぐ消える倍音を重ねる */
function chime(freq: number, start: number, dur = 0.9, gain = 0.1) {
  tone(freq, start, dur, 'sine', gain);
  tone(freq * 2, start, dur * 0.45, 'sine', gain * 0.3);
  tone(freq * 3, start, dur * 0.2, 'sine', gain * 0.1);
  tone(freq * 4, start, 0.05, 'triangle', gain * 0.15);
}

/** 「リン」：高音の粒が駆け上がるきらめき */
function glint(start: number, n: number, from: number, gain = 0.04, step = 0.032) {
  const top = 18; // E8 より上は耳に痛いので折り返す
  const lo = Math.min(from, top - 3);
  for (let i = 0; i < n; i++) {
    const f = pn(lo + (i % (top - lo)));
    tone(f, start + i * step, 0.4, 'sine', gain);
    tone(f * 2, start + i * step, 0.1, 'sine', gain * 0.25);
  }
}

/** 「キラ」と上がって「リン」ときらめく。notes が多いほど豪華 */
function kirarin(base: number, notes: number, gain = 0.1, start = 0, spacing = 0.075) {
  for (let i = 0; i < notes; i++) chime(pn(base + i * 2), start + i * spacing, 0.9, gain);
  glint(start + notes * spacing, notes + 4, base + notes * 2, gain * 0.45);
}

/** 同時に鳴らす和音（ドミソ系） */
function chord(steps: number[], start: number, dur: number, gain: number) {
  for (const s of steps) chime(pn(s), start, dur, gain);
}

// ───── 効果音の中身 ─────
// gain は音色の中のバランスだけを決める。効果音どうしの音量は TRIM でそろえる

const play = {
  tap() {
    chime(pn(7), 0, 0.25, 0.1);
  },
  flip() {
    chime(pn(8), 0, 0.22, 0.1);
    chime(pn(10), 0.03, 0.22, 0.07);
  },
  drop() {
    chime(pn(3), 0, 0.45, 0.1);
    chime(pn(5), 0.06, 0.55, 0.1);
  },
  charge(level: number) {
    glint(0, 5 + level, 3 + level * 2, 0.05, 0.07);
  },
  promote(level: number) {
    kirarin(2 + Math.min(level, 4) * 2, 2, 0.1, 0, 0.06);
  },
  announce() {
    kirarin(5, 3, 0.1);
    glint(0.5, 8, 10, 0.035);
  },
  roll(i: number) {
    // ドラムの代わりに鉄琴のトレモロ。だんだん強く
    chime(pn(5 + (i % 2) * 2), 0, 0.15, 0.04 + Math.min(i * 0.003, 0.06));
  },
  cymbal() {
    // しゃらーん
    for (let i = 0; i < 14; i++) chime(pn(10 + Math.floor(Math.random() * 8)), i * 0.02, 0.7, 0.035);
  },
  tear() {
    [5, 7, 9].forEach((s, i) => chime(pn(s), i * 0.03, 0.4, 0.09));
  },
  boom() {
    // LR 前の暗転。深い鐘
    tone(65.4, 0, 1.6, 'sine', 0.3, false);
    chime(130.8, 0, 2.2, 0.12);
    chime(196, 0.02, 2.0, 0.08);
  },
  revealN() {
    kirarin(3, 2, 0.1);
  },
  revealR() {
    kirarin(3, 3, 0.1);
  },
  revealSR() {
    kirarin(2, 4, 0.1, 0, 0.07);
    glint(0.55, 6, 12, 0.03);
  },
  revealSSR() {
    for (let i = 0; i < 6; i++) chime(pn(i * 2), i * 0.065, 1.1, 0.09);
    chord([5, 7, 8], 0.42, 1.8, 0.07);
    glint(0.42, 10, 10, 0.04);
    glint(0.9, 10, 12, 0.03);
  },
  revealLR() {
    for (let i = 0; i < 10; i++) chime(pn(i * 2 - 5), i * 0.06, 1.2, 0.08);
    tone(65.4, 0.6, 2.4, 'sine', 0.18, false);
    chord([0, 2, 3, 5, 10], 0.6, 2.4, 0.06);
    glint(0.6, 12, 8, 0.04);
    glint(1.0, 12, 11, 0.035);
    glint(1.4, 12, 13, 0.03);
  },
  levelup() {
    kirarin(2, 4, 0.1, 0, 0.08);
  },
};

let rollTimer = 0;

export const sfx = {
  /** 初回のタップで AudioContext を起こす（iOS はユーザー操作が必要） */
  unlock() {
    ac();
  },
  tap: () => bus('tap', play.tap),
  flip: () => bus('flip', play.flip),
  drop: () => bus('drop', play.drop),
  charge: (level: number) => bus('charge', () => play.charge(level)),
  promote: (level: number) => bus('promote', () => play.promote(level)),
  announce: () => bus('announce', play.announce),
  rollStart() {
    sfx.rollStop();
    let i = 0;
    rollTimer = window.setInterval(() => bus('roll', () => play.roll(i++)), 70);
  },
  rollStop(withCymbal = false) {
    clearInterval(rollTimer);
    if (withCymbal) bus('cymbal', play.cymbal);
  },
  tear: () => bus('tear', play.tear),
  boom: () => bus('boom', play.boom),
  reveal(r: string) {
    const name = 'reveal' + r;
    const fn = (play as Record<string, unknown>)[name] as (() => void) | undefined;
    bus(name, fn ?? play.revealN);
  },
  levelup: () => bus('levelup', play.levelup),
};

// ───── 音量の計測（開発用） ─────

/**
 * 各効果音をオフラインで描画して、聴感補正した音量（400ms 窓の最大 RMS）とピークを測る。
 * suggested は TARGET_DB にそろえるための TRIM。開発サーバーのコンソールで
 * `(await import('/src/sound.ts')).measureSfx()` と打つと表で見られる。
 */
export async function measureSfx() {
  const cases: Record<string, () => void> = {
    tap: play.tap, flip: play.flip, drop: play.drop, charge: () => play.charge(2),
    promote: () => play.promote(2), announce: play.announce, cymbal: play.cymbal, tear: play.tear,
    boom: play.boom, levelup: play.levelup, revealN: play.revealN, revealR: play.revealR,
    revealSR: play.revealSR, revealSSR: play.revealSSR, revealLR: play.revealLR,
    roll: () => {
      for (let i = 0; i < 30; i++) {
        tOff = i * 0.07;
        play.roll(i);
      }
      tOff = 0;
    },
  };
  const saved = { ctx, master, verb };
  const result: Record<string, { db: number; peak: number; suggested: number }> = {};
  for (const [name, fn] of Object.entries(cases)) {
    const sr = 44100;
    const off = new OfflineAudioContext(2, sr * 4, sr);
    setup(off, true);
    bus(name, fn);
    const buf = await off.startRendering();
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    const win = Math.floor(sr * 0.4);
    const hop = Math.floor(sr * 0.05);
    let best = 0;
    let peak = 0;
    for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    for (let st = 0; st + win <= L.length; st += hop) {
      let sum = 0;
      for (let i = st; i < st + win; i++) sum += (L[i] * L[i] + R[i] * R[i]) / 2;
      best = Math.max(best, sum / win);
    }
    const db = 10 * Math.log10(best + 1e-12);
    const suggested = (TRIM[name] ?? 1) * 10 ** (((TARGET_DB[name] ?? -25) - db) / 20);
    result[name] = { db: +db.toFixed(1), peak: +(20 * Math.log10(peak + 1e-12)).toFixed(1), suggested: +suggested.toFixed(3) };
  }
  ctx = saved.ctx;
  master = saved.master;
  verb = saved.verb;
  return result;
}
