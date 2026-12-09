import type { Surname } from './data';
import { h } from './dom';
import { formatPeople } from './text';

export function peopleLine(s: Surname): string {
  return s.n != null ? `全国 ${formatPeople(s.n)}` : '人数不明（とても珍しい）';
}

export function rankLine(s: Surname): string {
  return s.rank != null ? `全国${s.rank.toLocaleString('ja-JP')}位` : '';
}

/** カード本体（大） */
export function cardEl(s: Surname, opts: { isNew?: boolean; count?: number } = {}): HTMLElement {
  const long = s.k.length >= 4 ? ' long' : s.k.length === 3 ? ' mid' : '';
  return h(
    'div',
    { class: `card r-${s.rarity}` },
    h('div', { class: 'card-frame' }),
    h('div', { class: 'card-shine' }),
    h(
      'div',
      { class: 'card-body' },
      h('div', { class: 'card-top' }, h('span', { class: 'badge' }, s.rarity), opts.count && opts.count > 1 ? h('span', { class: 'dup' }, `×${opts.count}`) : null),
      h('div', { class: 'card-yomi' }, s.y.slice(0, 3).join('・')),
      h('div', { class: 'card-kanji' + long }, s.k),
      h('div', { class: 'card-romaji' }, s.romaji.toUpperCase()),
      h(
        'div',
        { class: 'card-foot' },
        h('div', { class: 'card-people' }, peopleLine(s)),
        rankLine(s) ? h('div', { class: 'card-rank' }, rankLine(s)) : null,
      ),
    ),
    opts.isNew ? h('div', { class: 'stamp-new' }, 'NEW') : null,
  );
}

/** 小さいカード（図鑑・10連の一覧） */
export function miniCard(s: Surname | null, opts: { isNew?: boolean; onClick?: () => void; hiddenRarity?: string } = {}) {
  if (!s) {
    return h('div', { class: `mini hidden r-${opts.hiddenRarity ?? 'N'}` }, h('span', { class: 'mk' }, '？？'));
  }
  const long = s.k.length >= 4 ? ' long' : s.k.length === 3 ? ' mid' : '';
  return h(
    'button',
    { class: `mini r-${s.rarity}`, onclick: opts.onClick, type: 'button', 'aria-label': `${s.k}（${s.rarity}）` },
    h('span', { class: 'mb' }, s.rarity),
    h('span', { class: 'mk' + long }, s.k),
    h('span', { class: 'my' }, s.y[0]),
    opts.isNew ? h('span', { class: 'mnew' }, 'NEW') : null,
  );
}
