import {
  BANNABLE,
  COMBO,
  CYCLE_SECONDS,
  GAP_SECONDS,
  GOLDEN_TIP,
  MAX_SEALS,
  SPEED_BONUS,
  dailyConfig,
  noBoosts,
  shiftConfig,
  type Boosts,
  type Item,
  type ShiftConfig,
} from './data';
import {
  judge,
  makeManifest,
  makeVisitor,
  type Action,
  type GenState,
  type LogEntry,
  type ManifestEntry,
  type Verdict,
  type Visitor,
} from './visitor';
import { Rng } from './rng';

export type Mode = 'endless' | 'daily';

export interface ShiftStats {
  processed: number;
  correct: number;
  mistakes: number;
  earned: number;
  bestCombo: number;
  purged: number;
  golden: number;
}

export interface Outcome {
  verdict: Verdict;
  pay: number;
  tip: number;
  comboMul: number;
  speed: number;
}

/** One whole run: endless shifts until the last seal breaks, or a single daily dive. */
export class Run {
  readonly rng: Rng;
  readonly bannedOrder: Item[];
  shift = 0;
  seals = MAX_SEALS;
  score = 0; // everything earned this run: the leaderboard number
  cash = 0; // spendable in the shop
  combo = 0;
  bestCombo = 0;
  decisions = 0;
  boosts: Boosts = noBoosts(); // bought in the shop, for the next shift
  emojis: string[] = [];
  current: Shift | null = null;

  constructor(
    readonly mode: Mode,
    readonly seed: number,
  ) {
    this.rng = new Rng(seed);
    this.bannedOrder = this.rng.shuffle([...BANNABLE]);
  }

  get over(): boolean {
    return this.seals <= 0;
  }

  /** ×1, ×1.5, ×2 … ×4: one step every COMBO.step correct decisions in a row. */
  get comboMul(): number {
    return comboMul(this.combo);
  }

  startShift(): Shift {
    this.shift++;
    const cfg =
      this.mode === 'daily'
        ? dailyConfig(this.rng, this.bannedOrder)
        : shiftConfig(this.shift, this.rng, this.boosts, this.bannedOrder);
    this.boosts = noBoosts();
    this.current = new Shift(this, cfg);
    return this.current;
  }

  resolve(sh: Shift, action: Action): Outcome {
    const v = sh.visitor!;
    const verdict = judge(v, action);
    let pay = 0;
    let tip = 0;
    const mul = this.comboMul;
    const speed = 1 + SPEED_BONUS * Math.max(0, sh.airLeft / v.patience);
    this.decisions++;
    sh.stats.processed++;
    if (verdict.ok) {
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      sh.stats.bestCombo = Math.max(sh.stats.bestCombo, this.combo);
      sh.stats.correct++;
      pay = Math.round(verdict.base * sh.cfg.payMul * mul * speed);
      if (v.golden && action === 'admit') {
        tip = pay * GOLDEN_TIP;
        sh.stats.golden++;
      }
      if (action === 'purge') sh.stats.purged++;
    } else {
      this.combo = 0;
      if (verdict.strike) {
        this.seals--;
        sh.stats.mistakes++;
      }
    }
    if (verdict.returns) sh.gen.returning++;
    const total = pay + tip;
    this.score += total;
    this.cash += total;
    sh.stats.earned += total;
    this.emojis.push(verdict.emoji);
    const out: LogEntry['out'] =
      action === 'admit' || (action === 'timeout' && v.drift)
        ? 'in'
        : action === 'purge'
          ? 'purged'
          : action === 'deny'
            ? 'out'
            : 'gone';
    sh.gen.log.push({ name: v.name, out });
    sh.endVisitor();
    return { verdict, pay, tip, comboMul: mul, speed };
  }
}

export function comboMul(combo: number): number {
  return 1 + Math.min(COMBO.max - 1, Math.floor(combo / COMBO.step) * COMBO.bonus);
}

export class Shift {
  readonly stats: ShiftStats = {
    processed: 0,
    correct: 0,
    mistakes: 0,
    earned: 0,
    bestCombo: 0,
    purged: 0,
    golden: 0,
  };
  readonly gen: GenState;
  elapsed = 0;
  visitor: Visitor | null = null;
  /** Seconds until the lock has cycled and the diver can be judged. */
  cycling = 0;
  airLeft = 0;
  private gap = 0.8;
  count = 0;

  constructor(
    readonly run: Run,
    readonly cfg: ShiftConfig,
  ) {
    const size = Math.round(cfg.seconds / 5) + 5;
    this.gen = { manifest: makeManifest(size, run.rng), used: new Set(), log: [], returning: 0, nextId: 1 };
  }

  get manifest(): ManifestEntry[] {
    return this.gen.manifest;
  }

  get log(): LogEntry[] {
    return this.gen.log;
  }

  /** 0..1 progress from 00:00 to 06:00. */
  get progress(): number {
    return Math.min(1, this.elapsed / this.cfg.seconds);
  }

  get clock(): string {
    const minutes = Math.floor(this.progress * 360);
    const h = Math.floor(minutes / 60);
    const m = Math.floor((minutes % 60) / 10) * 10;
    return `0${h}:${m === 0 ? '00' : m}`;
  }

  get finished(): boolean {
    return this.progress >= 1 && !this.visitor;
  }

  get ready(): boolean {
    return Boolean(this.visitor) && this.cycling <= 0;
  }

  /** Advance time. Returns 'arrive' when a new diver enters the lock, 'ready' when they can be judged, 'timeout' when their air runs out. */
  tick(dt: number): 'arrive' | 'ready' | 'timeout' | null {
    this.elapsed += dt;
    if (this.visitor) {
      if (this.cycling > 0) {
        this.cycling -= dt;
        return this.cycling <= 0 ? 'ready' : null;
      }
      this.airLeft -= dt;
      if (this.airLeft <= 0) return 'timeout';
      return null;
    }
    if (this.progress >= 1) return null;
    this.gap -= dt;
    if (this.gap <= 0) {
      this.visitor = makeVisitor(this.cfg, this.gen, this.run.rng);
      this.airLeft = this.visitor.patience;
      this.cycling = CYCLE_SECONDS;
      this.count++;
      return 'arrive';
    }
    return null;
  }

  endVisitor(): void {
    this.visitor = null;
    this.gap = GAP_SECONDS;
  }
}

export function dailyNumber(d = new Date()): number {
  const epoch = Date.UTC(2026, 0, 1);
  const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor((today - epoch) / 86400000) + 1;
}
