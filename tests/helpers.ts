import { readFileSync } from 'node:fs';
import { Catalog } from '../src/data';

export function loadCatalog(): Catalog {
  const cat = new Catalog();
  cat.addCommon(JSON.parse(readFileSync('public/data/common.json', 'utf8')));
  cat.addRare(JSON.parse(readFileSync('public/data/rare.json', 'utf8')));
  return cat;
}

/** 再現性のある乱数（mulberry32） */
export function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
