import { describe, expect, it } from 'vitest';
import { RATES, RARITIES } from '../src/config';
import { drawOne, drawTen, isAtLeast } from '../src/gacha';
import { loadCatalog, seeded } from './helpers';

const cat = loadCatalog();

describe('データ', () => {
  it('レア度ごとの件数が仕様の目安どおり', () => {
    expect(cat.pools.N.length).toBe(220);
    expect(cat.pools.R.length).toBe(437);
    expect(cat.pools.SR.length).toBe(954);
    expect(cat.pools.SSR.length).toBe(387);
    expect(cat.pools.LR.length).toBeGreaterThan(10000);
  });
});

describe('抽選', () => {
  it('1万回の抽選で各レア度の出現率が設定値に近い', () => {
    const rng = seeded(42);
    const N = 10_000;
    const count: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      const s = drawOne(cat.pools, rng);
      count[s.rarity] = (count[s.rarity] ?? 0) + 1;
    }
    for (const r of RARITIES) {
      const p = RATES[r];
      const observed = (count[r] ?? 0) / N;
      // 二項分布の標準偏差の4倍以内
      const tol = 4 * Math.sqrt((p * (1 - p)) / N);
      expect(Math.abs(observed - p), `${r}: ${observed}`).toBeLessThan(tol);
    }
  });

  it('レア度の中では均等に選ばれる（SSR 387件にまんべんなく散る）', () => {
    const rng = seeded(7);
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) seen.add(drawOne(cat.pools, rng, 'SSR').id);
    expect(seen.size).toBeGreaterThan(cat.pools.SSR.length * 0.7);
  });

  it('10連で SR 以上が必ず1枚出る', () => {
    const rng = seeded(1);
    for (let i = 0; i < 3000; i++) {
      const res = drawTen(cat.pools, rng);
      expect(res).toHaveLength(10);
      expect(res.some((s) => isAtLeast(s.rarity, 'SR'))).toBe(true);
    }
  });
});
