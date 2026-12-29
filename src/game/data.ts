import type { Key } from '../i18n/locales/en';
import { Rng } from './rng';

// tuning constants
// Everything the How-to-play screen and the server-side anti-cheat need lives here.

/** Base pay for each correct decision, before shift bonuses, combo and speed. */
export const PAY = { admit: 10, deny: 15, purge: 25 } as const;
/** A golden Pearl Courier admitted correctly tips this many times the pay on top. */
export const GOLDEN_TIP = 3;
/** Combo multiplier: +STEP_BONUS every STEP correct decisions in a row, up to MAX. */
export const COMBO = { step: 3, bonus: 0.5, max: 4 } as const;
/** Answering instantly adds up to +50%; the bonus shrinks as the diver's air runs down. */
export const SPEED_BONUS = 0.5;
export const MAX_SEALS = 3;
/** Pause between two divers, seconds. */
export const GAP_SECONDS = 1.2;
/** The lock cycles while a diver walks in: no decision is possible during this time. */
export const CYCLE_SECONDS = 1.6;
/** Decompression rule: minutes must be at least depth ÷ DECO_DIV. */
export const DECO_DIV = 100;
/** A human heart beats at least this many times a minute. */
export const PULSE_MIN = 40;
/** Shift length in real seconds (00:00 → 06:00). */
export const shiftSeconds = (n: number): number => 75 + Math.min(n, 12) * 4;
export const DAILY_SECONDS = 150;
export const ENDLESS_FROM = 11;

// names (all fictional)
export const FIRST = [
  'Mara',
  'Teo',
  'Ilse',
  'Kofi',
  'Yara',
  'Bram',
  'Noor',
  'Sven',
  'Aiko',
  'Ravi',
  'Lena',
  'Otto',
  'Zuri',
  'Joel',
  'Mika',
  'Ines',
  'Dax',
  'Rhea',
  'Tomas',
  'Esme',
  'Kai',
  'Wren',
  'Nils',
  'Hana',
  'Pavel',
  'Lior',
  'Saga',
  'Iker',
  'Femi',
  'Juno',
  'Arlo',
  'Tess',
  'Emre',
  'Lumi',
  'Cyrus',
  'Vera',
];

export const LAST = [
  'Lind',
  'Okoro',
  'Varga',
  'Halden',
  'Moreno',
  'Kessler',
  'Abara',
  'Strand',
  'Ruiz',
  'Takeda',
  'Brandt',
  'Novak',
  'Quill',
  'Mendez',
  'Falk',
  'Osei',
  'Larkin',
  'Petrov',
  'Sato',
  'Wilde',
  'Castell',
  'Hartmann',
  'Ibsen',
  'Drago',
  'Rosen',
  'Kahale',
  'Marsh',
  'Tovar',
  'Ekberg',
  'Ndiaye',
];

/** Mini-sub call signs: two letters + two digits. */
export const SUB_LETTERS = ['KR', 'MV', 'TL', 'NX', 'OB', 'SH', 'VR', 'DK', 'AL', 'PE', 'GR', 'HU'];

export type Role = 'engineer' | 'biologist' | 'medic' | 'pilot' | 'cook' | 'welder' | 'geologist';
export const ROLES: Role[] = ['engineer', 'biologist', 'medic', 'pilot', 'cook', 'welder', 'geologist'];

/** Cargo seen on the X-ray. Some items get banned, one more every two shifts. */
export type Item =
  | 'wrench'
  | 'torch'
  | 'tin'
  | 'book'
  | 'camera'
  | 'radio'
  | 'gloves'
  | 'thermos'
  | 'sample'
  | 'eggs'
  | 'coral'
  | 'spores'
  | 'flare'
  | 'idol';

export const SAFE_ITEMS: Item[] = [
  'wrench',
  'torch',
  'tin',
  'book',
  'camera',
  'radio',
  'gloves',
  'thermos',
  'sample',
];

export const BANNABLE: Item[] = ['eggs', 'coral', 'spores', 'flare', 'idol'];

export const ITEM_ICON: Record<Item, string> = {
  wrench: '🔧',
  torch: '🔦',
  tin: '🥫',
  book: '📕',
  camera: '📷',
  radio: '📻',
  gloves: '🧤',
  thermos: '🧴',
  sample: '🧪',
  eggs: '🥚',
  coral: '🪸',
  spores: '🍄',
  flare: '🧨',
  idol: '🗿',
};

export const ITEM_NAME: Record<Item, Key> = {
  wrench: 'it_wrench',
  torch: 'it_torch',
  tin: 'it_tin',
  book: 'it_book',
  camera: 'it_camera',
  radio: 'it_radio',
  gloves: 'it_gloves',
  thermos: 'it_thermos',
  sample: 'it_sample',
  eggs: 'it_eggs',
  coral: 'it_coral',
  spores: 'it_spores',
  flare: 'it_flare',
  idol: 'it_idol',
};

export const bannedCount = (n: number): number => (n < 5 ? 0 : Math.min(3, 1 + Math.floor((n - 5) / 2)));

// rules, tells, events
export type Rule = 'manifest' | 'sub' | 'deco' | 'cargo';
export type Tell = 'sonar' | 'eyes' | 'twin' | 'bubbles' | 'thermal' | 'pulse';
export type Mutator = 'surge' | 'blackout' | 'leviathan' | 'silt';

export const RULE_TEXT: Record<Rule, Key> = {
  manifest: 'r_manifest',
  sub: 'r_sub',
  deco: 'r_deco',
  cargo: 'r_cargo',
};

/** Where the player checks each rule: shown in the rules tab, the shift intro and after a mistake. */
export const RULE_HINT: Record<Rule, Key> = {
  manifest: 'h_manifest',
  sub: 'h_sub',
  deco: 'h_deco',
  cargo: 'h_cargo',
};

export const RULE_ICON: Record<Rule, string> = { manifest: '📋', sub: '🔢', deco: '⏱', cargo: '🩻' };

export const TELL_TEXT: Record<Tell, Key> = {
  sonar: 't_sonar',
  eyes: 't_eyes',
  twin: 't_twin',
  bubbles: 't_bubbles',
  thermal: 't_thermal',
  pulse: 't_pulse',
};

export const TELL_HINT: Record<Tell, Key> = {
  sonar: 'th_sonar',
  eyes: 'th_eyes',
  twin: 'th_twin',
  bubbles: 'th_bubbles',
  thermal: 'th_thermal',
  pulse: 'th_pulse',
};

export const TELL_ICON: Record<Tell, string> = {
  sonar: '📡',
  eyes: '👁',
  twin: '👥',
  bubbles: '🫧',
  thermal: '🌡',
  pulse: '💓',
};

export const MUTATOR_TEXT: Record<Mutator, Key> = {
  surge: 'mut_surge',
  blackout: 'mut_blackout',
  leviathan: 'mut_leviathan',
  silt: 'mut_silt',
};

export const MUTATOR_ICON: Record<Mutator, string> = {
  surge: '🌀',
  blackout: '🌑',
  leviathan: '🐋',
  silt: '🌫',
};

/** What unlocks on which shift. From shift 11 the game is endless and only gets harder. */
export const UNLOCKS: { shift: number; rule?: Rule; tell?: Tell; memo: Key }[] = [
  { shift: 1, rule: 'manifest', memo: 'm_1' },
  { shift: 2, rule: 'sub', memo: 'm_2' },
  { shift: 3, rule: 'deco', memo: 'm_3' },
  { shift: 4, tell: 'sonar', memo: 'm_4' },
  { shift: 5, rule: 'cargo', memo: 'm_5' },
  { shift: 6, tell: 'eyes', memo: 'm_6' },
  { shift: 7, tell: 'twin', memo: 'm_7' },
  { shift: 8, tell: 'bubbles', memo: 'm_8' },
  { shift: 9, tell: 'thermal', memo: 'm_9' },
  { shift: 10, tell: 'pulse', memo: 'm_10' },
  { shift: ENDLESS_FROM, memo: 'm_endless' },
];

// shop
export type Boost = 'radio' | 'plush' | 'buoy' | 'seal';

export const SHOP: { id: Boost; icon: string; price: number; name: Key; desc: Key }[] = [
  { id: 'radio', icon: '📻', price: 60, name: 'sh_radio', desc: 'sh_radio_d' },
  { id: 'buoy', icon: '📡', price: 90, name: 'sh_buoy', desc: 'sh_buoy_d' },
  { id: 'plush', icon: '🐟', price: 120, name: 'sh_plush', desc: 'sh_plush_d' },
  { id: 'seal', icon: '🛟', price: 220, name: 'sh_seal', desc: 'sh_seal_d' },
];

/** Prices rise a little every shift so the shop stays a choice. */
export const shopPrice = (base: number, shift: number): number =>
  Math.round((base * (1 + Math.max(0, shift - 1) * 0.12)) / 5) * 5;
export const RADIO_PATIENCE = 1.3;
export const PLUSH_PAY = 1.3;
export const SURGE_PAY = 2;
export const SURGE_TIME = 0.7;

export interface Boosts {
  radio: boolean;
  plush: boolean;
  buoy: boolean;
}

export const noBoosts = (): Boosts => ({ radio: false, plush: false, buoy: false });

export interface ShiftConfig {
  shift: number;
  rules: Set<Rule>;
  tells: Tell[];
  newRule: Rule | null;
  newTell: Tell | null;
  memo: Key | null;
  driftChance: number;
  flawChance: number;
  goldenChance: number;
  patience: number; // seconds of air a diver has in the flooded lock
  seconds: number; // real seconds from 00:00 to 06:00
  subtle: number; // 0..1 chance a forgery is a near-miss (one letter or digit off)
  payMul: number;
  mutator: Mutator | null;
  banned: Item[];
  boosts: Boosts;
}

export function shiftConfig(shift: number, rng: Rng, boosts: Boosts, bannedOrder: Item[]): ShiftConfig {
  const rules = new Set<Rule>();
  const tells: Tell[] = [];
  let newRule: Rule | null = null;
  let newTell: Tell | null = null;
  let memo: Key | null = null;
  for (const u of UNLOCKS) {
    if (u.shift > shift) break;
    if (u.rule) rules.add(u.rule);
    if (u.tell) tells.push(u.tell);
    if (u.shift === shift) {
      newRule = u.rule ?? null;
      newTell = u.tell ?? null;
      memo = u.memo;
    }
  }

  let driftChance = tells.length ? Math.min(0.4, 0.2 + (shift - 4) * 0.025) : 0;
  let patience = Math.max(12, 32 - (shift - 1) * 1.6);
  let seconds = shiftSeconds(shift);
  let payMul = 1;

  let mutator: Mutator | null = null;
  if (shift >= ENDLESS_FROM && rng.chance(0.65))
    mutator = rng.pick<Mutator>(['surge', 'blackout', 'leviathan', 'silt']);
  if (mutator === 'surge') {
    seconds *= SURGE_TIME;
    payMul *= SURGE_PAY;
  }
  if (mutator === 'leviathan') driftChance = Math.min(0.6, driftChance * 1.7);
  if (mutator === 'silt') patience *= 0.7;
  if (mutator === 'blackout') patience *= 0.9;

  if (boosts.radio) patience *= RADIO_PATIENCE;
  if (boosts.plush) payMul *= PLUSH_PAY;

  return {
    shift,
    rules,
    tells,
    newRule,
    newTell,
    memo,
    driftChance,
    flawChance: shift <= 1 ? 0.28 : Math.min(0.46, 0.3 + shift * 0.014),
    goldenChance: shift >= 2 ? 0.05 : 0,
    patience,
    seconds,
    subtle: shift >= 7 ? Math.min(0.8, 0.25 + (shift - 7) * 0.08) : 0,
    payMul,
    mutator,
    banned: bannedOrder.slice(0, bannedCount(shift)),
    boosts,
  };
}

/** Daily dive: one long shift with everything unlocked, the same for every player on that date. */
export function dailyConfig(rng: Rng, bannedOrder: Item[]): ShiftConfig {
  const c = shiftConfig(10, rng, noBoosts(), bannedOrder);
  c.memo = null;
  c.newRule = null;
  c.newTell = null;
  c.seconds = DAILY_SECONDS;
  c.patience = 22;
  c.banned = bannedOrder.slice(0, 2);
  return c;
}

/** Most money one diver can possibly bring: golden admit, surge, plush, max combo, instant answer. */
export const MAX_PER_VISITOR =
  Math.max(PAY.admit * (1 + GOLDEN_TIP), PAY.deny, PAY.purge) *
  SURGE_PAY *
  PLUSH_PAY *
  COMBO.max *
  (1 + SPEED_BONUS);
