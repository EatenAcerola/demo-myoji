import { RARITY_THRESHOLDS, type Rarity } from './config';
import { normalizeKanji, toHiragana, toRomaji } from './text';

export interface CommonRow { k: string; n: number; y: string[]; r: string; rank: number }
export interface RareRow { k: string; y: string[] }

export interface Surname {
  id: string; // "c:佐藤" / "l:〆谷"
  k: string;
  y: string[];
  romaji: string;
  rarity: Rarity;
  n?: number;
  rank?: number;
}

export function rarityOf(n: number): Rarity {
  for (const t of RARITY_THRESHOLDS) if (n >= t.min) return t.rarity;
  return 'SSR';
}

export function fromCommon(r: CommonRow): Surname {
  return { id: 'c:' + r.k, k: r.k, y: r.y, romaji: r.r, rarity: rarityOf(r.n), n: r.n, rank: r.rank };
}

export function fromRare(r: RareRow): Surname {
  return { id: 'l:' + r.k, k: r.k, y: r.y, romaji: toRomaji(r.y[0] ?? ''), rarity: 'LR' };
}

export type Pools = Record<Rarity, Surname[]>;

export class Catalog {
  pools: Pools = { N: [], R: [], SR: [], SSR: [], LR: [] };
  byId = new Map<string, Surname>();
  private byKanji = new Map<string, Surname[]>();
  private byReading = new Map<string, Surname[]>();
  rareLoaded = false;

  addCommon(rows: CommonRow[]) {
    for (const r of rows) this.add(fromCommon(r));
  }

  addRare(rows: RareRow[]) {
    for (const r of rows) this.add(fromRare(r));
    this.rareLoaded = true;
  }

  private add(s: Surname) {
    this.pools[s.rarity].push(s);
    this.byId.set(s.id, s);
    push(this.byKanji, normalizeKanji(s.k), s);
    for (const y of s.y) push(this.byReading, y, s);
  }

  /** 漢字（旧字体可）か読みで探す。漢字一致を優先 */
  search(q: string): { exact: Surname[]; byReading: Surname[] } {
    const nq = normalizeKanji(q);
    if (!nq) return { exact: [], byReading: [] };
    const exact = this.byKanji.get(nq) ?? [];
    const byReading = (this.byReading.get(toHiragana(nq)) ?? [])
      .slice()
      .sort((a, b) => (b.n ?? 0) - (a.n ?? 0));
    return { exact, byReading };
  }

  get(id: string) {
    return this.byId.get(id);
  }
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}

const base = import.meta.env.BASE_URL;

export async function loadCommon(cat: Catalog) {
  const res = await fetch(base + 'data/common.json');
  cat.addCommon(await res.json());
}

let rarePromise: Promise<void> | null = null;
/** LR データは大きいので、初回表示のあとに裏で読む。LR を引くときや検索時に await する */
export function loadRare(cat: Catalog): Promise<void> {
  if (!rarePromise) {
    rarePromise = fetch(base + 'data/rare.json')
      .then((r) => r.json())
      .then((rows: RareRow[]) => cat.addRare(rows))
      .catch((e) => {
        rarePromise = null;
        throw e;
      });
  }
  return rarePromise;
}
