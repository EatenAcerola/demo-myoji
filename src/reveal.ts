// 開封演出。レア度が高いほど豪華に。SSR / LR は特別演出。どこでもスキップ可。

import { RARITIES, RATES, type Rarity } from './config';
import type { Surname } from './data';
import { cardEl, miniCard } from './card';
import { h, vibrate } from './dom';
import { burst, clearFx, rain } from './fx';
import { sfx } from './sound';

export interface Pulled {
  s: Surname;
  isNew: boolean;
  count: number;
}

const idx = (r: Rarity) => RARITIES.indexOf(r);

const HINT_LABEL: Record<Rarity, string> = {
  N: '',
  R: 'R以上',
  SR: 'SR以上',
  SSR: 'SSR以上',
  LR: '？？？',
};

/** 札の色（ヒント）は本来のレア度か、それより低い色から始まって「昇格」する。下げるウソはつかない */
function startRarity(r: Rarity): Rarity {
  const x = Math.random();
  switch (r) {
    case 'N':
      return 'N';
    case 'R':
      return x < 0.3 ? 'N' : 'R';
    case 'SR':
      return x < 0.15 ? 'N' : x < 0.5 ? 'R' : 'SR';
    case 'SSR':
      return x < 0.3 ? 'R' : x < 0.7 ? 'SR' : 'SSR';
    case 'LR':
      return x < 0.2 ? 'R' : x < 0.6 ? 'SR' : 'SSR';
  }
}

class Seq {
  skipped = false;
  private wakers: (() => void)[] = [];
  skip() {
    this.skipped = true;
    this.wakers.splice(0).forEach((f) => f());
  }
  /** 待つ。スキップされたら true */
  async wait(ms: number): Promise<boolean> {
    if (this.skipped) return true;
    await new Promise<void>((res) => {
      const t = setTimeout(res, ms);
      this.wakers.push(() => {
        clearTimeout(t);
        res();
      });
    });
    return this.skipped;
  }
  /** タップか時間経過で進む */
  async tapOrWait(el: HTMLElement, ms: number): Promise<boolean> {
    if (this.skipped) return true;
    let done!: () => void;
    const p = new Promise<void>((res) => (done = res));
    const t = setTimeout(done, ms);
    const on = () => done();
    el.addEventListener('click', on, { once: true });
    this.wakers.push(done);
    await p;
    clearTimeout(t);
    el.removeEventListener('click', on);
    return this.skipped;
  }
}

function overlay() {
  const rays = h('div', { class: 'rays' });
  const stage = h('div', { class: 'stage' });
  const skip = h('button', { class: 'skip', type: 'button' }, 'スキップ ≫');
  const root = h('div', { class: 'overlay reveal', role: 'dialog', 'aria-modal': 'true' }, rays, stage, skip);
  document.body.appendChild(root);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => root.classList.add('in'));
  return { root, rays, stage, skip };
}

function close(root: HTMLElement) {
  root.classList.remove('in');
  root.classList.add('out');
  document.body.classList.remove('noscroll');
  clearFx();
  setTimeout(() => root.remove(), 250);
}

function ofuda(r: Rarity) {
  const label = h('div', { class: 'hint' }, HINT_LABEL[r]);
  const el = h(
    'div',
    { class: 'ofuda', 'data-r': r },
    h('div', { class: 'ofuda-paper' }, h('div', { class: 'ofuda-seal' }, h('span', null, '名')), h('div', { class: 'ofuda-lines' })),
    label,
  );
  return { el, label };
}

function setHint(o: { el: HTMLElement; label: HTMLElement }, r: Rarity) {
  o.el.dataset.r = r;
  o.label.textContent = HINT_LABEL[r];
  o.label.classList.remove('pop');
  void o.label.offsetWidth;
  if (HINT_LABEL[r]) o.label.classList.add('pop');
}

function shake(el: HTMLElement, strong = false) {
  el.classList.remove('shake', 'shake-strong');
  void el.offsetWidth;
  el.classList.add(strong ? 'shake-strong' : 'shake');
}

function flash(root: HTMLElement, kind: string = 'white') {
  const f = h('div', { class: 'flash ' + kind });
  root.appendChild(f);
  setTimeout(() => f.remove(), 700);
}

export interface SingleOpts {
  onShare: (s: Surname) => void;
  onAgain: (n: 1 | 10) => void;
}

function rateLine(r: Rarity) {
  return h('div', { class: `rate-line r-${r}` }, h('b', null, r), ` 排出率 ${Math.round(RATES[r] * 100)}%`);
}

export async function revealSingle(p: Pulled, opts: SingleOpts): Promise<void> {
  const { root, rays, stage, skip } = overlay();
  const seq = new Seq();
  skip.addEventListener('click', () => seq.skip());
  const r = p.s.rarity;

  await (async () => {
    const start = startRarity(r);
    const o = ofuda(start);
    stage.appendChild(o.el);
    o.el.classList.add('drop');
    sfx.drop();
    if (await seq.wait(550)) return;
    o.el.classList.add('charge');
    sfx.charge(idx(start));
    if (idx(r) >= 3) sfx.rollStart();
    if (await seq.wait(idx(r) >= 2 ? 650 : 380)) return;

    // 昇格
    const top = r === 'LR' ? 'SSR' : r;
    for (let i = idx(start) + 1; i <= idx(top); i++) {
      const nr = RARITIES[i];
      flash(root, 'r-' + nr);
      setHint(o, nr);
      shake(o.el, i >= 3);
      sfx.promote(i);
      vibrate(i >= 3 ? [40, 30, 60] : 30);
      root.dataset.glow = nr;
      if (await seq.wait(i >= 3 ? 750 : 520)) return;
    }
    if (r !== 'N' && idx(start) === idx(top)) {
      root.dataset.glow = top;
      setHint(o, top);
      if (await seq.wait(400)) return;
    }

    // LR：暗転 → 虹
    if (r === 'LR') {
      root.classList.add('blackout');
      sfx.boom();
      vibrate([80, 60, 120]);
      if (await seq.wait(900)) return;
      setHint(o, 'LR');
      o.el.dataset.r = 'LR';
      root.dataset.glow = 'LR';
      flash(root, 'rainbow');
      shake(o.el, true);
      sfx.promote(5);
      if (await seq.wait(1100)) return;
      root.classList.remove('blackout');
    }

    if (idx(r) >= 3) {
      shake(root, true);
      if (await seq.wait(250)) return;
    }
    // 開封
    o.el.classList.add('tear');
    sfx.tear();
    if (await seq.wait(260)) return;
  })();

  // 結果
  sfx.rollStop(idx(r) >= 3);
  stage.innerHTML = '';
  root.dataset.glow = r;
  if (idx(r) >= 3) rays.classList.add('on');
  flash(root, idx(r) >= 3 ? 'r-' + r : 'white');
  sfx.reveal(r);
  vibrate(idx(r) >= 3 ? [60, 40, 60, 40, 120] : 20);
  burst(r);
  if (idx(r) >= 3) setTimeout(() => rain(r, r === 'LR' ? 140 : 80), 300);
  skip.remove();

  const card = cardEl(p.s, { isNew: p.isNew, count: p.count });
  card.classList.add('appear');
  const wrap = h('div', { class: 'result-one' }, h('div', { class: 'tilt' }, card));
  const done = new Promise<void>((resolve) => {
    const again = (n: 1 | 10) => () => { close(root); resolve(); opts.onAgain(n); };
    const btns = h(
      'div',
      { class: 'result-actions' },
      h('div', { class: 'again-row' },
        h('button', { class: 'btn pull one', type: 'button', onclick: again(1) }, h('span', null, 'もう1回')),
        h('button', { class: 'btn pull ten pulse', type: 'button', onclick: again(10) }, h('span', null, '10連'), h('small', null, 'SR以上1枚確定')),
      ),
      h('div', { class: 'row' },
        h('button', { class: 'btn x', type: 'button', onclick: () => opts.onShare(p.s) }, '𝕏 でシェア'),
        h('button', { class: 'btn text', type: 'button', onclick: () => { close(root); resolve(); } }, '閉じる'),
      ),
    );
    wrap.append(rateLine(r), btns);
  });
  stage.appendChild(wrap);
  tilt(card);
  return done;
}

export interface TenOpts {
  onDetail: (p: Pulled) => void;
  onShare: (s: Surname) => void;
  onAgain: () => void;
}

export async function revealTen(list: Pulled[], opts: TenOpts): Promise<void> {
  const { root, rays, stage, skip } = overlay();
  const seq = new Seq();
  skip.addEventListener('click', () => seq.skip());
  const best = list.reduce<Rarity>((b, p) => (idx(p.s.rarity) > idx(b) ? p.s.rarity : b), 'N');

  sfx.drop();
  const grid = h('div', { class: 'ten-grid' });
  const tiles = list.map((p, i) => {
    const start = startRarity(p.s.rarity);
    const o = ofuda(start);
    o.el.classList.add('small');
    o.el.style.animationDelay = `${i * 40}ms`;
    const slot = h('div', { class: 'slot' }, o.el);
    grid.appendChild(slot);
    return { p, o, slot, start };
  });
  const head = h('div', { class: 'ten-head' }, h('span', null, '10連'), h('span', { class: 'chip' }, 'SR以上1枚確定'));
  stage.append(head, grid);

  await (async () => {
    if (await seq.wait(600)) return;
    // 予告：SSR以上が入っていれば、ときどき枠が光る（入っていないのに光ることはない）
    if (idx(best) >= 3 && Math.random() < 0.7) {
      root.dataset.glow = best === 'LR' && Math.random() < 0.5 ? 'LR' : 'SSR';
      flash(root, 'r-SSR');
      sfx.announce();
      vibrate([40, 30, 60]);
      head.appendChild(h('span', { class: 'chip gold pop' }, best === 'LR' && root.dataset.glow === 'LR' ? '？？？' : 'SSR以上'));
      if (await seq.wait(900)) return;
    }
    for (const t of tiles) {
      const r = t.p.s.rarity;
      const top = r === 'LR' ? 'SSR' : r;
      t.o.el.classList.add('charge');
      for (let i = idx(t.start) + 1; i <= idx(top); i++) {
        setHint(t.o, RARITIES[i]);
        shake(t.o.el, i >= 3);
        sfx.promote(i);
        if (await seq.wait(i >= 3 ? 420 : 240)) return;
      }
      if (r === 'LR') {
        root.classList.add('blackout');
        sfx.boom();
        vibrate([80, 60, 120]);
        if (await seq.wait(700)) return;
        setHint(t.o, 'LR');
        flash(root, 'rainbow');
        if (await seq.wait(600)) return;
        root.classList.remove('blackout');
      }
      flipTile(t);
      sfx.flip();
      if (idx(r) >= 2) {
        const rect = t.slot.getBoundingClientRect();
        burst(r, rect.left + rect.width / 2, rect.top + rect.height / 2, 0.4);
        sfx.reveal(r === 'SR' ? 'SR' : 'R');
      }
      if (idx(r) >= 3) {
        // カットイン
        const cut = h('div', { class: 'cutin' }, cardEl(t.p.s, { isNew: t.p.isNew }), h('div', { class: 'cutin-tap' }, 'タップで次へ'));
        root.appendChild(cut);
        rays.classList.add('on');
        root.dataset.glow = r;
        flash(root, 'r-' + r);
        sfx.reveal(r);
        vibrate([60, 40, 120]);
        burst(r);
        const sk = await seq.tapOrWait(cut, 2600);
        cut.remove();
        rays.classList.remove('on');
        if (sk) return;
      }
      if (await seq.wait(idx(r) >= 2 ? 260 : 150)) return;
    }
  })();

  // 結果まとめ
  root.classList.remove('blackout');
  tiles.forEach((t) => flipTile(t));
  root.dataset.glow = best;
  if (seq.skipped) {
    burst(best);
    sfx.reveal(best);
  }
  if (idx(best) >= 3) {
    rays.classList.add('on');
    rain(best, 60);
  }
  skip.remove();
  const newCount = list.filter((p) => p.isNew).length;
  const bestCard = list.reduce((b, p) => (idx(p.s.rarity) > idx(b.s.rarity) ? p : b), list[0]).s;
  tiles.forEach((t) => {
    t.slot.addEventListener('click', () => opts.onDetail(t.p));
  });
  return new Promise<void>((resolve) => {
    const sum = h(
      'div',
      { class: 'ten-sum' },
      h('div', { class: 'ten-stats' },
        newCount ? h('span', { class: 'new-count' }, `NEW ×${newCount}`) : null,
        h('span', { class: 'best r-' + best }, `最高 ${best}`),
      ),
      h('button', { class: 'btn pull ten big-ten pulse', type: 'button', onclick: () => { close(root); resolve(); opts.onAgain(); } }, h('span', null, 'もう10連'), h('small', null, 'SR以上1枚確定')),
      h('div', { class: 'row' },
        h('button', { class: 'btn x', type: 'button', onclick: () => opts.onShare(bestCard) }, '𝕏 でシェア'),
        h('button', { class: 'btn text', type: 'button', onclick: () => { close(root); resolve(); } }, '閉じる'),
      ),
    );
    stage.appendChild(sum);
  });
}

function flipTile(t: { p: Pulled; slot: HTMLElement; o: { el: HTMLElement } }) {
  if (t.slot.dataset.flipped) return;
  t.slot.dataset.flipped = '1';
  const m = miniCard(t.p.s, { isNew: t.p.isNew });
  m.classList.add('flipin');
  t.slot.innerHTML = '';
  t.slot.appendChild(m);
}

/** 指で傾くカード（PC はマウス） */
export function tilt(card: HTMLElement) {
  const move = (x: number, y: number) => {
    const r = card.getBoundingClientRect();
    const dx = (x - (r.left + r.width / 2)) / r.width;
    const dy = (y - (r.top + r.height / 2)) / r.height;
    card.style.setProperty('--rx', `${(-dy * 14).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${(dx * 14).toFixed(2)}deg`);
    card.style.setProperty('--mx', `${((dx + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${((dy + 0.5) * 100).toFixed(1)}%`);
  };
  card.addEventListener('pointermove', (e) => move(e.clientX, e.clientY));
  card.addEventListener('pointerleave', () => {
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  });
}

