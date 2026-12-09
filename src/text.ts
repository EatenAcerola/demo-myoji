import variants from '../data/variants.json';

const VARIANT_MAP: Record<string, string> = (variants as { map: Record<string, string> }).map;

/** 旧字体・異体字を通常の字体にそろえる（髙橋→高橋、山﨑→山崎） */
export function normalizeKanji(s: string): string {
  const t = s.normalize('NFKC').replace(/[\s　]/g, '');
  let out = '';
  for (const c of t) out += VARIANT_MAP[c] ?? c;
  return out;
}

/** カタカナ→ひらがな */
export function toHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function isKanaOnly(s: string): boolean {
  return /^[ぁ-ゖァ-ヺー]+$/.test(s);
}

/**
 * 推定人数を丸める。
 * 1,887,000 → 約189万人 / 45,000 → 約4.5万人 / 7,700 → 約7,700人
 */
export function formatPeople(n: number): string {
  if (n >= 100_000) return `約${Math.round(n / 10_000).toLocaleString('ja-JP')}万人`;
  if (n >= 10_000) {
    const v = Math.round(n / 1_000) / 10;
    return `約${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}万人`;
  }
  return `約${n.toLocaleString('ja-JP')}人`;
}

const KANA: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゔ: 'vu', ゎ: 'wa',
};
const YOON: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };

/** ひらがな→ローマ字（データセットに合わせ、長音はそのまま：さとう→satou） */
export function toRomaji(kana: string): string {
  const s = toHiragana(kana);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const next = s[i + 1];
    if (c === 'っ') {
      const r = next ? KANA[next] ?? '' : '';
      out += r.startsWith('ch') ? 't' : r[0] ?? '';
      continue;
    }
    if (c === 'ー') continue;
    let r = KANA[c] ?? c;
    if (next && YOON[next]) {
      const base = r.replace(/i$/, '');
      if (r === 'shi' || r === 'chi' || r === 'ji') r = r.slice(0, -1) + YOON[next];
      else r = base + 'y' + YOON[next];
      i++;
    }
    if (c === 'ん' && next && /^[aiueoy]/.test(KANA[next] ?? '')) r = "n'";
    out += r;
  }
  return out.replace(/n'/g, 'n');
}
