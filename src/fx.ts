// 紙吹雪・金粉・桜のパーティクル（canvas 1枚を全画面に重ねる）

import type { Rarity } from './config';

interface P {
  x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number;
  life: number; max: number; color: string; shape: 'petal' | 'dot' | 'star' | 'paper';
}

const COLORS: Record<Rarity, string[]> = {
  N: ['#d9cfbd', '#b9a888'],
  R: ['#e2593b', '#f2a07b', '#ffffff'],
  SR: ['#cfd8e6', '#ffffff', '#8fb0d9', '#e8eef7'],
  SSR: ['#ffd76a', '#f5b82e', '#fff2c2', '#ffffff', '#e8a01a'],
  LR: ['#ff5d7a', '#ffb347', '#fff275', '#6dffb3', '#5fd1ff', '#b48bff', '#ffffff'],
};

const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let canvas: HTMLCanvasElement | null = null;
let ctx2: CanvasRenderingContext2D | null = null;
let parts: P[] = [];
let raf = 0;

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.id = 'fx';
  document.body.appendChild(canvas);
  ctx2 = canvas.getContext('2d');
  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas!.width = innerWidth * d;
    canvas!.height = innerHeight * d;
    ctx2!.setTransform(d, 0, 0, d, 0, 0);
  };
  resize();
  addEventListener('resize', resize);
}

export function burst(rarity: Rarity, x = innerWidth / 2, y = innerHeight / 2, scale = 1) {
  if (reduce) return;
  ensure();
  const n = Math.round({ N: 10, R: 24, SR: 50, SSR: 110, LR: 180 }[rarity] * scale);
  const cols = COLORS[rarity];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (2 + Math.random() * (rarity === 'LR' ? 11 : rarity === 'SSR' ? 9 : 6)) * (0.6 + scale * 0.4);
    const shapes: P['shape'][] = rarity === 'N' || rarity === 'R' ? ['dot', 'paper'] : ['petal', 'star', 'paper', 'dot'];
    parts.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 3,
      r: 3 + Math.random() * 5,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3,
      life: 0,
      max: 60 + Math.random() * 70,
      color: cols[(Math.random() * cols.length) | 0],
      shape: shapes[(Math.random() * shapes.length) | 0],
    });
  }
  if (!raf) loop();
}

/** 上から降る（SSR/LR の余韻） */
export function rain(rarity: Rarity, count = 80) {
  if (reduce) return;
  ensure();
  const cols = COLORS[rarity];
  for (let i = 0; i < count; i++) {
    parts.push({
      x: Math.random() * innerWidth,
      y: -20 - Math.random() * innerHeight * 0.8,
      vx: (Math.random() - 0.5) * 1.2,
      vy: 1.5 + Math.random() * 2,
      r: 3 + Math.random() * 4,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.15,
      life: 0,
      max: 260,
      color: cols[(Math.random() * cols.length) | 0],
      shape: Math.random() < 0.6 ? 'petal' : 'star',
    });
  }
  if (!raf) loop();
}

export function clearFx() {
  parts = [];
}

function loop() {
  raf = requestAnimationFrame(loop);
  const c = ctx2!;
  c.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life < p.max && p.y < innerHeight + 40);
  for (const p of parts) {
    p.life++;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.985;
    p.vy = p.vy * 0.985 + 0.12;
    p.rot += p.vr;
    const alpha = Math.min(1, (p.max - p.life) / 30);
    c.save();
    c.globalAlpha = alpha;
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.fillStyle = p.color;
    if (p.shape === 'dot') {
      c.beginPath();
      c.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
      c.fill();
    } else if (p.shape === 'paper') {
      c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
    } else if (p.shape === 'petal') {
      c.beginPath();
      c.ellipse(0, 0, p.r * 1.2, p.r * 0.6, 0, 0, Math.PI * 2);
      c.fill();
    } else {
      star(c, p.r * 1.2);
    }
    c.restore();
  }
  if (!parts.length) {
    cancelAnimationFrame(raf);
    raf = 0;
    c.clearRect(0, 0, innerWidth, innerHeight);
  }
}

function star(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * 0.3 : r;
    const a = (i * Math.PI) / 4;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}
