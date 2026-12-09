import { HASHTAG, SITE_URL } from './config';
import type { Surname } from './data';
import { h } from './dom';
import { formatPeople } from './text';

export function siteUrl(): string {
  return SITE_URL || location.origin + location.pathname;
}

function amount(s: Surname) {
  return s.n != null ? `全国 ${formatPeople(s.n)}` : '人数不明';
}

export function shareText(s: Surname, mode: 'mine' | 'drew'): string {
  if (mode === 'mine') return `私の苗字「${s.k}」は${s.rarity}（${amount(s)}）でした #${HASHTAG}`;
  return `「${s.k}」（${s.rarity}・${amount(s)}）を引きました #${HASHTAG}`;
}

/**
 * X 共有（デモ）。実際には投稿せず、投稿内容のプレビューをポップアップで見せるだけ。
 * 本番にするときは xIntentUrl() を window.open する。
 */
export function demoShareX(s: Surname, mode: 'mine' | 'drew') {
  const root = h('div', { class: 'overlay modal share-demo', role: 'dialog', 'aria-modal': 'true' });
  const close = () => {
    root.classList.remove('in');
    setTimeout(() => root.remove(), 200);
  };
  root.appendChild(
    h('div', { class: 'modal-box xbox' },
      h('div', { class: 'xhead' }, h('span', { class: 'xlogo' }, '𝕏'), h('span', null, 'ポストのプレビュー')),
      h('div', { class: 'xpost' },
        h('p', null, shareText(s, mode)),
        h('p', { class: 'xurl' }, siteUrl()),
        h('div', { class: `xcard r-${s.rarity}` }, h('b', null, s.rarity), h('span', null, s.k)),
      ),
      h('p', { class: 'demo-note' }, 'デモ版のため、実際には X に投稿されません。'),
      h('button', { class: 'btn ghost', type: 'button', onclick: close }, '閉じる'),
    ),
  );
  root.addEventListener('click', (e) => e.target === root && close());
  document.body.appendChild(root);
  requestAnimationFrame(() => root.classList.add('in'));
}

export function xIntentUrl(text: string): string {
  const u = new URL('https://x.com/intent/post');
  u.searchParams.set('text', text);
  u.searchParams.set('url', siteUrl());
  return u.toString();
}
