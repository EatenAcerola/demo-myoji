import { RARITIES, RATES, TEN_PULL_GUARANTEE, type Rarity } from './config';
import type { Pools, Surname } from './data';

export type Rng = () => number;

const rank = (r: Rarity) => RARITIES.indexOf(r);

/** 排出率に従ってレア度を抽選する。min を渡すとそれ未満を除いて確率を按分し直す（＝引き直しと同じ分布） */
export function pickRarity(rng: Rng, min: Rarity = 'N'): Rarity {
  const cands = RARITIES.filter((r) => rank(r) >= rank(min));
  const total = cands.reduce((s, r) => s + RATES[r], 0);
  let x = rng() * total;
  for (const r of cands) {
    x -= RATES[r];
    if (x < 0) return r;
  }
  return cands[cands.length - 1];
}

export function pickFrom<T>(rng: Rng, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function drawOne(pools: Pools, rng: Rng = Math.random, min: Rarity = 'N'): Surname {
  const r = pickRarity(rng, min);
  return pickFrom(rng, pools[r]);
}

/** 10連。10枚目が保証レア度未満なら、保証レア度以上で引き直す */
export function drawTen(pools: Pools, rng: Rng = Math.random): Surname[] {
  const out: Surname[] = [];
  for (let i = 0; i < 9; i++) out.push(drawOne(pools, rng));
  let last = drawOne(pools, rng);
  if (rank(last.rarity) < rank(TEN_PULL_GUARANTEE)) last = drawOne(pools, rng, TEN_PULL_GUARANTEE);
  out.push(last);
  return out;
}

export function isAtLeast(r: Rarity, min: Rarity) {
  return rank(r) >= rank(min);
}
