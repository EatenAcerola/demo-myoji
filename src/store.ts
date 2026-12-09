import { HISTORY_LIMIT, STORAGE_KEY, type Rarity } from './config';
import type { Surname } from './data';

export interface Owned {
  c: number; // 所持枚数
  o: number; // 入手順（何枚目に手に入れたか）
}

export interface SaveData {
  v: 1;
  owned: Record<string, Owned>;
  draws: number;
  history: { id: string; t: number }[];
  best: Rarity | null;
  muted: boolean;
}

export function emptySave(): SaveData {
  return { v: 1, owned: {}, draws: 0, history: [], best: null, muted: false };
}

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export class Store {
  data: SaveData;
  private listeners = new Set<() => void>();

  constructor(private storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (raw) return validate(JSON.parse(raw));
    } catch {
      /* 壊れていたら空から */
    }
    return emptySave();
  }

  save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      /* 容量超過などは無視 */
    }
    this.listeners.forEach((f) => f());
  }

  subscribe(f: () => void) {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }

  has(id: string) {
    return !!this.data.owned[id];
  }

  ownedCount() {
    return Object.keys(this.data.owned).length;
  }

  /** 引いた結果を記録する */
  add(s: Surname): { isNew: boolean } {
    const d = this.data;
    const prev = d.owned[s.id];
    const isNew = !prev;
    if (prev) prev.c++;
    else d.owned[s.id] = { c: 1, o: this.ownedCount() + 1 };
    d.draws++;
    d.history.unshift({ id: s.id, t: Date.now() });
    if (d.history.length > HISTORY_LIMIT) d.history.length = HISTORY_LIMIT;
    const order: Rarity[] = ['N', 'R', 'SR', 'SSR', 'LR'];
    if (!d.best || order.indexOf(s.rarity) > order.indexOf(d.best)) d.best = s.rarity;
    return { isNew };
  }

  reset() {
    const muted = this.data.muted;
    this.data = emptySave();
    this.data.muted = muted;
    this.save();
  }

  exportString(): string {
    return encodeBase64(JSON.stringify(this.data));
  }

  importString(s: string) {
    const data = validate(JSON.parse(decodeBase64(s.trim())));
    this.data = data;
    this.save();
  }
}

function validate(x: any): SaveData {
  if (!x || x.v !== 1 || typeof x.owned !== 'object' || typeof x.draws !== 'number') {
    throw new Error('記録の形式が正しくありません');
  }
  const e = emptySave();
  return {
    ...e,
    ...x,
    history: Array.isArray(x.history) ? x.history.slice(0, HISTORY_LIMIT) : [],
  };
}

export function encodeBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function decodeBase64(s: string): string {
  const bin = atob(s.replace(/\s+/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
