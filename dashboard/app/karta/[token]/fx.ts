// Zvuky a konfety jako v Jarinových Misích: jemné cinknutí → zvonky → gong.
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let wetIn: GainNode | null = null;

function audio(): AudioContext | null {
  try {
    if (!ac) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 8;
      master = ac.createGain();
      master.gain.value = 0.9;
      master.connect(comp);
      comp.connect(ac.destination);
      const rv = ac.createConvolver();
      const len = Math.floor(ac.sampleRate * 3);
      const b = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      rv.buffer = b;
      wetIn = ac.createGain();
      wetIn.gain.value = 0.3;
      wetIn.connect(rv);
      rv.connect(master);
    }
    if (ac.state !== "running") void ac.resume();
  } catch {
    ac = null;
  }
  return ac;
}

/** iPhone pustí zvuk jen po dotyku — odemknout hned při stisku prstu. */
export function unlockAudio() {
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== "playback") nav.audioSession.type = "playback";
  } catch {}
  const a = audio();
  if (!a) return;
  try {
    const s = a.createBufferSource();
    s.buffer = a.createBuffer(1, 1, 22050);
    s.connect(a.destination);
    s.start(0);
  } catch {}
}

function tone(f: number, t: number, d: number, vol: number, wet: number, att = 0.005) {
  const a = audio();
  if (!a || !master) return;
  const at = a.currentTime + 0.02 + t;
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.value = f;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + att);
  g.gain.exponentialRampToValueAtTime(0.0005, at + d);
  o.connect(g);
  g.connect(master);
  if (wet && wetIn) {
    const w = a.createGain();
    w.gain.value = wet;
    g.connect(w);
    w.connect(wetIn);
  }
  o.start(at);
  o.stop(at + d + 0.05);
}
const BELL: [number, number][] = [[0.5, 0.25], [1, 1], [1.19, 0.45], [1.5, 0.3], [2, 0.4], [2.52, 0.18], [3.01, 0.12], [4.17, 0.06]];
function bell(f: number, t: number, d: number, vol: number, wet = 0.35) {
  BELL.forEach(([r, a]) => f * r < 16000 && tone(f * r, t, d / Math.pow(r, 0.5), vol * a, wet));
}
function gong(t: number, vol: number) {
  const f = 73.4;
  [[1, 1, 6], [1.52, 0.5, 5], [2.03, 0.45, 4.5], [2.74, 0.3, 3.8], [3.61, 0.22, 3], [4.95, 0.12, 2.4]].forEach(([r, a, d]) => tone(f * r, t, d, vol * a, 0.5, 0.06));
}

export function chime(level: 1 | 2 | 3 | 4) {
  try {
    if (level === 1) bell(2093, 0, 0.7, 0.05, 0.25);
    else if (level === 2) {
      bell(1568, 0, 1.2, 0.07);
      bell(2093, 0.11, 1.4, 0.06);
    } else if (level === 3) [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, i * 0.14, 2, 0.07));
    else {
      gong(0, 0.32);
      [784, 659, 523, 392, 523, 659, 784, 1047].forEach((f, i) => bell(f, 0.5 + i * 0.32, 3.2, 0.08, 0.45));
    }
  } catch {}
}

export function undoSound() {
  tone(440, 0, 0.2, 0.12, 0.15, 0.02);
  tone(349, 0.08, 0.25, 0.1, 0.15, 0.02);
}

type P = { x: number; y: number; vx: number; vy: number; s: number; c: string; h: boolean; l: number };
let parts: P[] = [];
let raf = 0;
export function burst(canvas: HTMLCanvasElement | null, n: number, hearts = false) {
  if (!canvas) return;
  const cx = canvas.getContext("2d");
  if (!cx) return;
  const W = (canvas.width = innerWidth);
  const H = (canvas.height = innerHeight);
  const cols = ["#d7263d", "#1f9d55", "#f5b700", "#1f6feb", "#ff8fa3"];
  for (let i = 0; i < n; i++)
    parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.6, y: H * 0.35, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 10 - 3, s: hearts ? 14 + Math.random() * 12 : 6 + Math.random() * 6, c: cols[i % 5], h: hearts && Math.random() < 0.6, l: 120 });
  if (raf) return;
  const step = () => {
    cx.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter((p) => p.l-- > 0);
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.3;
      cx.fillStyle = p.c;
      if (p.h) {
        cx.font = `${p.s}px serif`;
        cx.fillText("★", p.x, p.y);
      } else cx.fillRect(p.x, p.y, p.s, p.s * 0.6);
    }
    raf = parts.length ? requestAnimationFrame(step) : 0;
    if (!raf) cx.clearRect(0, 0, canvas.width, canvas.height);
  };
  raf = requestAnimationFrame(step);
}
