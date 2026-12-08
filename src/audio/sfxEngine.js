import {
  check,
  compile,
  locator,
  rat,
  eq,
  sub,
  toNumber,
  AudioEngine,
} from '../../vendor/tartlet-player.mjs';

/**
 * Procedural Tartlet SFX Engine for Chromatic Dash.
 * Uses Tartlet's headless Web Audio pipeline + master limiter (zero MP3/WAV files).
 * Enforces per-category cooldowns and sliding-window voice budgeting.
 */

const OPTS = { documentId: 'chromatic-dash-sfx', blobIndex: '0' };

const CATEGORY_COOLDOWNS_MS = {
  jump: 55,
  pad: 60,
  orb: 60,
  portal: 90,
  coin: 70,
  checkpoint: 100,
  crash: 120,
};

const VOICE_WINDOW_MS = 250;
const MAX_VOICES_PER_WINDOW = 10;

export class SfxEngine {
  constructor(player = null) {
    this.player = player;
    this.engine = null;
    this.muted = false;
    this.volume = 0.85;
    this._cache = new Map();
    this._lastCategoryMs = new Map();
    this._voiceTimestamps = [];
  }

  async unlock() {
    if (!this.engine) {
      this.engine = await AudioEngine.create();
    }
    if (this.engine?.ctx && this.engine.ctx.state === 'suspended') {
      await this.engine.ctx.resume();
    }
    return this.engine;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  _nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  _pruneVoiceWindow(nowMs) {
    const cutoff = nowMs - VOICE_WINDOW_MS;
    while (this._voiceTimestamps.length > 0 && this._voiceTimestamps[0] < cutoff) {
      this._voiceTimestamps.shift();
    }
  }

  _canPlayCategory(category, priority = false) {
    const nowMs = this._nowMs();
    const cooldown = CATEGORY_COOLDOWNS_MS[category] ?? 0;
    if (cooldown > 0) {
      const prev = this._lastCategoryMs.get(category) ?? -Infinity;
      if (nowMs - prev < cooldown) return false;
    }

    this._pruneVoiceWindow(nowMs);
    if (!priority && this._voiceTimestamps.length >= MAX_VOICES_PER_WINDOW) {
      return false;
    }

    if (cooldown > 0) {
      this._lastCategoryMs.set(category, nowMs);
    }
    return true;
  }

  _triggerVoice(controls, dur = 0.14, delayOffset = 0, priority = false) {
    if (this.muted || !this.engine || this.volume <= 0.01) return;
    const nowMs = this._nowMs();
    this._pruneVoiceWindow(nowMs);
    if (!priority && this._voiceTimestamps.length >= MAX_VOICES_PER_WINDOW) return;

    this._voiceTimestamps.push(nowMs);
    const now = this.engine.ctx.currentTime + 0.005 + delayOffset;
    const gain = Math.min(0.65, (controls.gain ?? 0.25) * this.volume);
    const normalized = { ...controls, gain };
    if (typeof normalized.note === 'number') {
      normalized.note = { kind: 'midi', value: normalized.note };
    }
    this.engine.play(normalized, now, dur);
  }

  _playPattern(source, gainScale = 1) {
    if (this.muted || !this.engine || this.volume <= 0.01) return;
    let compiled = this._cache.get(source);
    if (!compiled) {
      const r = check(source, OPTS);
      if (!r.program) return;
      const program = compile(r.program, { locate: locator(source), ...OPTS });
      const cps = toNumber(r.program.settings.cps);
      compiled = { program, cps };
      this._cache.set(source, compiled);
    }

    const now = this.engine.ctx.currentTime + 0.008;
    const { program, cps } = compiled;
    const events = program.query({ begin: rat(0), end: rat(1) }, { provenance: false }).events;
    for (const ev of events) {
      if (!ev.whole || !eq(ev.whole.begin, ev.part.begin)) continue;
      const at = now + toNumber(ev.whole.begin) / cps;
      const dur = toNumber(sub(ev.whole.end, ev.whole.begin)) / cps;
      const val = {
        ...ev.value,
        gain: Math.min(0.65, (ev.value.gain ?? 0.28) * this.volume * gainScale),
      };
      this.engine.play(val, at, dur);
    }
  }

  playJump({ mode = 'cube', gravityDir = 1 } = {}) {
    if (!this._canPlayCategory('jump')) return;
    const isBall = mode === 'ball';
    this._triggerVoice(
      {
        note: isBall ? (gravityDir > 0 ? 52 : 64) : 59,
        s: isBall ? 'triangle' : 'square',
        pw: 0.24,
        penv: isBall ? (gravityDir > 0 ? -9 : 9) : 10,
        pdecay: 0.06,
        lpf: 2400,
        attack: 0.002,
        decay: 0.07,
        sustain: 0,
        release: 0.05,
        room: 0.14,
        gain: 0.2,
      },
      0.08
    );
  }

  playPad(variant = 'yellow') {
    if (!this._canPlayCategory('pad', true)) return;
    const base = variant === 'pink' ? 67 : 64;
    this._triggerVoice(
      {
        note: base,
        s: 'triangle',
        timbre: 'glass',
        penv: 14,
        pdecay: 0.09,
        lpf: 3600,
        attack: 0.002,
        decay: 0.13,
        sustain: 0.04,
        release: 0.14,
        room: 0.34,
        gain: 0.3,
      },
      0.16,
      0,
      true
    );
  }

  playOrb(variant = 'yellow') {
    if (!this._canPlayCategory('orb', true)) return;
    const midi = variant === 'blue' ? 69 : variant === 'pink' ? 74 : 71;
    this._triggerVoice(
      {
        note: midi,
        s: 'sine',
        fm: 1.8,
        fmh: 3.5,
        penv: variant === 'blue' ? -12 : 10,
        pdecay: 0.08,
        lpf: 4200,
        attack: 0.002,
        decay: 0.12,
        sustain: 0.04,
        release: 0.16,
        room: 0.38,
        gain: 0.28,
      },
      0.15,
      0,
      true
    );
  }

  playPortal(portalType, value) {
    if (!this._canPlayCategory('portal', true)) return;
    if (portalType === 'gravity') {
      const src =
        value < 0
          ? 'setcpm(200/4); $: note("e5 b5 e6").s("sine").fm(1.8).fmh(3).attack(0.004).release(0.22).room(0.45).gain(0.28);'
          : 'setcpm(200/4); $: note("e6 b5 e5").s("sine").fm(1.8).fmh(3).attack(0.004).release(0.22).room(0.45).gain(0.28);';
      this._playPattern(src);
      return;
    }
    if (portalType === 'speed') {
      this._playPattern(
        'setcpm(230/4); $: note("e5 f5 b5 e6").s("sawtooth").lpf(3600).attack(0.003).decay(0.09).sustain(0.05).release(0.16).room(0.35).gain(0.26);'
      );
      return;
    }
    this._playPattern(
      'setcpm(210/4); $: note("e5 g5 b5 e6").s("triangle").timbre("glass").attack(0.004).release(0.24).room(0.48).gain(0.28);'
    );
  }

  playCoin(count = 1) {
    if (!this._canPlayCategory('coin', true)) return;
    const base = 71 + Math.min(2, count - 1) * 3;
    this._triggerVoice(
      {
        note: base,
        s: 'triangle',
        timbre: 'glass',
        fm: 1.5,
        fmh: 3.5,
        lpf: 4600,
        attack: 0.003,
        decay: 0.18,
        sustain: 0.05,
        release: 0.24,
        room: 0.5,
        gain: 0.3,
      },
      0.2,
      0,
      true
    );
    this._triggerVoice(
      {
        note: base + 7,
        s: 'sine',
        fm: 2.0,
        fmh: 3.5,
        lpf: 4600,
        attack: 0.003,
        decay: 0.2,
        sustain: 0.04,
        release: 0.28,
        room: 0.52,
        gain: 0.26,
      },
      0.22,
      0.06,
      true
    );
  }

  playCheckpoint() {
    if (!this._canPlayCategory('checkpoint', true)) return;
    this._playPattern(
      'setcpm(210/4); $: note("b5 e6").s("sine").fm(1.2).fmh(2).attack(0.003).release(0.18).room(0.4).gain(0.24);'
    );
  }

  playCrash() {
    if (!this._canPlayCategory('crash', true)) return;
    this._triggerVoice(
      {
        note: 38,
        s: 'sine',
        penv: 22,
        pdecay: 0.16,
        attack: 0.002,
        decay: 0.28,
        sustain: 0,
        release: 0.22,
        room: 0.42,
        gain: 0.44,
      },
      0.3,
      0,
      true
    );
    this._triggerVoice(
      {
        s: 'white',
        crush: 5,
        lpf: 2100,
        attack: 0.002,
        decay: 0.24,
        sustain: 0,
        release: 0.18,
        room: 0.36,
        gain: 0.3,
      },
      0.26,
      0,
      true
    );
  }

  playLevelComplete() {
    this._playPattern(
      'setcpm(190/4); $: note("e4 g4 b4 e5 g5 b5 e6").s("triangle").timbre("glass").lpf(4000).attack(0.006).release(0.36).room(0.52).gain(0.3);'
    );
  }
}
