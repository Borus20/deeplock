/**
 * Procedural sound for DEEPLOCK: no audio files. Music, ambience and every effect are synthesized
 * with WebAudio. Both music tracks are original compositions written as note data below.
 */

const _ = 0; // rest

interface Track {
  bpm: number;
  /** One chord per bar (MIDI notes). */
  chords: number[][];
  /** Bass root per bar. */
  bass: number[];
  /** Bass rhythm over 16 sixteenths: 1 = note, 0 = rest. */
  bassRhythm: number[];
  /** Lead melody: one MIDI note per eighth note (0 = rest), cycles over the whole track. */
  lead: number[];
  /** Arp pattern: index into the chord per sixteenth, -1 = rest. */
  arp: number[];
  kick: number[]; // 16 steps
  hat: number[]; // 16 steps, 0..1 velocity
  padLevel: number;
  arpLevel: number;
  leadLevel: number;
  bassLevel: number;
  cutoff: number;
  /** Bass note length in sixteenths. */
  bassLen: number;
  padWave: OscillatorType;
}

/** Title: "Abyssal Drift", F minor, slow and calm ambient: soft pads, a long low bass and a sparse bell. */
const MENU: Track = {
  bpm: 64,
  chords: [
    [53, 56, 60, 63],
    [49, 53, 56, 60],
    [56, 60, 63, 67],
    [51, 55, 58, 62],
    [53, 56, 60, 65],
    [49, 53, 56, 61],
    [48, 51, 55, 58],
    [48, 52, 55, 58],
  ],
  bass: [41, 37, 44, 39, 41, 37, 36, 36],
  bassRhythm: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  lead: [
    72,
    _,
    _,
    _,
    75,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    73,
    _,
    _,
    _,
    68,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    75,
    _,
    _,
    _,
    79,
    _,
    77,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    74,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    77,
    _,
    _,
    _,
    80,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    80,
    _,
    _,
    _,
    77,
    _,
    73,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    75,
    _,
    _,
    _,
    70,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    72,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
  ],
  arp: [0, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 3, -1, -1, -1],
  kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  padLevel: 0.1,
  arpLevel: 0.018,
  leadLevel: 0.035,
  bassLevel: 0.07,
  cutoff: 900,
  bassLen: 15,
  padWave: 'triangle',
};

/** During a shift: "Pressure", D minor, a quiet slow background drone that stays out of the way of reading. */
const SHIFT: Track = {
  bpm: 70,
  chords: [
    [50, 53, 57, 60],
    [51, 55, 58, 62],
    [50, 53, 57, 60],
    [48, 52, 55, 58],
    [46, 50, 53, 57],
    [51, 55, 58, 62],
    [45, 49, 52, 57],
    [45, 49, 52, 55],
  ],
  bass: [38, 39, 38, 36, 34, 39, 33, 33],
  bassRhythm: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  lead: [
    74,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    77,
    _,
    _,
    _,
    _,
    _,
    76,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
    _,
  ],
  arp: [0, -1, -1, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, -1],
  kick: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  hat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  padLevel: 0.06,
  arpLevel: 0.012,
  leadLevel: 0.02,
  bassLevel: 0.06,
  cutoff: 650,
  bassLen: 7,
  padWave: 'triangle',
};

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private ambBus!: GainNode;
  private reverb!: ConvolverNode;
  private wet!: GainNode;
  private echo!: DelayNode;
  private noise!: AudioBuffer;
  private track: Track | null = null;
  private trackName = '';
  private step = 0;
  private nextTime = 0;
  private timer = 0;
  private ambTimer = 0;
  private ambRumble: AudioBufferSourceNode | null = null;
  intensity = 0; // 0..1, the shift music gets busier towards dawn
  soundOn = true;
  musicOn = true;
  /** Music sits under the game as background. */
  private readonly musicLevel = 0.55;

  /** Must be called from a user gesture (browsers block audio before that). */
  unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.soundOn ? 0.8 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(ctx.destination);
      this.sfxBus = this.gain(1, this.master);
      this.musicBus = this.gain(this.musicOn ? this.musicLevel : 0, this.master);
      this.ambBus = this.gain(0.9, this.master);
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.impulse(3.2);
      this.wet = this.gain(0.5, this.master);
      this.reverb.connect(this.wet);
      this.echo = ctx.createDelay(2);
      this.echo.delayTime.value = 0.42;
      const fb = this.gain(0.38, this.echo);
      const lp = ctx.createBiquadFilter();
      lp.frequency.value = 2400;
      this.echo.connect(lp).connect(fb);
      lp.connect(this.reverb);
      lp.connect(this.musicBus);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.timer = window.setInterval(() => this.schedule(), 25);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  get ready(): boolean {
    return Boolean(this.ctx);
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? this.musicLevel : 0, this.ctx.currentTime, 0.2);
  }

  /** Duck the music under a big moment (scare, purge). */
  duck(seconds: number): void {
    if (!this.ctx || !this.musicOn) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setTargetAtTime(0.08, t, 0.03);
    this.musicBus.gain.setTargetAtTime(this.musicLevel, t + seconds, 0.6);
  }

  private gain(v: number, to: AudioNode): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }

  private impulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  // music
  playMusic(name: 'menu' | 'shift' | 'none'): void {
    if (name === this.trackName) return;
    this.trackName = name;
    this.track = name === 'menu' ? MENU : name === 'shift' ? SHIFT : null;
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.1;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.track) return;
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
    const tr = this.track;
    const sixteenth = 60 / tr.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.15) {
      this.playStep(tr, this.step, this.nextTime, sixteenth);
      this.step++;
      this.nextTime += sixteenth;
    }
  }

  private playStep(tr: Track, step: number, t: number, sx: number): void {
    const bar = Math.floor(step / 16) % tr.chords.length;
    const s = step % 16;
    const chord = tr.chords[bar];
    const busy = tr === SHIFT ? this.intensity : 1;
    if (s === 0) this.pad(chord, t, sx * 16, tr.padLevel, tr.cutoff, tr.padWave);
    if (tr.bassRhythm[s]) this.bass(tr.bass[bar], t, sx * tr.bassLen, tr.bassLevel, tr.cutoff);
    const a = tr.arp[s];
    if (a >= 0 && (tr === MENU || busy > 0.25 || s % 4 === 0))
      this.pluck(chord[a % chord.length] + 12, t, sx * 1.5, tr.arpLevel);
    if (s % 2 === 0) {
      const leadIdx = Math.floor(step / 2) % tr.lead.length;
      const n = tr.lead[leadIdx];
      if (n) this.bell(n, t, sx * 6, tr.leadLevel);
    }
    if (tr.kick[s]) this.kick(t, tr === SHIFT ? 0.22 : 0.3);
    const hv = tr.hat[s];
    if (hv && (tr === MENU || busy > 0.45)) this.hat(t, hv * 0.05);
  }

  private pad(
    notes: number[],
    t: number,
    dur: number,
    level: number,
    cutoff: number,
    wave: OscillatorType,
  ): void {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff * 0.5, t);
    f.frequency.linearRampToValueAtTime(cutoff, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(cutoff * 0.6, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.9);
    g.gain.setValueAtTime(level, t + dur - 0.3);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.9);
    f.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverb);
    for (const n of notes) {
      for (const det of [-8, 7]) {
        const o = ctx.createOscillator();
        o.type = wave;
        o.frequency.value = mtof(n);
        o.detune.value = det;
        const og = ctx.createGain();
        og.gain.value = 1 / notes.length / 2;
        o.connect(og).connect(f);
        o.start(t);
        o.stop(t + dur + 1);
      }
    }
  }

  private bass(n: number, t: number, dur: number, level: number, cutoff: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(n);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = mtof(n - 12);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(cutoff * 0.6, t);
    f.frequency.exponentialRampToValueAtTime(120, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + Math.min(0.4, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(f);
    const sg = ctx.createGain();
    sg.gain.value = 0.9;
    sub.connect(sg).connect(g);
    f.connect(g).connect(this.musicBus);
    o.start(t);
    sub.start(t);
    o.stop(t + dur + 0.05);
    sub.stop(t + dur + 0.05);
  }

  private pluck(n: number, t: number, dur: number, level: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = mtof(n);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(f).connect(g);
    g.connect(this.musicBus);
    g.connect(this.echo);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private bell(n: number, t: number, dur: number, level: number): void {
    const ctx = this.ctx!;
    const car = ctx.createOscillator();
    car.frequency.value = mtof(n);
    const mod = ctx.createOscillator();
    mod.frequency.value = mtof(n) * 3.5;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(mtof(n) * 0.5, t);
    mg.gain.exponentialRampToValueAtTime(1, t + dur);
    mod.connect(mg).connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    car.connect(g);
    g.connect(this.musicBus);
    g.connect(this.reverb);
    g.connect(this.echo);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.05);
    mod.stop(t + dur + 0.05);
  }

  private kick(t: number, level: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.4);
  }

  private hat(t: number, level: number): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
    s.connect(f).connect(g).connect(this.musicBus);
    s.start(t, Math.random());
    s.stop(t + 0.06);
  }

  // ambience
  startAmbience(): void {
    const ctx = this.ctx;
    if (!ctx || this.ambRumble) return;
    // Brown noise for the pressure of 3400 m of water.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 80;
    lfo.connect(lg).connect(f.frequency);
    const g = this.gain(0.35, this.ambBus);
    src.connect(f).connect(g);
    src.start();
    lfo.start();
    this.ambRumble = src;

    const loop = (): void => {
      this.ambientEvent();
      this.ambTimer = window.setTimeout(loop, 5000 + Math.random() * 9000);
    };

    this.ambTimer = window.setTimeout(loop, 3000);
  }

  private ambientEvent(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const r = Math.random();
    const t = ctx.currentTime;
    if (r < 0.35) {
      // Hull creak.
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      const base = 60 + Math.random() * 50;
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.6), t + 1.4);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 300 + Math.random() * 400;
      f.Q.value = 8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.3);
      g.gain.linearRampToValueAtTime(0, t + 1.6);
      o.connect(f).connect(g);
      g.connect(this.ambBus);
      g.connect(this.reverb);
      o.start(t);
      o.stop(t + 1.7);
    } else if (r < 0.6) {
      // Something very large, very far away.
      const o = ctx.createOscillator();
      const f0 = 70 + Math.random() * 40;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.linearRampToValueAtTime(f0 * 1.9, t + 1.5);
      o.frequency.linearRampToValueAtTime(f0 * 0.8, t + 3.4);
      const vib = ctx.createOscillator();
      vib.frequency.value = 5;
      const vg = ctx.createGain();
      vg.gain.value = 4;
      vib.connect(vg).connect(o.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.8);
      g.gain.linearRampToValueAtTime(0, t + 3.6);
      o.connect(g);
      g.connect(this.reverb);
      g.connect(this.ambBus);
      o.start(t);
      vib.start(t);
      o.stop(t + 3.7);
      vib.stop(t + 3.7);
    } else {
      for (let i = 0; i < 5; i++) this.blip(t + i * (0.05 + Math.random() * 0.12), 0.02);
    }
  }

  private blip(t: number, level: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const f0 = 500 + Math.random() * 700;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 2.4, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.08);
    o.connect(g);
    g.connect(this.sfxBus);
    g.connect(this.reverb);
    o.start(t);
    o.stop(t + 0.1);
  }

  // effects
  private tone(
    freq: number,
    dur: number,
    opts: { type?: OscillatorType; level?: number; slide?: number; delay?: number; wet?: boolean } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
    const g = ctx.createGain();
    const lv = opts.level ?? 0.2;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(lv, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    if (opts.wet) g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private hiss(
    dur: number,
    level: number,
    from = 3000,
    to = 400,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.08, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f).connect(g);
    g.connect(this.sfxBus);
    g.connect(this.reverb);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  click(): void {
    this.tone(1100, 0.04, { type: 'triangle', level: 0.08 });
  }

  hover(): void {
    this.tone(1800, 0.025, { level: 0.025 });
  }

  hatch(): void {
    this.tone(90, 0.35, { slide: 40, level: 0.4 });
    this.tone(420, 0.12, { type: 'square', level: 0.05, slide: 300 });
    this.hiss(0.9, 0.12, 5000, 600, 0.08);
  }

  flood(): void {
    this.hiss(1.4, 0.2, 400, 2500, 0, 'lowpass');
    for (let i = 0; i < 8; i++) if (this.ctx) this.blip(this.ctx.currentTime + 0.2 + i * 0.09, 0.03);
  }

  ping(): void {
    this.tone(1480, 1.2, { level: 0.22, wet: true });
    this.tone(2960, 0.4, { level: 0.04 });
  }

  echoBack(delay: number): void {
    this.tone(1320, 0.8, { level: 0.1, wet: true, delay });
  }

  lamp(on: boolean): void {
    this.tone(on ? 2200 : 1400, 0.03, { type: 'square', level: 0.05 });
    if (on) this.tone(120, 0.25, { type: 'sawtooth', level: 0.03 });
  }

  thermal(on: boolean): void {
    this.tone(on ? 200 : 900, 0.35, { type: 'square', level: 0.04, slide: on ? 900 : 200 });
  }

  admit(): void {
    this.tone(659, 0.18, { type: 'triangle', level: 0.16 });
    this.tone(988, 0.35, { type: 'triangle', level: 0.14, delay: 0.09, wet: true });
  }

  deny(): void {
    this.tone(220, 0.14, { type: 'square', level: 0.07 });
    this.tone(165, 0.22, { type: 'square', level: 0.07, delay: 0.12 });
  }

  purge(): void {
    for (let i = 0; i < 3; i++) {
      this.tone(760, 0.16, { type: 'square', level: 0.06, delay: i * 0.3 });
      this.tone(560, 0.14, { type: 'square', level: 0.06, delay: i * 0.3 + 0.15 });
    }
    this.hiss(2.2, 0.35, 300, 3500, 0.35, 'lowpass');
    this.tone(55, 1.4, { slide: 30, level: 0.35, delay: 0.35 });
    this.duck(2.5);
  }

  /** Money: the pitch rises with the combo, so a streak literally sounds better. */
  coin(combo: number): void {
    const base = 880 * Math.pow(2, Math.min(combo, 12) / 24);
    this.tone(base, 0.08, { type: 'triangle', level: 0.1 });
    this.tone(base * 1.5, 0.18, { type: 'triangle', level: 0.08, delay: 0.06, wet: true });
  }

  comboUp(level: number): void {
    const notes = [0, 4, 7, 12, 16];
    notes.forEach((n, i) =>
      this.tone(mtof(72 + level * 2 + n), 0.15, {
        type: 'triangle',
        level: 0.06,
        delay: i * 0.045,
        wet: true,
      }),
    );
  }

  golden(): void {
    [0, 7, 12, 16, 19, 24].forEach((n, i) =>
      this.tone(mtof(79 + n), 0.3, { level: 0.06, delay: i * 0.06, wet: true }),
    );
  }

  mistake(): void {
    this.tone(110, 0.5, { type: 'sawtooth', level: 0.12, slide: 60 });
    this.tone(117, 0.5, { type: 'sawtooth', level: 0.1, slide: 62 });
    this.hiss(0.3, 0.12, 6000, 2000, 0, 'highpass');
  }

  scare(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.duck(3);
    [0, 1, 6, 11].forEach((n) =>
      this.tone(mtof(45 + n), 1.6, { type: 'sawtooth', level: 0.12, slide: mtof(40 + n), wet: true }),
    );
    this.hiss(1.2, 0.4, 8000, 300);
    this.tone(40, 1.2, { level: 0.5, slide: 25 });
  }

  record(): void {
    [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) =>
      this.tone(mtof(67 + n), 0.25, { type: 'triangle', level: 0.09, delay: i * 0.09, wet: true }),
    );
  }

  unlock2(): void {
    [0, 5, 9, 14].forEach((n, i) =>
      this.tone(mtof(74 + n), 0.5, { level: 0.06, delay: i * 0.08, wet: true }),
    );
    this.hiss(0.8, 0.04, 2000, 9000, 0, 'highpass');
  }

  heartbeat(): void {
    this.tone(60, 0.12, { level: 0.25, slide: 40 });
    this.tone(55, 0.12, { level: 0.18, slide: 38, delay: 0.16 });
  }

  tick(): void {
    this.tone(2400, 0.02, { type: 'square', level: 0.02 });
  }

  shiftEnd(): void {
    [0, 7, 12, 19].forEach((n, i) =>
      this.tone(mtof(62 + n), 0.6, { type: 'triangle', level: 0.08, delay: i * 0.12, wet: true }),
    );
  }

  gameOver(): void {
    this.duck(4);
    [12, 7, 3, 0].forEach((n, i) =>
      this.tone(mtof(50 + n), 0.7, { type: 'sawtooth', level: 0.06, delay: i * 0.22, wet: true }),
    );
    this.hiss(2.5, 0.25, 200, 2000, 0.2, 'lowpass');
  }

  dispose(): void {
    clearInterval(this.timer);
    clearTimeout(this.ambTimer);
  }
}

export const sfx = new Sound();
