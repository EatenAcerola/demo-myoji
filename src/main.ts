import './style.css';
import { LINKS, RARITIES, RARITY_LABEL, RATES, REQUEST_FORM_URL, TAKEDOWN_FORM_URL, TEN_PULL_GUARANTEE, type Rarity } from './config';
import { Catalog, loadCommon, loadRare, type Surname } from './data';
import { $, clear, h, toast } from './dom';
import { drawOne, drawTen } from './gacha';
import { cardEl, miniCard } from './card';
import { revealSingle, revealTen, tilt, type Pulled } from './reveal';
import { demoShareX } from './share';
import { setMuted, sfx } from './sound';
import { Store } from './store';
import { isKanaOnly } from './text';

const cat = new Catalog();
const store = new Store();
setMuted(store.data.muted);

type View = 'gacha' | 'search' | 'zukan';
let busy = false;
let lastQuery = '';

const MILESTONES = [10, 30, 50, 100, 200, 300, 500, 777, 1000, 1500, 1998];

// ───────────────────────── 共通 ─────────────────────────

function lookup(id: string): Surname {
  const s = cat.get(id);
  if (s) return s;
  // LR データの読み込み前でも id から表記は分かる
  return { id, k: id.slice(2), y: [''], romaji: '', rarity: id.startsWith('l:') ? 'LR' : 'N' };
}

function currentView(): View {
  const v = location.hash.replace('#', '');
  return v === 'search' || v === 'zukan' ? v : 'gacha';
}

function nav(v: View) {
  sfx.tap();
  if (currentView() === v) render();
  else location.hash = v === 'gacha' ? '' : v;
  window.scrollTo({ top: 0 });
}

function commonTotal() {
  return cat.pools.N.length + cat.pools.R.length + cat.pools.SR.length + cat.pools.SSR.length;
}

function updateHeader() {
  const z = $('#zukan-count');
  if (z) z.textContent = store.ownedCount().toLocaleString('ja-JP');
  const m = $('#mute');
  if (m) m.textContent = store.data.muted ? '🔇' : '🔊';
}

function modal(content: HTMLElement) {
  const root = h('div', { class: 'overlay modal', role: 'dialog', 'aria-modal': 'true' });
  const closeBtn = h('button', { class: 'modal-x', type: 'button', 'aria-label': '閉じる' }, '×');
  root.appendChild(h('div', { class: 'modal-box' }, closeBtn, content));
  const close = () => {
    root.classList.remove('in');
    document.body.classList.remove('noscroll');
    setTimeout(() => root.remove(), 200);
  };
  closeBtn.onclick = close;
  root.addEventListener('click', (e) => e.target === root && close());
  document.body.appendChild(root);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => root.classList.add('in'));
  return close;
}

function xButton(s: Surname, mode: 'mine' | 'drew', label = '𝕏 でシェア') {
  return h('button', { class: 'btn x', type: 'button', onclick: () => demoShareX(s, mode) }, label);
}

function showDetail(s: Surname) {
  const own = store.data.owned[s.id];
  const card = cardEl(s, { count: own?.c });
  modal(h('div', { class: 'detail' }, h('div', { class: 'tilt' }, card), xButton(s, 'drew')));
  tilt(card);
}

function milestone(before: number) {
  const now = store.ownedCount();
  const m = MILESTONES.filter((x) => before < x && now >= x).pop();
  if (m) setTimeout(() => { toast(`図鑑 ${m}種 達成`, 'gold'); sfx.levelup(); }, 300);
}

function showRates() {
  modal(
    h('div', { class: 'rates' },
      h('h2', null, '排出率'),
      h('table', null,
        h('thead', null, h('tr', null, h('th', null, 'レア度'), h('th', null, '条件'), h('th', null, '排出率'))),
        h('tbody', null,
          RARITIES.map((r) => h('tr', null,
            h('td', null, h('span', { class: `badge-s r-${r}` }, r)),
            h('td', null, rateCond(r)),
            h('td', null, `${(RATES[r] * 100).toFixed(0)}%`),
          )),
        ),
      ),
      h('ul', { class: 'notes' },
        h('li', null, 'まずレア度を上の確率で抽選し、そのレア度の苗字から均等に1つ選びます。'),
        h('li', null, `10連は10枚目が${TEN_PULL_GUARANTEE}未満のとき、${TEN_PULL_GUARANTEE}以上で引き直します（${TEN_PULL_GUARANTEE}以上1枚確定）。`),
        h('li', null, '演出で札の色が上がることはありますが、実際より高いレア度を示すことはありません。'),
      ),
    ),
  );
}

function rateCond(r: Rarity) {
  return { N: '10万人以上', R: '3万〜10万人', SR: '1万〜3万人', SSR: '1万人未満', LR: '人数不明' }[r] +
    `（${cat.pools[r].length ? cat.pools[r].length.toLocaleString('ja-JP') + '種' : '…'}）`;
}

// ───────────────────────── ガチャ ─────────────────────────

async function pull(n: 1 | 10) {
  if (busy) return;
  busy = true;
  sfx.unlock();
  try {
    if (!cat.rareLoaded) {
      toast('データを読み込んでいます…');
      await loadRare(cat);
    }
  } catch {
    busy = false;
    return toast('データを読み込めませんでした。通信を確認してください');
  }
  $('.machine')?.classList.add('rattle');
  const before = store.ownedCount();
  const drawn = n === 1 ? [drawOne(cat.pools)] : drawTen(cat.pools);
  const pulled: Pulled[] = drawn.map((s) => {
    const r = store.add(s);
    return { s, isNew: r.isNew, count: store.data.owned[s.id].c };
  });
  store.save();
  await new Promise((r) => setTimeout(r, 220));
  $('.machine')?.classList.remove('rattle');

  const again = (m: 1 | 10) => setTimeout(() => pull(m), 60);
  if (n === 1) {
    await revealSingle(pulled[0], { onShare: (s) => demoShareX(s, 'drew'), onAgain: again });
  } else {
    await revealTen(pulled, { onDetail: (p) => showDetail(p.s), onShare: (s) => demoShareX(s, 'drew'), onAgain: () => again(10) });
  }
  busy = false;
  milestone(before);
  if (currentView() === 'gacha') render();
}

function shuffle<T>(a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** 「こんなのが出る」流れるカード列 */
function marquee(): HTMLElement {
  const picks = [
    ...shuffle(cat.pools.LR).slice(0, 5),
    ...shuffle(cat.pools.SSR).slice(0, 7),
    ...shuffle(cat.pools.SR).slice(0, 4),
  ];
  const items = shuffle(picks).map((s) => miniCard(s));
  const track = h('div', { class: 'marquee-track' }, items, items.map((i) => i.cloneNode(true)));
  return h('div', { class: 'marquee', 'aria-hidden': 'true' }, track);
}

function viewGacha(): HTMLElement {
  return h(
    'section',
    { class: 'view hero' },
    h('h1', { class: 'catch' }, h('small', null, '人数が少ない苗字ほどレア'), h('span', null, '苗字ガチャ')),
    h('div', { class: 'ladder' },
      RARITIES.map((r) => h('span', { class: `rung r-${r}` }, h('b', null, r), `${Math.round(RATES[r] * 100)}%`)),
    ),
    h('button', { class: 'machine', type: 'button', 'aria-label': '1回引く', onclick: () => pull(1) },
      h('span', { class: 'machine-glow' }),
      h('span', { class: 'machine-roof' }),
      h('span', { class: 'machine-box' },
        h('span', { class: 'machine-mon' }, '名'),
        h('span', { class: 'machine-slot' }),
      ),
      h('span', { class: 'machine-tap' }, 'TAP'),
    ),
    marquee(),
    h('div', { class: 'pull-btns' },
      h('button', { class: 'btn pull one', type: 'button', onclick: () => pull(1) }, h('span', null, '1回引く')),
      h('button', { class: 'btn pull ten pulse', type: 'button', onclick: () => pull(10) },
        h('span', null, '10連'),
        h('small', null, `${TEN_PULL_GUARANTEE}以上1枚確定`),
      ),
    ),
    h('div', { class: 'hero-links' },
      h('button', { class: 'link-btn', type: 'button', onclick: () => nav('search') }, '自分の苗字は何レア？'),
      h('span', null, '・'),
      h('button', { class: 'link-btn', type: 'button', onclick: showRates }, '排出率'),
    ),
  );
}

// ───────────────────────── 検索 ─────────────────────────

function backLink() {
  return h('button', { class: 'back', type: 'button', onclick: () => nav('gacha') }, '← ガチャに戻る');
}

function viewSearch(): HTMLElement {
  const input = h('input', {
    type: 'search', id: 'q', placeholder: '例：石田、たかはし', autocomplete: 'off', autocapitalize: 'off',
    enterkeyhint: 'search', value: lastQuery, 'aria-label': '苗字',
  }) as HTMLInputElement;
  const out = h('div', { class: 'search-out' });
  let timer = 0;
  const run = () => {
    lastQuery = input.value.trim();
    runSearch(lastQuery, out);
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 250);
  });
  const form = h('form', { class: 'search-form', onsubmit: (e: Event) => { e.preventDefault(); input.blur(); run(); } },
    input, h('button', { class: 'btn primary', type: 'submit' }, '調べる'));
  const el = h('section', { class: 'view search' },
    backLink(),
    h('h2', { class: 'big-h' }, '自分の苗字いる？'),
    form, out);
  if (lastQuery) runSearch(lastQuery, out);
  return el;
}

async function runSearch(q: string, out: HTMLElement) {
  clear(out);
  if (!q) return;
  if (!cat.rareLoaded) {
    out.appendChild(h('p', { class: 'muted' }, '読み込み中…'));
    try {
      await loadRare(cat);
    } catch {
      clear(out);
      out.appendChild(h('p', { class: 'muted' }, 'データを読み込めませんでした'));
      return;
    }
    if (q !== lastQuery) return;
    clear(out);
  }
  const { exact, byReading } = cat.search(q);
  if (exact.length) {
    for (const s of exact) out.appendChild(searchHit(s));
  } else if (isKanaOnly(q) && byReading.length) {
    out.appendChild(h('p', { class: 'muted' }, `「${q}」と読む苗字 ${byReading.length.toLocaleString('ja-JP')}件`));
    out.appendChild(h('div', { class: 'mini-grid' }, byReading.slice(0, 60).map((s) => miniCard(s, { onClick: () => showDetail(s) }))));
  } else {
    out.appendChild(
      h('div', { class: 'notfound' },
        h('p', { class: 'nf-big' }, '収録されていません'),
        h('p', null, `「${q}」はまだデータにありません。`),
        h('a', { class: 'btn ghost', href: REQUEST_FORM_URL, target: '_blank', rel: 'noopener' }, '追加をリクエストする'),
      ),
    );
  }
}

function searchHit(s: Surname): HTMLElement {
  const own = store.data.owned[s.id];
  const card = cardEl(s, { count: own?.c });
  const el = h('div', { class: 'hit' },
    h('div', { class: 'hit-head' },
      h('span', { class: `rarity-big r-${s.rarity}` }, s.rarity),
      h('span', null, RARITY_LABEL[s.rarity]),
      own ? h('span', { class: 'chip own' }, `所持 ×${own.c}`) : h('span', { class: 'chip' }, '未所持'),
    ),
    h('div', { class: 'tilt' }, card),
    xButton(s, 'mine', '𝕏 でこの苗字をシェア'),
    !own ? h('button', { class: 'btn pull ten pulse wide', type: 'button', onclick: () => nav('gacha') }, h('span', null, '引きにいく')) : null,
  );
  tilt(card);
  return el;
}

// ───────────────────────── 図鑑 ─────────────────────────

function viewZukan(): HTMLElement {
  const d = store.data;
  const owned = (s: Surname) => !!d.owned[s.id];
  const ownedCommon = Object.keys(d.owned).filter((k) => k.startsWith('c:')).length;
  const total = commonTotal();
  const sections = (['LR', 'SSR', 'SR', 'R', 'N'] as Rarity[]).map((r) => {
    if (r === 'LR') {
      const lr = Object.entries(d.owned).filter(([id]) => id.startsWith('l:')).sort((a, b) => a[1].o - b[1].o);
      return h('section', { class: 'z-sec' },
        h('h3', { class: 'z-h r-LR' }, h('b', null, 'LR'), h('span', null, `${lr.length.toLocaleString('ja-JP')}種`)),
        lr.length
          ? h('div', { class: 'mini-grid' }, lr.map(([id]) => miniCard(lookup(id), { onClick: () => showDetail(lookup(id)) })))
          : h('p', { class: 'empty' }, 'まだありません（排出率 1%）'),
      );
    }
    const pool = cat.pools[r];
    const own = pool.filter(owned).length;
    return h('section', { class: 'z-sec' },
      h('h3', { class: `z-h r-${r}` }, h('b', null, r), h('span', null, `${own} / ${pool.length}`)),
      h('div', { class: 'mini-grid' }, pool.map((s) => (owned(s) ? miniCard(s, { onClick: () => showDetail(s) }) : miniCard(null, { hiddenRarity: r })))),
    );
  });

  const exportArea = h('textarea', { class: 'code', readonly: true, rows: 3 }) as HTMLTextAreaElement;
  const importArea = h('textarea', { class: 'code', rows: 3, placeholder: '引き継ぎ用の文字列を貼り付け' }) as HTMLTextAreaElement;
  const pct = total ? (ownedCommon / total) * 100 : 0;
  return h('section', { class: 'view zukan' },
    backLink(),
    h('h2', { class: 'big-h' }, '図鑑'),
    h('div', { class: 'progress' },
      h('div', null, h('b', null, `${ownedCommon.toLocaleString('ja-JP')} / ${total.toLocaleString('ja-JP')}種`), h('small', null, `  ${pct.toFixed(1)}%`)),
      h('div', { class: 'gauge' }, h('div', { class: 'gauge-fill', style: { width: `${pct}%` } })),
    ),
    sections,
    h('details', { class: 'data-tools' },
      h('summary', null, '記録の引き継ぎ・リセット'),
      h('p', { class: 'muted' }, '記録はこのブラウザの中だけに保存されています。別の端末に移すときは、書き出した文字列を向こうで読み込んでください。'),
      h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
        exportArea.value = store.exportString();
        try { await navigator.clipboard.writeText(exportArea.value); toast('コピーしました'); } catch { exportArea.select(); }
      } }, '書き出してコピー'),
      exportArea,
      importArea,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => {
        if (!importArea.value.trim()) return;
        if (!confirm('いまの記録は上書きされます。読み込みますか？')) return;
        try { store.importString(importArea.value); toast('読み込みました'); render(); } catch { toast('文字列が正しくありません'); }
      } }, '読み込む'),
      h('button', { class: 'btn danger', type: 'button', onclick: () => {
        if (!confirm('すべての記録を消します。元に戻せません。よろしいですか？')) return;
        store.reset();
        toast('記録をリセットしました');
        render();
      } }, '記録をリセット'),
    ),
  );
}

// ───────────────────────── 枠 ─────────────────────────

function footer() {
  const a = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  return h('footer', { class: 'site-foot' },
    h('h4', null, '出典・クレジット'),
    h('p', null, '苗字の推定人数：', a(LINKS.myojiYurai, '名字由来net'), ' のデータをもとにした ', a(LINKS.dataset, 'japanese-personal-name-dataset'), '（MIT License）を使っています。'),
    h('p', null, 'LR の苗字：', a(LINKS.jmnedict, 'JMnedict'), '（', a(LINKS.edrdg, 'Electronic Dictionary Research and Development Group'), '、', a(LINKS.ccbysa, 'CC BY-SA 4.0'), '）。'),
    h('h4', null, '免責'),
    h('p', null, '人数は推定値で、正確なものではありません。レア度は遊びのための区分です。掲載している苗字は、特定の個人や家系とは関係がありません。'),
    h('h4', null, '掲載の取り下げ・修正'),
    h('p', null, a(TAKEDOWN_FORM_URL, '取り下げ・修正の依頼フォーム'), 'からご連絡ください。'),
    h('h4', null, 'このサイトについて'),
    h('p', null, a(LINKS.ytGacha, 'YouTuberガチャ'), 'に触発されて作りました。記録はお使いのブラウザの中だけに保存されます。'),
  );
}

function render() {
  const v = currentView();
  const main = $('#view');
  clear(main);
  main.appendChild(v === 'search' ? viewSearch() : v === 'zukan' ? viewZukan() : viewGacha());
  updateHeader();
}

function shell() {
  $('#app').append(
    h('header', { class: 'top' },
      h('button', { class: 'logo', type: 'button', onclick: () => nav('gacha') }, h('span', { class: 'logo-mark' }, '苗'), '苗字ガチャ'),
      h('div', { class: 'top-right' },
        h('button', { class: 'zukan-pill', type: 'button', onclick: () => nav('zukan') }, '図鑑 ', h('b', { id: 'zukan-count' }, store.ownedCount().toLocaleString('ja-JP'))),
        h('button', { id: 'mute', class: 'icon-btn', type: 'button', 'aria-label': '効果音', onclick: () => {
          store.data.muted = !store.data.muted;
          setMuted(store.data.muted);
          store.save();
        } }, store.data.muted ? '🔇' : '🔊'),
      ),
    ),
    h('main', { id: 'view' }),
    footer(),
  );
}

async function boot() {
  shell();
  store.subscribe(updateHeader);
  $('#view').appendChild(h('p', { class: 'loading' }, '読み込み中…'));
  try {
    await loadCommon(cat);
  } catch {
    $('#view').textContent = 'データを読み込めませんでした。再読み込みしてください。';
    return;
  }
  render();
  addEventListener('hashchange', render);
  // LR データは初回表示のあと裏で読む（読めたら流れるカードに LR を混ぜる）
  const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300));
  idle(() => loadRare(cat).then(() => { if (currentView() !== 'search' && !busy) render(); }).catch(() => {}));
}

boot();
