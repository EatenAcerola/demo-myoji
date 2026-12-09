// 調整用の定数はすべてここにまとめる（数値はすべて仮）。

export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'LR';
export const RARITIES: Rarity[] = ['N', 'R', 'SR', 'SSR', 'LR'];

/** レア度の判定（推定人数の下限。これ以上ならそのレア度） */
export const RARITY_THRESHOLDS: { rarity: Exclude<Rarity, 'LR'>; min: number }[] = [
  { rarity: 'N', min: 100_000 },
  { rarity: 'R', min: 30_000 },
  { rarity: 'SR', min: 10_000 },
  { rarity: 'SSR', min: 0 },
];

/** 1回あたりの排出率（合計 1） */
export const RATES: Record<Rarity, number> = {
  N: 0.5,
  R: 0.28,
  SR: 0.15,
  SSR: 0.06,
  LR: 0.01,
};

/** 10連の最後の1枚はこのレア度以上で確定 */
export const TEN_PULL_GUARANTEE: Rarity = 'SR';

export const RARITY_LABEL: Record<Rarity, string> = {
  N: 'ノーマル',
  R: 'レア',
  SR: 'スーパーレア',
  SSR: 'ダブルスーパーレア',
  LR: 'レジェンドレア',
};

export const STORAGE_KEY = 'myojigacha:v1';
export const HISTORY_LIMIT = 100;

/** 公開URL（シェア用）。未設定なら現在のページURLを使う */
export const SITE_URL = '';
export const HASHTAG = '苗字ガチャ';

/** 仮のURL。公開前に差し替える */
export const REQUEST_FORM_URL = 'https://forms.gle/REPLACE_ME_REQUEST';
export const TAKEDOWN_FORM_URL = 'https://forms.gle/REPLACE_ME_TAKEDOWN';

export const LINKS = {
  myojiYurai: 'https://myoji-yurai.net/',
  dataset: 'https://github.com/shuheilocale/japanese-personal-name-dataset',
  jmnedict: 'https://www.edrdg.org/enamdict/enamdict_doc.html',
  edrdg: 'https://www.edrdg.org/',
  ccbysa: 'https://creativecommons.org/licenses/by-sa/4.0/',
  ytGacha: 'https://yt-gacha.web.app/',
};
