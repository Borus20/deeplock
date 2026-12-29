import './styles.css';
import { sfx } from './audio';
import { World } from './scene/world';
import { Run, Shift, comboMul, dailyNumber, type Outcome } from './game/session';
import {
  ENDLESS_FROM,
  ITEM_ICON,
  ITEM_NAME,
  MAX_SEALS,
  MUTATOR_ICON,
  MUTATOR_TEXT,
  RULE_HINT,
  RULE_ICON,
  RULE_TEXT,
  SHOP,
  TELL_HINT,
  TELL_ICON,
  TELL_TEXT,
  UNLOCKS,
  DECO_DIV,
  PULSE_MIN,
  shopPrice,
  type Tell,
  FIRST,
  LAST,
  GOLDEN_TIP,
} from './game/data';
import { randomLook, type Action, type Visitor } from './game/visitor';
import { Rng, hashString } from './game/rng';
import { fmtNum, t, type Key } from './i18n';
import { save, persist, recordDaily, recordRun, type RunStats } from './save';
import { $, $$, L, cr, esc, countUp, confetti, floatText, h } from './ui/dom';
import {
  beginRun,
  checkpoint,
  cleanName,
  fetchTop,
  flushPending,
  online,
  rankFor,
  submitScore,
} from './net/leaderboard';
import { PLAY_URL, isOfficialHost } from './config';
import { applyLanguage, openBoard, openHowto, openSettings, closeModal, modalOpen } from './ui/screens';

// setup
applyLanguage(save.lang);
sfx.soundOn = save.sound;
sfx.musicOn = save.music;

const world = new World($<HTMLCanvasElement>('#gl'));
world.autoQuality = save.quality === 'auto';
if (save.quality === 'low') world.setQuality('low', false);
world.onQualityDrop = () => {
  /* auto-quality kicked in: nothing to tell the player */
};

type State = 'title' | 'intro' | 'play' | 'shop' | 'over';
let state: State = 'title';
let run: Run | null = null;
let shift: Shift | null = null;
let paused = false;
let readyAt = 0;
let stats: RunStats = freshStats();
let pinging = false;
let lowAirTimer = 0;
let recordCelebrated = false;
let bestAtStart = 0;
let tutorial = 0; // 0 off, 1 find the name, 2 decide, 3 done
let bubbleUntil = 0;
const DEV = import.meta.env.DEV;
const params = new URLSearchParams(location.search);
const devSpeed = DEV ? Number(params.get('speed')) || 1 : 1;
if (DEV) (window as unknown as { world: World }).world = world;

function freshStats(): RunStats {
  return {
    decisions: 0,
    rt: [],
    untrusted: 0,
    webdriver: Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver),
  };
}

// HUD
const hud = h(`<div id="hud" class="hud" hidden>
  <header class="topbar">
    <div class="tb-shift glass">
      <div class="tb-row"><b id="h-shift"></b><span id="h-clock" class="mono">00:00</span></div>
      <div class="prog"><i id="h-prog"></i></div>
    </div>
    <div class="tb-score glass">
      <div class="score-line"><span id="h-score" class="mono">0</span><small>cr</small></div>
      <div id="h-combo" class="combo"><b>×1</b><div class="combo-bar"><i></i></div></div>
      <div id="h-record" class="rec-delta"></div>
    </div>
    <div class="tb-right glass">
      <div id="h-seals" class="seals" aria-label=""></div>
      <button id="b-sound" class="icon-btn" aria-label="sound"></button>
      <button id="b-pause" class="icon-btn" aria-label="pause">❚❚</button>
    </div>
  </header>
  <nav class="mtabs glass">
    <button data-m="tag" class="on"></button><button data-m="manifest"></button><button data-m="log"></button><button data-m="rules"></button>
  </nav>
  <aside id="p-left" class="panel">
    <section id="tag" class="card tag glass"></section>
    <section id="pulse" class="card pulse glass"><div class="card-h"><span class="lbl-pulse"></span><b id="pulse-val" class="mono"></b></div><canvas id="ecg" width="300" height="56"></canvas></section>
    <section id="cargo" class="card cargo glass"></section>
  </aside>
  <aside id="p-right" class="panel">
    <div class="card glass tabs-card">
      <nav class="tabs"><button data-tab="manifest" class="on"></button><button data-tab="log"></button><button data-tab="rules"></button></nav>
      <div class="tab-body" id="tb-manifest"></div>
      <div class="tab-body" id="tb-log" hidden></div>
      <div class="tab-body" id="tb-rules" hidden></div>
    </div>
  </aside>
  <div id="speech" class="speech" hidden></div>
  <div id="sonar-read" class="sonar-read" hidden></div>
  <div id="coach" class="coach" hidden></div>
  <footer class="controls">
    <div class="air"><div class="air-bar"><i id="h-air"></i></div><span id="h-air-lbl" class="air-lbl"></span></div>
    <div class="tools">
      <button id="t-sonar" class="tool"><span class="ic">📡</span><span class="tl"></span><kbd>S</kbd></button>
      <button id="t-lamp" class="tool"><span class="ic">🔦</span><span class="tl"></span><kbd>L</kbd></button>
      <button id="t-thermal" class="tool"><span class="ic">🌡</span><span class="tl"></span><kbd>T</kbd></button>
    </div>
    <div class="actions">
      <button id="a-deny" class="act deny"><span class="tl"></span><kbd>D</kbd></button>
      <button id="a-admit" class="act admit"><span class="tl"></span><kbd>A</kbd></button>
      <button id="a-purge" class="act purge"><span class="tl"></span><kbd>P</kbd></button>
    </div>
  </footer>
  <div id="verdict" class="verdict" hidden></div>
</div>`);
$('#ui').appendChild(hud);
const screen = h(`<div id="screen" class="screen"></div>`);
$('#ui').appendChild(screen);

function labelHud(): void {
  $('#h-air-lbl').textContent = t('air');
  $('.lbl-pulse').textContent = t('pulse');
  const m = $$('.mtabs button');
  m[0].textContent = t('tag');
  m[1].textContent = t('manifest');
  m[2].textContent = t('log');
  m[3].textContent = t('rules');
  const tb = $$('.tabs button');
  tb[0].textContent = t('manifest');
  tb[1].textContent = t('log');
  tb[2].textContent = t('rules');
  $('#t-sonar .tl').textContent = t('sonar');
  $('#t-lamp .tl').textContent = t('lamp');
  $('#t-thermal .tl').textContent = t('thermal');
  $('#a-admit .tl').textContent = t('admit');
  $('#a-deny .tl').textContent = t('deny');
  $('#a-purge .tl').textContent = t('purge');
  $('#h-seals').setAttribute('aria-label', t('seals'));
  soundIcon();
}

function soundIcon(): void {
  $('#b-sound').textContent = save.sound ? '🔊' : '🔇';
}

function setTab(tab: string): void {
  $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  for (const id of ['manifest', 'log', 'rules']) $(`#tb-${id}`).hidden = id !== tab;
}

function setMobileTab(m: string): void {
  document.body.dataset.m = m;
  $$('.mtabs button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  if (m !== 'tag') setTab(m);
}

$$('.tabs button').forEach((b) => (b.onclick = () => (sfx.click(), setTab(b.dataset.tab!))));
$$('.mtabs button').forEach((b) => (b.onclick = () => (sfx.click(), setMobileTab(b.dataset.m!))));
setMobileTab('tag');

function renderStatus(): void {
  if (!run) return;
  $('#h-score').textContent = fmtNum(run.score);
  const mul = run.comboMul;
  const combo = $('#h-combo');
  combo.querySelector('b')!.textContent = `×${mul}`;
  const into = run.combo % 3;
  (combo.querySelector('.combo-bar i') as HTMLElement).style.width =
    mul >= 4 ? '100%' : `${(into / 3) * 100}%`;
  combo.classList.toggle('hot', mul >= 2);
  combo.classList.toggle('max', mul >= 4);
  const seals = $('#h-seals');
  seals.innerHTML = Array.from(
    { length: MAX_SEALS },
    (_, i) => `<i class="seal ${i < run!.seals ? 'ok' : 'broken'}"></i>`,
  ).join('');
  renderRecord();
}

function renderRecord(): void {
  if (!run) return;
  const el = $('#h-record');
  if (run.mode === 'daily') {
    const best = save.daily?.num === dailyNumber() ? save.daily.score : 0;
    el.textContent = best ? `${t('record')}: ${cr(best)}` : '';
    el.className = 'rec-delta';
    return;
  }
  if (bestAtStart <= 0) {
    el.textContent = '';
    return;
  }
  const diff = bestAtStart - run.score;
  if (diff > 0) {
    el.textContent = t('to_record', { n: cr(diff) });
    el.className = `rec-delta ${diff < bestAtStart * 0.2 ? 'close' : ''}`;
  } else {
    el.textContent = t('record_pace');
    el.className = 'rec-delta beat';
    if (!recordCelebrated) {
      recordCelebrated = true;
      sfx.record();
      const r = el.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, 70);
    }
  }
}

function renderTag(v: Visitor | null): void {
  const tag = $('#tag');
  if (!v || !shift) {
    tag.innerHTML = `<div class="tag-empty"><div class="radar"></div><p>${L('waiting')}</p></div>`;
    tag.classList.remove('gold');
    $('#cargo').innerHTML = `<div class="card-h">${L('f_cargo')}</div><div class="xray empty"></div>`;
    return;
  }
  tag.classList.toggle('gold', v.golden);
  const deco = shift.cfg.rules.has('deco');
  const sub = shift.cfg.rules.has('sub');
  tag.innerHTML = `
    <div class="tag-h"><span class="logo">◈ MARROW</span><span>${L('tag')}</span><span class="tag-id mono">#${String(v.id).padStart(3, '0')}</span></div>
    <div class="tag-name">${esc(v.name)}</div>
    <div class="tag-role">${L(('role_' + v.role) as Key)}</div>
    ${v.golden ? `<div class="tag-gold">${L('gold_badge', { x: GOLDEN_TIP })}</div>` : ''}
    <dl class="fields">
      <div class="${sub ? '' : 'dim'}"><dt>${L('f_sub')}</dt><dd class="mono">${esc(v.sub)}</dd></div>
      <div class="${deco ? '' : 'dim'}"><dt>${L('f_depth')}</dt><dd class="mono">${L('unit_m', { n: v.depth })}</dd></div>
      <div class="${deco ? '' : 'dim'}"><dt>${L('f_deco')}</dt><dd class="mono">${L('unit_min', { n: v.deco })}</dd></div>
    </dl>
    <div class="holo"></div>`;
  tag.classList.remove('in');
  void tag.offsetWidth;
  tag.classList.add('in');
  const banned = new Set(shift.cfg.banned);
  $('#cargo').innerHTML = `<div class="card-h">${L('f_cargo')}</div><div class="xray">${v.cargo
    .map(
      (i) =>
        `<div class="item ${banned.has(i) ? 'is-banned' : ''}"><span class="ico">${ITEM_ICON[i]}</span><span class="nm">${L(ITEM_NAME[i])}</span></div>`,
    )
    .join('')}<i class="scanline"></i></div>`;
}

function renderManifest(): void {
  if (!shift) return;
  const seen = new Set(shift.log.map((l) => l.name));
  $('#tb-manifest').innerHTML = `<ul class="manifest">${shift.manifest
    .map((m) => {
      const [f, l] = m.name.split(' ');
      return `<li class="${seen.has(m.name) ? 'seen' : ''}"><span class="nm">${esc(f)} <b>${esc(l)}</b></span><span class="sub mono ${shift!.cfg.rules.has('sub') ? '' : 'dim'}">${esc(m.sub)}</span></li>`;
    })
    .join('')}</ul>`;
}

function renderLog(): void {
  if (!shift) return;
  const rows = [...shift.log].reverse();
  $('#tb-log').innerHTML = rows.length
    ? `<ul class="log">${rows.map((r) => `<li><span>${esc(r.name)}</span><em class="o-${r.out}">${L(('out_' + r.out) as Key)}</em></li>`).join('')}</ul>`
    : `<p class="muted">${L('log_empty')}</p>`;
}

function renderRules(): void {
  if (!shift) return;
  const c = shift.cfg;
  const rules = [...c.rules]
    .map(
      (r) =>
        `<li><span class="ri">${RULE_ICON[r]}</span><div><b>${L(RULE_TEXT[r], { div: DECO_DIV })}</b><small>${L(RULE_HINT[r], { div: DECO_DIV })}</small></div></li>`,
    )
    .join('');
  const banned = c.banned.length
    ? `<div class="banned"><h4>${L('banned')}</h4><div class="chips">${c.banned.map((i) => `<span class="chip bad">${ITEM_ICON[i]} ${L(ITEM_NAME[i])}</span>`).join('')}</div></div>`
    : '';
  const tells = c.tells.length
    ? `<h4>${L('signs')}</h4><ul class="rules">${c.tells.map((x) => `<li><span class="ri">${TELL_ICON[x]}</span><div><b>${L(TELL_TEXT[x], { min: PULSE_MIN })}</b></div></li>`).join('')}</ul>`
    : '';
  const ev = c.mutator
    ? `<div class="event-chip">${MUTATOR_ICON[c.mutator]} ${L(MUTATOR_TEXT[c.mutator])}</div>`
    : '';
  $('#tb-rules').innerHTML = `${ev}<ul class="rules">${rules}</ul>${banned}${tells}`;
}

function setupToolsFor(sh: Shift): void {
  const tells = new Set<Tell>(sh.cfg.tells);
  $('#t-sonar').hidden = !tells.has('sonar');
  $('#t-lamp').hidden = !tells.has('eyes');
  $('#t-thermal').hidden = !tells.has('thermal');
  $('.tools').hidden = !tells.size;
  $('#a-purge').hidden = !tells.size;
  $('#pulse').hidden = !tells.has('pulse');
  $('#cargo').hidden = !sh.cfg.rules.has('cargo');
  for (const [id, tell] of [
    ['#t-sonar', 'sonar'],
    ['#t-lamp', 'eyes'],
    ['#t-thermal', 'thermal'],
  ] as const) {
    $(id).classList.toggle('new', sh.cfg.newTell === tell);
  }
  $('#a-purge').classList.toggle('new', sh.cfg.newTell === 'sonar');
  $('#cargo').classList.toggle('new', sh.cfg.newRule === 'cargo');
  $('#pulse').classList.toggle('new', sh.cfg.newTell === 'pulse');
  world.setLamp(false);
  world.setThermal(false);
  $('#t-lamp').classList.remove('on');
  $('#t-thermal').classList.remove('on');
}

/** A new tool or card glows until the player first uses it: after that they know it. */
function learned(sel: string): void {
  $(sel).classList.remove('new');
}

function setActionsEnabled(on: boolean): void {
  for (const id of ['#a-admit', '#a-deny', '#a-purge', '#t-sonar']) $<HTMLButtonElement>(id).disabled = !on;
  hud.classList.toggle('cycling', !on);
}

// ECG
const ecg = $<HTMLCanvasElement>('#ecg');
const ecgCtx = ecg.getContext('2d')!;

function drawEcg(now: number): void {
  if ($('#pulse').hidden) return;
  const v = shift?.visitor;
  const w = ecg.width;
  const hh = ecg.height;
  ecgCtx.clearRect(0, 0, w, hh);
  ecgCtx.strokeStyle = 'rgba(77,252,255,.12)';
  ecgCtx.lineWidth = 1;
  for (let x = 0; x < w; x += 20) {
    ecgCtx.beginPath();
    ecgCtx.moveTo(x, 0);
    ecgCtx.lineTo(x, hh);
    ecgCtx.stroke();
  }
  if (!v || !shift?.ready) {
    $('#pulse-val').textContent = '--';
    return;
  }
  $('#pulse-val').textContent = t('unit_bpm', { n: v.pulse });
  const period = 60 / v.pulse;
  const span = 3; // seconds across the strip
  ecgCtx.strokeStyle = v.pulse < PULSE_MIN ? '#7aa7ff' : '#4dffa6';
  ecgCtx.lineWidth = 2;
  ecgCtx.shadowColor = ecgCtx.strokeStyle;
  ecgCtx.shadowBlur = 6;
  ecgCtx.beginPath();
  const t0 = now / 1000;
  for (let x = 0; x <= w; x += 2) {
    const time = t0 - span + (x / w) * span + v.id * 0.37;
    const ph = (((time % period) + period) % period) / period;
    const k = ph * period; // seconds into the beat
    let y = 0;
    if (k < 0.04) y = -0.15 * Math.sin((k / 0.04) * Math.PI);
    else if (k < 0.08) y = 0;
    else if (k < 0.1) y = 0.25;
    else if (k < 0.13) y = -1;
    else if (k < 0.16) y = 0.4;
    else if (k < 0.32 && k > 0.22) y = -0.2 * Math.sin(((k - 0.22) / 0.1) * Math.PI);
    ecgCtx.lineTo(x, hh / 2 + y * hh * 0.4 + Math.sin(time * 37) * 0.6);
  }
  ecgCtx.stroke();
  ecgCtx.shadowBlur = 0;
}

// flow
function showTitle(): void {
  state = 'title';
  run = null;
  shift = null;
  paused = false;
  hud.hidden = true;
  document.body.classList.remove('playing');
  world.clear();
  world.setCamera('menu');
  const rng = new Rng((Math.random() * 2 ** 32) >>> 0);
  world.spawn(randomLook(rng), { cold: false, eyes: false, sinks: false }, true);
  sfx.playMusic('menu');
  const today = dailyNumber();
  const dailyDone = save.daily?.num === today;
  const streak = save.streak.last >= today - 1 ? save.streak.count : 0;
  screen.innerHTML = `
    <div class="title">
      <div class="logo-wrap">
        <h1 class="logo" data-text="DEEPLOCK">DEEPLOCK</h1>
        <p class="tagline">${L('tagline')}</p>
      </div>
      <div class="menu-btns">
        <button id="b-play" class="btn primary big">${L('play')}<kbd>⏎</kbd></button>
        <button id="b-daily" class="btn daily">
          <span>${L('daily', { n: today })}</span>
          <small>${dailyDone ? L('daily_done', { score: cr(save.daily!.score) }) : streak ? `🔥 ${L('streak', { n: streak })}` : '☀'}</small>
        </button>
        <div class="row">
          <button id="b-howto" class="btn ghost">${L('howto')}</button>
          <button id="b-board" class="btn ghost">${L('board')}</button>
          <button id="b-settings" class="btn ghost icon" aria-label="${L('settings')}">⚙</button>
        </div>
      </div>
      ${save.bestScore ? `<p class="best">🏆 ${L('best', { score: cr(save.bestScore), shift: save.bestShift })}</p>` : ''}
      ${!isOfficialHost() && PLAY_URL ? `<a class="unofficial" href="${esc(PLAY_URL)}">${L('unofficial')}</a>` : ''}
    </div>`;
  $('#b-play').onclick = () => startRun('endless');
  $('#b-daily').onclick = () => startRun('daily');
  $('#b-howto').onclick = () => openHowto();
  $('#b-board').onclick = () => openBoard();
  $('#b-settings').onclick = () => openSettings(onSettingsChanged);
  hoverSounds(screen);
}

function onSettingsChanged(): void {
  sfx.setSound(save.sound);
  sfx.setMusic(save.music);
  world.autoQuality = save.quality === 'auto';
  if (save.quality !== 'auto') world.setQuality(save.quality, false);
  labelHud();
  if (state === 'title') showTitle();
  else if (shift) {
    renderTag(shift.visitor && shift.ready ? shift.visitor : shift.visitor);
    renderManifest();
    renderLog();
    renderRules();
    renderStatus();
  }
}

function hoverSounds(root: HTMLElement): void {
  $$('button', root).forEach((b) => b.addEventListener('pointerenter', () => sfx.hover()));
}

function startRun(mode: 'endless' | 'daily'): void {
  sfx.unlock();
  sfx.startAmbience();
  sfx.click();
  const seed =
    mode === 'daily' ? hashString(`deeplock-daily-${dailyNumber()}`) : (Math.random() * 2 ** 32) >>> 0;
  run = new Run(mode, seed);
  stats = freshStats();
  bestAtStart = save.bestScore;
  recordCelebrated = false;
  if (mode === 'endless') beginRun();
  if (DEV && params.get('shift')) run.shift = Math.max(0, Number(params.get('shift')) - 1);
  world.clear();
  nextShift();
}

function nextShift(): void {
  if (!run) return;
  shift = run.startShift();
  const c = shift.cfg;
  world.setEvents({
    blackout: c.mutator === 'blackout',
    silt: c.mutator === 'silt',
    leviathan: c.mutator === 'leviathan',
  });
  world.setCamera('wide');
  tutorial = !save.tutorialDone && run.mode === 'endless' && c.shift === 1 ? 1 : 0;
  showIntro();
}

function showIntro(): void {
  if (!run || !shift) return;
  state = 'intro';
  hud.hidden = true;
  const c = shift.cfg;
  const daily = run.mode === 'daily';
  const reveal = c.newRule
    ? {
        kind: L('new_rule'),
        icon: RULE_ICON[c.newRule],
        text: L(RULE_TEXT[c.newRule], { div: DECO_DIV }),
        hint: L(RULE_HINT[c.newRule], { div: DECO_DIV }),
      }
    : c.newTell
      ? {
          kind: L('new_tell'),
          icon: TELL_ICON[c.newTell],
          text: L(TELL_TEXT[c.newTell], { min: PULSE_MIN }),
          hint: L(TELL_HINT[c.newTell], { name: `${FIRST[0]} ${LAST[0]}`, pulse: 20, min: PULSE_MIN }),
        }
      : null;
  const checks = [
    ...[...c.rules].map((r) => `<li>${RULE_ICON[r]} ${L(RULE_TEXT[r], { div: DECO_DIV })}</li>`),
    ...c.tells.map((x) => `<li>${TELL_ICON[x]} ${L(TELL_TEXT[x], { min: PULSE_MIN })}</li>`),
  ].join('');
  screen.innerHTML = `
    <div class="intro glass-strong">
      <div class="intro-h"><span class="kicker">${daily ? '☀' : c.shift >= ENDLESS_FROM ? '∞' : `${c.shift}/10`}</span>
        <h2>${daily ? L('daily', { n: dailyNumber() }) : L('shift', { n: c.shift })}</h2></div>
      ${reveal ? `<div class="reveal"><div class="reveal-ic">${reveal.icon}</div><div><span class="kicker">${reveal.kind}</span><b>${reveal.text}</b><small>${reveal.hint}</small></div></div>` : ''}
      ${c.mutator ? `<div class="event-chip big">${MUTATOR_ICON[c.mutator]} <span><span class="kicker">${L('event')}</span>${L(MUTATOR_TEXT[c.mutator])}</span></div>` : ''}
      ${c.memo ? `<blockquote class="memo"><p id="memo-text"></p><cite>${L('chief')}</cite></blockquote>` : daily ? `<p class="memo-plain">${L('daily_intro')}</p>` : ''}
      ${c.banned.length ? `<div class="banned"><span class="kicker">${L('banned')}</span><div class="chips">${c.banned.map((i) => `<span class="chip bad">${ITEM_ICON[i]} ${L(ITEM_NAME[i])}</span>`).join('')}</div></div>` : ''}
      <details class="checklist" ${daily || c.shift >= ENDLESS_FROM ? 'open' : ''}><summary>${L('checklist')}</summary><ul>${checks}</ul></details>
      <button id="b-open" class="btn primary big">${L('open_lock')}<kbd>⏎</kbd></button>
    </div>`;
  if (reveal) setTimeout(() => sfx.unlock2(), 250);
  if (c.memo) typewriter($('#memo-text'), t(c.memo));
  $('#b-open').onclick = () => beginShift();
  hoverSounds(screen);
}

function typewriter(el: HTMLElement, text: string): void {
  let i = 0;
  const chars = [...text];

  const step = (): void => {
    if (!el.isConnected) return;
    i = Math.min(chars.length, i + 2);
    el.textContent = chars.slice(0, i).join('');
    if (i % 6 === 0) sfx.tick();
    if (i < chars.length) setTimeout(step, 16);
  };

  step();
}

function beginShift(): void {
  if (!run || !shift) return;
  sfx.click();
  screen.innerHTML = '';
  state = 'play';
  hud.hidden = false;
  document.body.classList.add('playing');
  sfx.playMusic('shift');
  labelHud();
  setupToolsFor(shift);
  renderTag(null);
  renderManifest();
  renderLog();
  renderRules();
  renderStatus();
  setActionsEnabled(false);
  $('#h-shift').textContent =
    run.mode === 'daily' ? t('daily', { n: dailyNumber() }) : t('shift', { n: shift.cfg.shift });
  setTab('manifest');
  if (tutorial === 1) coach(t('tut_1'), '#p-right');
}

function coach(text: string, target: string | null): void {
  const el = $('#coach');
  el.innerHTML = `<p>${esc(text)}</p><small>${L('tut_keys')}</small>`;
  el.hidden = false;
  $$('.coach-target').forEach((x) => x.classList.remove('coach-target'));
  if (target) $(target).classList.add('coach-target');
}

function endCoach(): void {
  $('#coach').hidden = true;
  $$('.coach-target').forEach((x) => x.classList.remove('coach-target'));
}

function onArrive(v: Visitor): void {
  const c = shift!.cfg;
  world.spawn(v.look, {
    cold: v.drift && v.tell === 'thermal',
    eyes: v.drift && v.tell === 'eyes',
    sinks: v.drift && v.tell === 'bubbles',
  });
  sfx.hatch();
  setTimeout(() => sfx.flood(), 150);
  renderTag(v);
  $('#sonar-read').hidden = true;
  setActionsEnabled(false);
  if (v.golden) {
    sfx.golden();
    floatText(t('golden_here'), innerWidth / 2, innerHeight * 0.3, 'gold');
  }
  $('#speech').hidden = true;
  world.setCamera('inspect');
  if (
    document.body.dataset.m !== 'tag' &&
    matchMedia('(max-width: 820px) and (orientation: portrait)').matches &&
    c.shift > 1
  )
    setMobileTab('tag');
}

function onReady(): void {
  readyAt = performance.now();
  // The diver speaks once he stands on the pad, so the bubble never drifts over the side panels.
  const v = shift?.visitor;
  if (v) {
    const sp = $('#speech');
    sp.textContent = t(v.line);
    sp.hidden = false;
    sp.classList.remove('pop');
    void sp.offsetWidth;
    sp.classList.add('pop');
    bubbleUntil = performance.now() + 3800;
  }
  setActionsEnabled(true);
  if (shift?.cfg.boosts.buoy && shift.cfg.tells.includes('sonar')) doSonar(true);
}

function doSonar(auto = false, ev?: Event): void {
  if (state !== 'play' || paused || !shift?.ready || pinging) return;
  if (ev && !ev.isTrusted) stats.untrusted++;
  const v = shift.visitor!;
  pinging = true;
  const echoes = v.drift && v.tell === 'sonar' ? 2 : 1;
  world.sonar(echoes);
  sfx.ping();
  const read = $('#sonar-read');
  read.hidden = false;
  read.className = 'sonar-read';
  read.textContent = t('pinging');
  const id = v.id;
  for (let i = 0; i < echoes; i++) {
    setTimeout(
      () => {
        sfx.echoBack(0);
        if (shift?.visitor?.id !== id) return;
        read.textContent = t('echoes', { n: i + 1 });
        read.classList.toggle('double', i === 1);
      },
      600 + i * 500,
    );
  }
  setTimeout(() => (pinging = false), 700 + echoes * 500);
  if (!auto) {
    sfx.click();
    learned('#t-sonar');
  }
}

function toggleLamp(ev?: Event): void {
  if (state !== 'play' || paused || $('#t-lamp').hidden) return;
  if (ev && !ev.isTrusted) stats.untrusted++;
  learned('#t-lamp');
  world.setLamp(!world.lamp);
  $('#t-lamp').classList.toggle('on', world.lamp);
  sfx.lamp(world.lamp);
  world.setCamera(world.lamp ? 'face' : 'inspect');
}

function toggleThermal(ev?: Event): void {
  if (state !== 'play' || paused || $('#t-thermal').hidden) return;
  if (ev && !ev.isTrusted) stats.untrusted++;
  learned('#t-thermal');
  world.setThermal(!world.thermal);
  $('#t-thermal').classList.toggle('on', world.thermal);
  sfx.thermal(world.thermal);
}

function decide(action: Exclude<Action, 'timeout'>, ev?: Event): void {
  if (state !== 'play' || paused || !run || !shift?.ready || world.busy) return;
  if (action === 'purge' && $('#a-purge').hidden) return;
  if (ev && !ev.isTrusted) stats.untrusted++;
  stats.rt.push(Math.round(performance.now() - readyAt));
  if (stats.rt.length > 400) stats.rt.shift();
  const v = shift.visitor!;
  const before = run.comboMul;
  if (action === 'purge') learned('#a-purge');
  // Cargo and pulse cards are read, not pressed: one decision with them on screen is enough.
  learned('#cargo');
  learned('#pulse');
  const out = run.resolve(shift, action);
  afterDecision(v, action, out, before);
}

function afterDecision(v: Visitor, action: Action, out: Outcome, mulBefore: number): void {
  if (!run || !shift) return;
  stats.decisions = run.decisions;
  const vd = out.verdict;
  $('#speech').hidden = true;
  setActionsEnabled(false);
  const head = world.headScreen() ?? { x: innerWidth / 2, y: innerHeight * 0.35 };

  if (vd.scare) {
    world.scare(() => {
      world.setCamera('wide');
    });
    sfx.scare();
    crack();
  } else if (action === 'purge') {
    world.exit('purge');
    sfx.purge();
  } else if (action === 'admit') {
    world.exit('admit');
    sfx.admit();
  } else {
    world.exit('deny');
    if (action === 'deny') sfx.deny();
  }
  if (!vd.scare) world.setCamera('wide');

  const total = out.pay + out.tip;
  if (vd.ok) {
    setTimeout(() => sfx.coin(run?.combo ?? 0), 120);
    floatText(`+${fmtNum(total)}`, head.x, head.y, out.tip ? 'gold big' : '');
    if (out.speed > 1.4) floatText(t('fast'), head.x + 70, head.y + 30, 'fast');
    if (out.tip) {
      sfx.golden();
      confetti(head.x, head.y, 50, ['#ffd23a', '#fff1a8', '#ffb300']);
    }
    const after = run.comboMul;
    if (after > mulBefore) {
      setTimeout(() => sfx.comboUp(after * 2), 200);
      floatText(t('combo_x', { x: after }), innerWidth / 2, innerHeight * 0.42, 'combo');
      const c = $('#h-combo');
      c.classList.remove('bump');
      void c.offsetWidth;
      c.classList.add('bump');
    }
    showVerdict(true, t(vd.msg), null);
  } else {
    if (vd.strike) {
      sfx.mistake();
      world.shake(0.3);
      world.flash(0xff1030, 0.28);
      floatText(t('seal_lost'), innerWidth / 2, innerHeight * 0.4, 'bad');
      document.body.classList.remove('hurt');
      void document.body.offsetWidth;
      document.body.classList.add('hurt');
    } else if (mulBefore > 1) sfx.deny();
    const why = vd.why ? t(vd.why, translateParams(vd.whyParams ?? {})) : null;
    showVerdict(
      false,
      t(vd.msg, translateParams(vd.whyParams ?? {})),
      why,
      v.drift ? (v.tell ? TELL_ICON[v.tell] : '') : '',
    );
  }

  renderStatus();
  renderLog();
  renderManifest();
  renderTag(null);
  $('#sonar-read').hidden = true;
  if (tutorial === 1) {
    tutorial = 2;
    coach(t('tut_2'), null);
    setTimeout(() => {
      if (tutorial === 2) endCoach();
    }, 4500);
  } else if (tutorial === 2 && shift.stats.processed >= 3) {
    tutorial = 3;
    endCoach();
  }

  if (run.over) {
    setTimeout(() => gameOver(), vd.scare ? 1900 : 1100);
    state = 'shop'; // freeze input while the last animation plays
  }
}

function translateParams(p: Record<string, string | number>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(p))
    out[k] =
      typeof v === 'string' && v.startsWith('it_')
        ? t(v as Key)
        : typeof v === 'number' && k !== 'need' && k !== 'deco' && k !== 'pulse' && k !== 'min'
          ? fmtNum(v)
          : v;
  return out;
}

let verdictTimer = 0;

function showVerdict(ok: boolean, msg: string, why: string | null, icon = ''): void {
  const el = $('#verdict');
  el.className = `verdict ${ok ? 'ok' : 'bad'}`;
  el.innerHTML = ok
    ? `<b>${esc(msg)}</b>`
    : `<b>${icon ? `<span class="vi">${icon}</span>` : ''}${esc(msg)}</b>${why ? `<p><span class="kicker">${L('next_time')}</span>${esc(why)}</p>` : ''}`;
  el.hidden = false;
  clearTimeout(verdictTimer);
  verdictTimer = window.setTimeout(() => (el.hidden = true), ok ? 1100 : 4200);
}

function crack(): void {
  const c = h(
    `<div class="crack"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M52 46 L30 10 M52 46 L80 4 M52 46 L96 40 M52 46 L88 88 M52 46 L46 98 M52 46 L8 72 M52 46 L2 30 M30 10 L18 2 M80 4 L92 14 M96 40 L100 52 M88 88 L98 80 M8 72 L0 82 M40 30 L28 34 M66 26 L74 34 M70 62 L80 58 M38 62 L30 70" /></svg></div>`,
  );
  $('#fx').appendChild(c);
  setTimeout(() => c.remove(), 1900);
}

function onTimeout(): void {
  if (!run || !shift?.visitor) return;
  const v = shift.visitor;
  const before = run.comboMul;
  const out = run.resolve(shift, 'timeout');
  stats.decisions = run.decisions;
  afterDecision(v, 'timeout', out, before);
}

function endShift(): void {
  if (!run || !shift) return;
  state = 'shop';
  hud.hidden = true;
  endCoach();
  world.setLamp(false);
  world.setThermal(false);
  world.setCamera('wide');
  sfx.shiftEnd();
  if (tutorial) {
    save.tutorialDone = true;
    persist();
  }
  const st = shift.stats;
  const clean = st.mistakes === 0 && st.processed > 0;
  let repaired = false;
  if (clean && run.seals < MAX_SEALS) {
    run.seals++;
    repaired = true;
  }
  if (run.mode === 'daily') return finishDaily();
  checkpoint(shift.cfg.shift, run.score);
  showShop(repaired, clean);
}

function teaser(nextShiftNo: number): string {
  const u = UNLOCKS.find((x) => x.shift === nextShiftNo);
  if (!u || (!u.rule && !u.tell)) return '';
  const icon = u.rule ? RULE_ICON[u.rule] : TELL_ICON[u.tell!];
  const kind = u.rule ? L('new_rule') : L('new_tell');
  return `<div class="teaser"><span class="kicker">${L('coming')}</span><div class="mystery"><span class="q">${icon}</span><b>${kind}</b><i>???</i></div></div>`;
}

function showShop(repaired: boolean, clean: boolean): void {
  if (!run || !shift) return;
  const st = shift.stats;
  const n = shift.cfg.shift;
  const stat = (k: Key, v: string, cls = ''): string =>
    `<div class="stat ${cls}"><span>${L(k)}</span><b data-v>${v}</b></div>`;
  screen.innerHTML = `
    <div class="shop glass-strong">
      <h2>${L('shift_done', { n })}</h2>
      <div class="stats">
        ${stat('st_processed', String(st.processed))}
        ${stat('st_correct', String(st.correct), 'good')}
        ${stat('st_mistakes', String(st.mistakes), st.mistakes ? 'bad' : '')}
        ${stat('st_combo', `×${comboMul(st.bestCombo)}`)}
        <div class="stat wide"><span>${L('st_earned')}</span><b id="earned" class="mono">0</b></div>
      </div>
      ${clean ? `<div class="clean">✨ ${repaired ? L('clean') : L('clean_full')}</div>` : ''}
      <div class="shop-h"><h3>${L('shop')}</h3><div class="wallet"><span>${L('wallet')}</span><b id="wallet" class="mono"></b></div></div>
      <p class="muted small">${L('shop_sub')}</p>
      <div class="items" id="items"></div>
      ${teaser(n + 1)}
      <button id="b-next" class="btn primary big">${L('next_shift')}<kbd>⏎</kbd></button>
    </div>`;
  countUp($('#earned'), st.earned, 900, (x) => cr(x));

  const renderItems = (): void => {
    if (!run) return;
    $('#wallet').textContent = cr(run.cash);
    $('#items').innerHTML = SHOP.map((it) => {
      const price = shopPrice(it.price, n);
      const owned =
        it.id === 'seal' ? run!.seals >= MAX_SEALS : run!.boosts[it.id as 'radio' | 'plush' | 'buoy'];
      const can = !owned && run!.cash >= price;
      const locked = it.id === 'buoy' && n + 1 < 4;
      return `<button class="item-card ${owned ? 'owned' : ''}" data-id="${it.id}" ${can && !locked ? '' : 'disabled'}>
        <span class="ic">${it.icon}</span><b>${L(it.name)}</b><small>${L(it.desc)}</small>
        <span class="price">${owned ? (it.id === 'seal' ? L('full') : `✓ ${L('bought')}`) : cr(price)}</span></button>`;
    }).join('');
    $$('.item-card', $('#items')).forEach((b) => {
      b.onclick = () => {
        if (!run) return;
        const it = SHOP.find((x) => x.id === b.dataset.id)!;
        const price = shopPrice(it.price, n);
        if (run.cash < price) return;
        run.cash -= price;
        if (it.id === 'seal') run.seals = Math.min(MAX_SEALS, run.seals + 1);
        else run.boosts[it.id] = true;
        sfx.coin(6);
        const r = b.getBoundingClientRect();
        confetti(r.left + r.width / 2, r.top + r.height / 2, 24);
        renderItems();
      };
    });
  };

  renderItems();
  $('#b-next').onclick = () => (sfx.click(), nextShift());
  hoverSounds(screen);
}

function shareText(): string {
  if (!run) return '';
  const url = PLAY_URL || location.href.split('?')[0];
  if (run.mode === 'daily') {
    const rows: string[] = [];
    for (let i = 0; i < run.emojis.length; i += 8) rows.push(run.emojis.slice(i, i + 8).join(''));
    const streak = save.streak.count > 1 ? ` · 🔥${save.streak.count}` : '';
    return `🌊 DEEPLOCK · ${t('daily', { n: dailyNumber() })}\n${cr(run.score)} · ×${comboMul(run.bestCombo)}${streak}\n${rows.join('\n')}\n${url}`;
  }
  return `🌊 DEEPLOCK · ${t('shift', { n: run.shift })} · ${cr(run.score)}\n${run.emojis.slice(-16).join('')}\n${url}`;
}

async function share(btn: HTMLElement): Promise<void> {
  const text = shareText();
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    btn.textContent = t('copied');
  } catch {
    /* share sheet closed */
  }
}

function gameOver(): void {
  if (!run) return;
  if (run.mode === 'daily') return finishDaily();
  state = 'over';
  hud.hidden = true;
  endCoach();
  world.setLamp(false);
  world.setThermal(false);
  world.setCamera('wide');
  sfx.gameOver();
  sfx.playMusic('menu');
  const r = run;
  const best = save.bestScore;
  const isBest = recordRun(r.score, r.shift);
  const diff = best - r.score;
  const near = !isBest && diff > 0 && diff <= Math.max(60, best * 0.2);
  const canSubmit = online && r.score > 0;
  screen.innerHTML = `
    <div class="over glass-strong ${isBest ? 'best' : ''}">
      <h2 class="glitch" data-text="${L('over')}">${L('over')}</h2>
      <p class="muted">${L('over_sub', { n: r.shift })}</p>
      <div class="final"><b id="final" class="mono">0</b><small>cr</small></div>
      ${isBest ? `<div class="newrec">🏆 ${L('new_record')}</div>` : near ? `<div class="near">${L('near', { n: cr(diff) })}</div>` : best ? `<p class="muted">${L('your_record', { n: cr(Math.max(best, r.score)) })}</p>` : ''}
      <p id="rank" class="rank"></p>
      ${canSubmit && !save.nick ? `<form id="nick" class="nick"><label>${L('nick_ask')}</label><div><input id="nick-in" maxlength="16" placeholder="${L('nick_ph')}" autocomplete="nickname"><button class="btn">${L('save_name')}</button></div></form>` : ''}
      <div class="emoji-strip">${r.emojis.slice(-24).join('')}</div>
      <button id="b-again" class="btn primary big pulse">${L('again')}<kbd>⏎</kbd></button>
      <div class="row">
        <button id="b-share" class="btn ghost">${L('share')}</button>
        <button id="b-board2" class="btn ghost">${L('board')}</button>
        <button id="b-menu" class="btn ghost">${L('menu')}</button>
      </div>
    </div>`;
  countUp($('#final'), r.score, 1200);
  if (isBest && r.score > 0) {
    setTimeout(() => {
      sfx.record();
      confetti(innerWidth / 2, innerHeight * 0.35, 120);
    }, 900);
  }

  const fillRank = async (): Promise<void> => {
    const rank = await rankFor(r.score);
    if (!rank || !$('#rank').isConnected) return;
    let txt = t('rank', { n: rank });
    const top = await fetchTop('week', null, 50);
    const above = top?.filter((e) => e.score > r.score && !e.mine).pop();
    if (above) txt += ` · ${t('rank_next', { n: cr(above.score - r.score + 1), r: rank - 1 })}`;
    $('#rank').textContent = txt;
  };

  if (canSubmit && save.nick) void submitScore(r.score, r.shift, stats).then(fillRank);
  const nick = $('#nick');
  if (nick) {
    nick.onsubmit = (e) => {
      e.preventDefault();
      const name = cleanName($<HTMLInputElement>('#nick-in').value);
      if (!name) return;
      save.nick = name;
      persist();
      nick.remove();
      void submitScore(r.score, r.shift, stats).then(fillRank);
    };
  }
  $('#b-again').onclick = () => startRun('endless');
  $('#b-share').onclick = (e) => void share(e.currentTarget as HTMLElement);
  $('#b-board2').onclick = () => openBoard();
  $('#b-menu').onclick = () => (sfx.click(), showTitle());
  hoverSounds(screen);
}

function finishDaily(): void {
  if (!run) return;
  state = 'over';
  hud.hidden = true;
  endCoach();
  world.setLamp(false);
  world.setThermal(false);
  world.setCamera('wide');
  sfx.playMusic('menu');
  const num = dailyNumber();
  const prev = save.daily?.num === num ? save.daily.score : 0;
  recordDaily(num, run.score);
  if (run.score > prev)
    setTimeout(() => (sfx.record(), confetti(innerWidth / 2, innerHeight * 0.35, 90)), 700);
  else sfx.shiftEnd();
  const rows: string[] = [];
  for (let i = 0; i < run.emojis.length; i += 8) rows.push(run.emojis.slice(i, i + 8).join(''));
  screen.innerHTML = `
    <div class="over glass-strong daily-over">
      <h2>${L('daily_over')}</h2>
      <p class="muted">${L('daily', { n: num })} · 🔥 ${L('streak', { n: save.streak.count })}</p>
      <div class="final"><b id="final" class="mono">0</b><small>cr</small></div>
      <div class="emoji-grid">${rows.map((r) => `<div>${r}</div>`).join('')}</div>
      <p class="muted small">${L('daily_again')}</p>
      <button id="b-share" class="btn primary big">${L('share')}</button>
      <div class="row">
        <button id="b-again" class="btn ghost">${L('play')}</button>
        <button id="b-menu" class="btn ghost">${L('menu')}</button>
      </div>
    </div>`;
  countUp($('#final'), run.score, 1100);
  $('#b-share').onclick = (e) => void share(e.currentTarget as HTMLElement);
  $('#b-again').onclick = () => startRun('endless');
  $('#b-menu').onclick = () => (sfx.click(), showTitle());
  hoverSounds(screen);
}

// pause
function setPaused(p: boolean): void {
  if (state !== 'play') return;
  paused = p;
  if (p) {
    const el = h(`<div id="pause" class="modal-back"><div class="modal glass-strong small">
      <h2>${L('paused')}</h2>
      <button id="p-resume" class="btn primary big">${L('resume')}</button>
      <button id="p-howto" class="btn ghost">${L('howto')}</button>
      <button id="p-settings" class="btn ghost">${L('settings')}</button>
      <button id="p-quit" class="btn ghost danger">${L('quit')}</button>
    </div></div>`);
    $('#ui').appendChild(el);
    $('#p-resume').onclick = () => setPaused(false);
    $('#p-howto').onclick = () => openHowto();
    $('#p-settings').onclick = () => openSettings(onSettingsChanged);
    $('#p-quit').onclick = () => {
      $('#pause')?.remove();
      paused = false;
      if (run) run.seals = 0;
      gameOver();
    };
  } else {
    $('#pause')?.remove();
  }
}

// input
$('#a-admit').onclick = (e) => decide('admit', e);
$('#a-deny').onclick = (e) => decide('deny', e);
$('#a-purge').onclick = (e) => decide('purge', e);
$('#t-sonar').onclick = (e) => doSonar(false, e);
$('#t-lamp').onclick = (e) => toggleLamp(e);
$('#t-thermal').onclick = (e) => toggleThermal(e);
$('#b-pause').onclick = () => setPaused(!paused);
$('#b-sound').onclick = () => {
  save.sound = !save.sound;
  persist();
  sfx.setSound(save.sound);
  soundIcon();
};

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (modalOpen()) {
    if (k === 'escape') closeModal();
    return;
  }
  if (k === 'escape' && state === 'play') return setPaused(!paused);
  if (k === 'enter' || k === ' ') {
    if (state === 'title' && k === 'enter') return startRun('endless');
    if (state === 'intro') return beginShift();
    if (state === 'shop' && $('#b-next')) return (sfx.click(), nextShift());
    if (state === 'over' && $('#b-again')) return startRun('endless');
  }
  if (state === 'over' && k === 'r') return startRun('endless');
  if (state !== 'play' || paused || e.repeat) return;
  if (k === 'a') decide('admit', e);
  else if (k === 'd') decide('deny', e);
  else if (k === 'p' || k === 'x') decide('purge', e);
  else if (k === 's' || k === 'q') doSonar(false, e);
  else if (k === 'l') toggleLamp(e);
  else if (k === 't') toggleThermal(e);
  else if (k === 'm') setTab('manifest');
  else if (k === 'g') setTab('log');
  else if (k === 'u') setTab('rules');
});

// The first touch anywhere starts the audio (browsers require a gesture).
const unlockAudio = (): void => {
  sfx.unlock();
  sfx.startAmbience();
  if (state === 'title') sfx.playMusic('menu');
};

addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'play' && !paused) setPaused(true);
});

// loop
let last = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000) * devSpeed;
  last = now;
  if (state === 'play' && !paused && shift && run && !world.busy && !modalOpen()) {
    const ev = shift.tick(dt);
    if (ev === 'arrive') onArrive(shift.visitor!);
    else if (ev === 'ready') onReady();
    else if (ev === 'timeout') onTimeout();
    const v = shift.visitor;
    $('#h-clock').textContent = shift.clock;
    $('#h-prog').style.width = `${shift.progress * 100}%`;
    sfx.intensity = shift.progress;
    const air = v && shift.ready ? Math.max(0, shift.airLeft / v.patience) : v ? 1 : 0;
    const airEl = $('#h-air');
    airEl.style.width = `${air * 100}%`;
    airEl.classList.toggle('low', air < 0.3);
    if (v && shift.ready && air < 0.25) {
      lowAirTimer -= dt;
      if (lowAirTimer <= 0) {
        sfx.heartbeat();
        lowAirTimer = 0.8;
      }
    }
    if (shift.finished && state === 'play') endShift();
  }
  // Speech bubble follows the diver's head.
  const sp = $('#speech');
  if (!sp.hidden) {
    const p = world.headScreen();
    if (!p || now > bubbleUntil) sp.hidden = true;
    else {
      sp.style.left = `${Math.max(150, Math.min(innerWidth - 150, p.x))}px`;
      sp.style.top = `${p.y}px`;
    }
  }
  drawEcg(now);
  world.render();
  requestAnimationFrame(frame);
}

if (DEV) {
  (window as unknown as { __dl: unknown }).__dl = {
    get run() {
      return run;
    },
    get shift() {
      return shift;
    },
    get world() {
      return world;
    },
    get state() {
      return state;
    },
    decide: (a: 'admit' | 'deny' | 'purge') => decide(a),
  };
}

labelHud();
showTitle();
$('#boot')?.remove();
requestAnimationFrame(frame);
void flushPending();
