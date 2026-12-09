import { describe, expect, it } from 'vitest';
import { Store } from '../src/store';
import { loadCatalog } from './helpers';

class Mem {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

const cat = loadCatalog();

describe('記録', () => {
  it('保存して読み直せる（リロード相当）', () => {
    const mem = new Mem();
    const a = new Store(mem);
    const r = a.add(cat.search('石田').exact[0]);
    expect(r.isNew).toBe(true);
    a.save();
    const b = new Store(mem);
    expect(b.data.draws).toBe(1);
    expect(b.has('c:石田')).toBe(true);
  });

  it('引き継ぎ文字列で別のブラウザへ移せる', () => {
    const a = new Store(new Mem());
    a.add(cat.search('佐藤').exact[0]);
    a.add(cat.pools.LR[0]);
    const s = a.exportString();
    const b = new Store(new Mem());
    b.importString(s);
    expect(b.data).toEqual(a.data);
  });

  it('壊れた文字列は読み込まない', () => {
    const b = new Store(new Mem());
    expect(() => b.importString('abc')).toThrow();
    expect(b.data.draws).toBe(0);
  });

  it('履歴は直近100件', () => {
    const a = new Store(new Mem());
    for (let i = 0; i < 150; i++) a.add(cat.pools.N[i % 220]);
    expect(a.data.history).toHaveLength(100);
    expect(a.data.draws).toBe(150);
  });
});
