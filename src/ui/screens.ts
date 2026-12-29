import { sfx } from '../audio';
import {
  COMBO,
  DECO_DIV,
  ENDLESS_FROM,
  GOLDEN_TIP,
  MAX_SEALS,
  MUTATOR_ICON,
  MUTATOR_TEXT,
  PAY,
  PULSE_MIN,
  RULE_HINT,
  RULE_ICON,
  RULE_TEXT,
  SHOP,
  SPEED_BONUS,
  TELL_HINT,
  TELL_ICON,
  TELL_TEXT,
  UNLOCKS,
  type Mutator,
  FIRST,
  LAST,
} from '../game/data';
import { LANGS, detectLang, fmtNum, lang, setLang } from '../i18n';
import { countryName, flag } from '../net/country';
import { fetchTop, myCountry, online, type Entry, type Period } from '../net/leaderboard';
import { persist, save } from '../save';
import { $, $$, L, cr, esc, h } from './dom';

export function applyLanguage(code: string | null): void {
  setLang(detectLang(code));
}

let current: HTMLElement | null = null;

export function modalOpen(): boolean {
  return Boolean(current?.isConnected);
}

export function closeModal(): void {
  current?.remove();
  current = null;
}

function modal(inner: string, cls = ''): HTMLElement {
  closeModal();
  const el = h(
    `<div class="modal-back top"><div class="modal glass-strong ${cls}"><button class="x" aria-label="close">✕</button>${inner}</div></div>`,
  );
  document.getElementById('ui')!.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) closeModal();
  });
  $('.x', el).onclick = () => (sfx.click(), closeModal());
  current = el;
  sfx.click();
  return el;
}

// how to play
export function openHowto(): void {
  const unlockOf = (pred: (u: (typeof UNLOCKS)[number]) => boolean): number => UNLOCKS.find(pred)?.shift ?? 1;
  const sec = (title: string, body: string): string => `<section><h3>${title}</h3>${body}</section>`;
  const rules = (Object.keys(RULE_TEXT) as (keyof typeof RULE_TEXT)[])
    .map(
      (r) =>
        `<li><span class="ri">${RULE_ICON[r]}</span><div><span class="tag-s">${L('from_shift', { n: unlockOf((u) => u.rule === r) })}</span><b>${L(RULE_TEXT[r], { div: DECO_DIV })}</b><small>${L(RULE_HINT[r], { div: DECO_DIV })}</small></div></li>`,
    )
    .join('');
  const tells = (Object.keys(TELL_TEXT) as (keyof typeof TELL_TEXT)[])
    .map(
      (x) =>
        `<li><span class="ri">${TELL_ICON[x]}</span><div><span class="tag-s">${L('from_shift', { n: unlockOf((u) => u.tell === x) })}</span><b>${L(TELL_TEXT[x], { min: PULSE_MIN })}</b><small>${L(TELL_HINT[x], { name: `${FIRST[0]} ${LAST[0]}`, pulse: 18, min: PULSE_MIN })}</small></div></li>`,
    )
    .join('');

  const keys: [string, string][] = [
    ['A', L('admit')],
    ['D', L('deny')],
    ['P', L('purge')],
    ['S', L('sonar')],
    ['L', L('lamp')],
    ['T', L('thermal')],
    ['M / G / U', `${L('manifest')} / ${L('log')} / ${L('rules')}`],
    ['Esc', L('paused')],
  ];

  const shop = SHOP.map(
    (s) =>
      `<li><span class="ri">${s.icon}</span><div><b>${L(s.name)} · ${cr(s.price)}+</b><small>${L(s.desc)}</small></div></li>`,
  ).join('');
  const muts = (Object.keys(MUTATOR_TEXT) as Mutator[])
    .map((m) => `<li><span class="ri">${MUTATOR_ICON[m]}</span><div><b>${L(MUTATOR_TEXT[m])}</b></div></li>`)
    .join('');
  const body = [
    sec(L('g_goal_t'), `<p>${L('g_goal')}</p>`),
    sec(
      L('g_actions_t'),
      `<ul class="rules">
      <li><span class="ri ok">✓</span><div><b>${L('g_admit')}</b></div></li>
      <li><span class="ri warn">✕</span><div><b>${L('g_deny')}</b></div></li>
      <li><span class="ri bad">🌊</span><div><b>${L('g_purge')}</b></div></li></ul>`,
    ),
    sec(L('g_rules_t'), `<ul class="rules">${rules}</ul>`),
    sec(L('g_tells_t'), `<p>${L('g_tells')}</p><ul class="rules">${tells}</ul>`),
    sec(
      L('g_pay_t'),
      `<table class="pay"><thead><tr><th></th><th>${L('g_base')}</th></tr></thead><tbody>
      <tr><td>✓ ${L('admit')}</td><td class="mono">${cr(PAY.admit)}</td></tr>
      <tr><td>✕ ${L('deny')}</td><td class="mono">${cr(PAY.deny)}</td></tr>
      <tr><td>🌊 ${L('purge')}</td><td class="mono">${cr(PAY.purge)}</td></tr></tbody></table>
      <ul class="bul"><li>⭐ ${L('g_golden', { x: GOLDEN_TIP })}</li>
      <li>🔥 ${L('g_combo', { step: COMBO.step, bonus: COMBO.bonus, max: COMBO.max })}</li>
      <li>⚡ ${L('g_speed', { pct: SPEED_BONUS * 100 })}</li></ul>`,
    ),
    sec(
      L('g_mistakes_t'),
      `<ul class="bul"><li>💔 ${L('g_strike')}</li><li>🫧 ${L('g_soft')}</li><li>🛟 ${L('g_seals', { n: MAX_SEALS })}</li></ul>`,
    ),
    sec(L('g_shop_t'), `<ul class="rules">${shop}</ul>`),
    sec(L('g_events_t'), `<p>${L('g_events', { n: ENDLESS_FROM })}</p><ul class="rules">${muts}</ul>`),
    sec(L('g_daily_t'), `<p>${L('g_daily')}</p>`),
    sec(
      L('g_controls_t'),
      `<p>${L('g_controls')}</p><table class="keys">${keys.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</table>`,
    ),
  ].join('');
  modal(`<h2>${L('howto')}</h2><div class="howto">${body}</div>`, 'wide');
}

// leaderboard
export function openBoard(): void {
  let period: Period = 'week';
  let country = false;
  const el = modal(`<h2>${L('board')}</h2>
    <div class="seg"><button data-p="week" class="on">${L('lb_week')}</button><button data-p="all">${L('lb_all')}</button></div>
    ${online ? `<div class="seg"><button data-c="0" class="on">🌍 ${L('lb_world')}</button><button data-c="1">${flag(myCountry())} ${L('lb_country')}</button></div>` : ''}
    <div id="lb-list" class="lb"></div>
    <p class="muted small">${L('lb_reset')}</p>`);

  const load = async (): Promise<void> => {
    const list = $('#lb-list', el);
    list.innerHTML = '<div class="spinner"></div>';
    const c = country ? myCountry() : null;
    const rows: Entry[] | null = await fetchTop(period, c);
    if (!list.isConnected) return;
    if (!rows) {
      const local = save.runs
        .filter((r) => r.score > 0)
        .map((r) => ({ name: r.name, score: r.score, shift: r.shift, mine: true }));
      list.innerHTML = `<p class="muted small">${L('lb_offline')}</p>${table(local)}`;
      return;
    }
    list.innerHTML = rows.length ? table(rows) : `<p class="muted">${L('lb_empty')}</p>`;
  };

  const table = (rows: Entry[]): string =>
    rows.length
      ? `<ol>${rows
          .map(
            (r, i) =>
              `<li class="${r.mine ? 'me' : ''} ${i < 3 ? `top${i + 1}` : ''}"><span class="pos">${i + 1}</span><span class="nm">${flag(r.country)} ${esc(r.name)}${r.mine ? ` <em>${L('lb_you')}</em>` : ''}</span><span class="sh">${L('shift', { n: r.shift })}</span><b class="mono">${fmtNum(r.score)}</b></li>`,
          )
          .join('')}</ol>`
      : `<p class="muted">${L('lb_empty')}</p>`;

  $$('[data-p]', el).forEach((b) => {
    b.onclick = () => {
      period = b.dataset.p as Period;
      $$('[data-p]', el).forEach((x) => x.classList.toggle('on', x === b));
      void load();
    };
  });
  $$('[data-c]', el).forEach((b) => {
    b.onclick = () => {
      country = b.dataset.c === '1';
      $$('[data-c]', el).forEach((x) => x.classList.toggle('on', x === b));
      void load();
    };
  });
  const cc = myCountry();
  if (cc) $$('[data-c="1"]', el).forEach((b) => (b.title = countryName(cc, lang().code)));
  void load();
}

// settings
export function openSettings(onChange: () => void): void {
  const toggle = (id: string, label: string, on: boolean): string =>
    `<div class="set-row"><span>${label}</span><button id="${id}" class="switch ${on ? 'on' : ''}" aria-pressed="${on}"><i></i><em>${on ? L('on') : L('off')}</em></button></div>`;
  const el = modal(`<h2>${L('settings')}</h2>
    ${toggle('s-sound', L('sound'), save.sound)}
    ${toggle('s-music', L('music'), save.music)}
    <div class="set-row"><span>${L('quality')}</span><div class="seg small">${(
      ['auto', 'high', 'low'] as const
    )
      .map(
        (q) =>
          `<button data-q="${q}" class="${save.quality === q ? 'on' : ''}">${L(q === 'auto' ? 'q_auto' : q === 'high' ? 'q_high' : 'q_low')}</button>`,
      )
      .join('')}</div></div>
    <h3>${L('language')}</h3>
    <div class="langs">${LANGS.map((l) => `<button data-l="${l.code}" class="${lang().code === l.code ? 'on' : ''}">${l.native}</button>`).join('')}</div>`);
  $('#s-sound', el).onclick = () => {
    save.sound = !save.sound;
    persist();
    onChange();
    openSettings(onChange);
  };
  $('#s-music', el).onclick = () => {
    save.music = !save.music;
    persist();
    onChange();
    openSettings(onChange);
  };
  $$('[data-q]', el).forEach((b) => {
    b.onclick = () => {
      save.quality = b.dataset.q as 'auto' | 'high' | 'low';
      persist();
      onChange();
      openSettings(onChange);
    };
  });
  $$('[data-l]', el).forEach((b) => {
    b.onclick = () => {
      save.lang = b.dataset.l!;
      persist();
      setLang(save.lang);
      onChange();
      openSettings(onChange);
    };
  });
}
