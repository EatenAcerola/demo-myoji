import { describe, expect, it } from 'vitest';
import { formatPeople, normalizeKanji, toRomaji } from '../src/text';
import { loadCatalog } from './helpers';

const cat = loadCatalog();

describe('検索', () => {
  it('「高橋」と「髙橋」で同じカードが出る', () => {
    const a = cat.search('高橋').exact;
    const b = cat.search('髙橋').exact;
    expect(a).toHaveLength(1);
    expect(b.map((s) => s.id)).toEqual(a.map((s) => s.id));
    expect(a[0].rarity).toBe('N');
  });

  it('「山﨑」は「山崎」に当たる', () => {
    expect(cat.search('山﨑').exact[0]?.k).toBe('山崎');
  });

  it('読みでも検索できる', () => {
    const r = cat.search('たかはし').byReading;
    expect(r[0].k).toBe('高橋');
    expect(cat.search('タカハシ').byReading[0].k).toBe('高橋');
  });

  it('LR の苗字も検索できる', () => {
    const lr = cat.pools.LR[123];
    expect(cat.search(lr.k).exact[0].rarity).toBe('LR');
  });

  it('前後の空白は無視', () => {
    expect(normalizeKanji(' 佐藤　')).toBe('佐藤');
  });
});

describe('表示', () => {
  it('人数の丸め', () => {
    expect(formatPeople(1887000)).toBe('約189万人');
    expect(formatPeople(45000)).toBe('約4.5万人');
    expect(formatPeople(30000)).toBe('約3万人');
    expect(formatPeople(7700)).toBe('約7,700人');
  });
  it('ローマ字', () => {
    expect(toRomaji('しめたに')).toBe('shimetani');
    expect(toRomaji('きょうごく')).toBe('kyougoku');
    expect(toRomaji('はっとり')).toBe('hattori');
    expect(toRomaji('ほんま')).toBe('honma');
  });
});
