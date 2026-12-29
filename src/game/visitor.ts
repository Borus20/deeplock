import type { Key } from '../i18n/locales/en';
import {
  BANNABLE,
  DECO_DIV,
  FIRST,
  ITEM_NAME,
  LAST,
  PAY,
  PULSE_MIN,
  RULE_HINT,
  ROLES,
  SAFE_ITEMS,
  SUB_LETTERS,
  TELL_HINT,
  type Item,
  type Role,
  type Rule,
  type ShiftConfig,
  type Tell,
} from './data';
import { Rng } from './rng';

/** How a diver looks. The 3D model is built from these numbers. */
export interface Look {
  suit: number; // index into suit palette
  trim: number;
  skin: number;
  hair: number;
  hairStyle: number; // 0 bald, 1 short, 2 bun, 3 long, 4 mohawk
  helmet: number; // 0 bubble, 1 dome with grille, 2 visor
  tank: number; // 0 single, 1 twin
  height: number; // 0.9 .. 1.1
  build: number; // 0.9 .. 1.15
  golden: boolean;
}

export interface ManifestEntry {
  name: string;
  sub: string;
}

export interface LogEntry {
  name: string;
  out: 'in' | 'out' | 'purged' | 'gone';
}

export interface Visitor {
  id: number;
  drift: boolean;
  tell: Tell | null;
  flaw: Rule | null;
  golden: boolean;
  look: Look;
  name: string;
  role: Role;
  sub: string;
  depth: number; // metres the sub came from
  deco: number; // decompression minutes logged
  cargo: Item[];
  pulse: number;
  line: Key;
  patience: number;
  /** Driftborn "twin" copies someone who already came through tonight. */
  twinOf: string | null;
}

export type Action = 'admit' | 'deny' | 'purge' | 'timeout';

export interface Verdict {
  ok: boolean;
  strike: boolean;
  scare: boolean; // a Driftborn got in: jump scare
  returns: boolean; // a denied Driftborn is still out there and will try again
  msg: Key;
  why: Key | null; // what the player should have checked (shown after a mistake)
  whyParams?: Record<string, string | number>;
  base: number;
  emoji: string; // for the daily share card
}

const HUMAN_LINES: Key[] = ['l_h1', 'l_h2', 'l_h3', 'l_h4', 'l_h5', 'l_h6', 'l_h7', 'l_h8', 'l_h9', 'l_h10'];
const DRIFT_LINES: Key[] = ['l_d1', 'l_d2', 'l_d3', 'l_d4', 'l_d5', 'l_d6'];
const GOLD_LINES: Key[] = ['l_g1', 'l_g2'];

const SIMILAR: Record<string, string> = {
  a: 'e',
  e: 'a',
  i: 'y',
  y: 'i',
  o: 'u',
  u: 'o',
  n: 'm',
  m: 'n',
  k: 'c',
  c: 'k',
  s: 'z',
  z: 's',
  v: 'w',
  w: 'v',
  r: 'l',
  l: 'r',
  t: 'd',
  d: 't',
  b: 'p',
  p: 'b',
  g: 'q',
  f: 'v',
  h: 'n',
};

/** Change one letter for a similar-looking one: "Lind" -> "Lynd". */
export function nearMiss(word: string, rng: Rng): string {
  const idx: number[] = [];
  for (let i = 1; i < word.length; i++) if (SIMILAR[word[i].toLowerCase()]) idx.push(i);
  if (!idx.length) return word + 'e';
  const i = rng.pick(idx);
  return word.slice(0, i) + SIMILAR[word[i].toLowerCase()] + word.slice(i + 1);
}

function randomSub(rng: Rng): string {
  return `${rng.pick(SUB_LETTERS)}-${rng.int(1, 9)}${rng.int(0, 9)}`;
}

/** A sub code that is close to the real one but wrong: swapped digits, one digit off, or other letters. */
function wrongSub(real: string, subtle: boolean, rng: Rng): string {
  const [l, d] = real.split('-');
  for (let tries = 0; tries < 20; tries++) {
    let s: string;
    if (subtle) {
      const r = rng.int(0, 2);
      if (r === 0 && d[0] !== d[1] && d[1] !== '0') s = `${l}-${d[1]}${d[0]}`;
      else if (r === 1) s = `${l}-${d[0]}${(Number(d[1]) + rng.int(1, 8)) % 10}`;
      else s = `${rng.pick(SUB_LETTERS.filter((x) => x !== l))}-${d}`;
    } else s = randomSub(rng);
    if (s !== real) return s;
  }
  return `${l}-${d[0]}${(Number(d[1]) + 1) % 10}`;
}

export function randomLook(rng: Rng): Look {
  return {
    suit: rng.int(0, 7),
    trim: rng.int(0, 4),
    skin: rng.int(0, 5),
    hair: rng.int(0, 6),
    hairStyle: rng.int(0, 4),
    helmet: rng.int(0, 2),
    tank: rng.int(0, 1),
    height: 0.92 + rng.next() * 0.16,
    build: 0.92 + rng.next() * 0.2,
    golden: false,
  };
}

/** Tonight's expected arrivals, sorted by surname so the player can look names up quickly. */
export function makeManifest(size: number, rng: Rng): ManifestEntry[] {
  const names = new Set<string>();
  const out: ManifestEntry[] = [];
  const subs = new Set<string>();
  while (out.length < size) {
    const name = `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
    if (names.has(name)) continue;
    let sub = randomSub(rng);
    while (subs.has(sub)) sub = randomSub(rng);
    names.add(name);
    subs.add(sub);
    out.push({ name, sub });
  }
  return out.sort(
    (a, b) => a.name.split(' ')[1].localeCompare(b.name.split(' ')[1]) || a.name.localeCompare(b.name),
  );
}

function validDeco(depth: number, rng: Rng): number {
  return Math.ceil(depth / DECO_DIV) + rng.int(0, 9);
}

function cargoFor(cfg: ShiftConfig, rng: Rng, banned: boolean): Item[] {
  const n = rng.int(2, 4);
  // Items banned on later shifts still show up while they are allowed, so the X-ray is never a giveaway.
  const allowed = [...SAFE_ITEMS, ...BANNABLE.filter((b) => !cfg.banned.includes(b))];
  const items = rng.shuffle([...allowed]).slice(0, n);
  if (banned && cfg.banned.length) items[rng.int(0, items.length - 1)] = rng.pick(cfg.banned);
  return items;
}

export interface GenState {
  manifest: ManifestEntry[];
  used: Set<string>; // manifest names already taken by a visitor
  log: LogEntry[];
  /** Driftborn that were denied (not purged) come back later in the shift. */
  returning: number;
  nextId: number;
}

export function makeVisitor(cfg: ShiftConfig, st: GenState, rng: Rng): Visitor {
  const unused = st.manifest.filter((m) => !st.used.has(m.name));
  const seen = new Set(st.log.map((l) => l.name));
  const forceDrift = st.returning > 0 && cfg.tells.length > 0;
  const drift = forceDrift || (cfg.tells.length > 0 && rng.chance(cfg.driftChance));
  if (forceDrift) st.returning--;
  const subtle = rng.chance(cfg.subtle);
  const id = st.nextId++;
  const depth = rng.int(6, 34) * 100;
  const pulseHuman = rng.int(58, 118);

  if (drift) {
    const listed = new Set(st.manifest.map((m) => m.name));
    const twins = st.log.filter((l) => listed.has(l.name));
    let options = [...cfg.tells];
    if (!twins.length) options = options.filter((t) => t !== 'twin');
    if (!unused.length && twins.length && cfg.tells.includes('twin')) options = ['twin'];
    const tell: Tell = options.length ? rng.pick(options) : cfg.tells[0];
    let entry: ManifestEntry;
    let twinOf: string | null = null;
    if (tell === 'twin') {
      const prev = rng.pick(twins);
      entry = st.manifest.find((m) => m.name === prev.name)!;
      twinOf = prev.name;
    } else {
      // Copies someone who is expected tonight. The real one never arrives.
      entry = unused.length ? rng.pick(unused) : rng.pick(st.manifest);
      st.used.add(entry.name);
    }
    return {
      id,
      drift: true,
      tell,
      flaw: null,
      golden: false,
      look: randomLook(rng),
      name: entry.name,
      role: rng.pick(ROLES),
      sub: entry.sub,
      depth,
      deco: validDeco(depth, rng),
      cargo: cargoFor(cfg, rng, false),
      pulse: tell === 'pulse' ? rng.int(6, 26) : pulseHuman,
      line: rng.pick(DRIFT_LINES),
      patience: cfg.patience * (0.9 + rng.next() * 0.2),
      twinOf,
    };
  }

  // A human. Sometimes exactly one thing about their papers is wrong.
  let flaw: Rule | null = null;
  if (!unused.length) flaw = 'manifest';
  else if (rng.chance(cfg.flawChance)) flaw = rng.pick([...cfg.rules]);
  if (flaw === 'cargo' && !cfg.banned.length) flaw = 'manifest';

  const entry = unused.length ? rng.pick(unused) : rng.pick(st.manifest);
  let name = entry.name;
  let sub = entry.sub;
  let deco = validDeco(depth, rng);
  if (flaw !== 'manifest') st.used.add(entry.name);

  switch (flaw) {
    case 'manifest': {
      // Not on the list: a stranger, or (later) a name one letter off from someone who is.
      const taken = new Set([...st.manifest.map((m) => m.name), ...seen]);
      for (let tries = 0; tries < 30; tries++) {
        const [f, l] = entry.name.split(' ');
        name = subtle
          ? rng.chance(0.5)
            ? `${f} ${nearMiss(l, rng)}`
            : `${nearMiss(f, rng)} ${l}`
          : `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
        if (!taken.has(name)) break;
      }
      sub = randomSub(rng);
      break;
    }
    case 'sub':
      sub = wrongSub(entry.sub, subtle, rng);
      break;
    case 'deco': {
      const need = depth / DECO_DIV;
      deco = subtle ? Math.ceil(need) - 1 : Math.max(1, Math.floor(need * (0.3 + rng.next() * 0.4)));
      if (deco >= need) deco = Math.max(1, Math.ceil(need) - 1);
      break;
    }
    default:
      break;
  }

  const golden = rng.chance(cfg.goldenChance);
  const look = randomLook(rng);
  look.golden = golden;
  return {
    id,
    drift: false,
    tell: null,
    flaw,
    golden,
    look,
    name,
    role: rng.pick(ROLES),
    sub,
    depth,
    deco,
    cargo: cargoFor(cfg, rng, flaw === 'cargo'),
    pulse: pulseHuman,
    line: golden ? rng.pick(GOLD_LINES) : rng.pick(HUMAN_LINES),
    patience: cfg.patience * (0.9 + rng.next() * 0.2) * (golden ? 0.85 : 1),
    twinOf: null,
  };
}

/** The decision that was right for this diver. */
export function truth(v: Visitor): 'admit' | 'deny' | 'purge' {
  return v.drift ? 'purge' : v.flaw ? 'deny' : 'admit';
}

const FLAW_MSG: Record<Rule, Key> = {
  manifest: 'e_manifest',
  sub: 'e_sub',
  deco: 'e_deco',
  cargo: 'e_cargo',
};

function flawParams(v: Visitor): Record<string, string | number> {
  const banned = v.cargo.find((i) => BANNABLE.includes(i));
  return {
    name: v.name,
    sub: v.sub,
    depth: v.depth,
    deco: v.deco,
    need: Math.ceil(v.depth / DECO_DIV),
    item: banned ? ITEM_NAME[banned] : '',
    pulse: v.pulse,
    min: PULSE_MIN,
  };
}

export function judge(v: Visitor, a: Action): Verdict {
  const p = flawParams(v);
  const v0 = { ok: false, strike: false, scare: false, returns: false, base: 0, whyParams: p } as const;
  if (v.drift) {
    const why = TELL_HINT[v.tell!];
    switch (a) {
      case 'purge':
        return { ...v0, ok: true, msg: 'ok_purge', why: null, base: PAY.purge, emoji: '🌊' };
      case 'deny':
        return { ...v0, returns: true, msg: 'e_deny_drift', why, emoji: '🫧' };
      case 'admit':
        return { ...v0, strike: true, scare: true, msg: 'e_admit_drift', why, emoji: '👁' };
      case 'timeout':
        return { ...v0, strike: true, scare: true, msg: 'e_timeout_drift', why, emoji: '👁' };
    }
  }
  const flawWhy = v.flaw ? RULE_HINT[v.flaw] : null;
  switch (a) {
    case 'purge':
      return {
        ...v0,
        strike: true,
        msg: 'e_purge_human',
        why: v.flaw ? 'w_purge_flaw' : 'w_purge_ok',
        emoji: '💀',
      };
    case 'timeout':
      return { ...v0, msg: 'e_timeout', why: v.flaw ? flawWhy : 'w_all_ok', emoji: '⏳' };
    case 'deny':
      return v.flaw
        ? { ...v0, ok: true, msg: 'ok_deny', why: null, base: PAY.deny, emoji: '🚫' }
        : { ...v0, strike: true, msg: 'e_deny_ok', why: 'w_all_ok', emoji: '❌' };
    case 'admit':
      if (v.flaw) return { ...v0, strike: true, msg: FLAW_MSG[v.flaw], why: flawWhy, emoji: '❌' };
      return {
        ...v0,
        ok: true,
        msg: v.golden ? 'ok_golden' : 'ok_admit',
        why: null,
        base: PAY.admit,
        emoji: v.golden ? '⭐' : '✅',
      };
  }
}
