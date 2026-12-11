import { defineTartletPlayer } from '../../vendor/tartlet-player.mjs';
import { SfxEngine } from './sfxEngine.js';
import { createAudioSync } from './audioSync.js';

/**
 * Coordinates the adaptive Tartlet soundtrack (`<tartlet-player>`) and procedural SfxEngine.
 * Strictly defers Web Audio startup until the first user gesture.
 * Batches, quantizes, and delta-diffs `player.setParams()` (~5Hz steady-state, 60ms debounce floor).
 */

export const MODE_VOICE_INDEX = {
  cube: 0,
  ship: 1,
  ball: 2,
  wave: 3,
};

export const MODE_VOICE_NAMES = [
  'Chiptune Pulse (Cube)',
  'Glass Synth (Ship)',
  'FM Marimba (Ball)',
  'Acid Saw (Wave)',
];

const PARAM_BATCH_INTERVAL = 0.2;
const PARAM_URGENT_DEBOUNCE = 0.06;

function quantize(val, step) {
  return Math.round(val / step) * step;
}

export class AudioManager {
  constructor(playerElement, { onPrefsChange } = {}) {
    defineTartletPlayer();
    this.player = playerElement;
    this.sfx = new SfxEngine(playerElement);
    this._onPrefsChange = typeof onPrefsChange === 'function' ? onPrefsChange : null;
    this.unlocked = false;
    this.muted = false;
    this.musicMuted = false;
    this.sfxMuted = false;
    this.volume = 1;
    this.musicEnabled = true;
    this._sourceLoaded = false;

    this.audioSync = createAudioSync({
      onApply: (prefs) => this._applyAudioPrefs(prefs),
    });

    this._paramAccum = 0;
    this._urgentDirty = false;
    this._prevDiscreteKey = '';
    this._lastParams = null;
    this._sentParams = {};
    this._paramFlushCount = 0;

    // Smoothed soundtrack parameters
    this._cutoff = 1400;
    this._energy = 0.48;
    this._space = 0.24;
    this._tension = 0.22;

    this._leadDegree = 0;
    this._leadLpf = 2400;
    this._leadLpq = 2.2;
    this._leadRoom = 0.24;
    this._leadDetune = 0;
    this._leadDelay = 0.16;
    this._leadDelayTime = 0.1875;
    this._leadDelayFb = 0.22;
    this._leadFm = 0.9;
    this._leadVib = 0;
    this._leadVibDepth = 0;
    this._leadShape = 0;
    this._leadFshift = 0;
    this._leadVoices = [0.34, 0, 0, 0];
    this._hyperGain = 0;
  }

  get paramFlushCount() {
    return this._paramFlushCount;
  }

  getLastParams() {
    return this._lastParams ? { ...this._lastParams } : null;
  }

  async loadSoundtrack(url = './audio/soundtrack.tartlet') {
    if (this._sourceLoaded || !this.player) return;
    try {
      const resp = await fetch(url);
      if (!resp.ok) return;
      this.player.source = await resp.text();
      this._sourceLoaded = true;
      this._sentParams = {};
    } catch (err) {
      console.warn('Could not load Tartlet soundtrack:', err);
    }
  }

  _applyAudioPrefs(prefs) {
    this.muted = Boolean(prefs.muted);
    this.musicMuted = Boolean(prefs.muted || prefs.musicMuted);
    this.sfxMuted = Boolean(prefs.muted || prefs.sfxMuted);
    this.volume = prefs.volume ?? 1;
    this.sfx.setMuted(this.sfxMuted);
    this.sfx.setVolume(0.85 * this.volume);

    if (this.player) {
      if (this.musicMuted || !this.musicEnabled) {
        if (this.player.playing) this.player.stop();
      } else if (this.unlocked && !this.player.playing) {
        this.player.play().catch(() => {});
      }
    }

    if (this._onPrefsChange) {
      this._onPrefsChange(prefs);
    }
  }

  async unlockAndStartMusic() {
    await this.sfx.unlock();
    this.unlocked = true;
    if (!this._sourceLoaded) {
      await this.loadSoundtrack();
    }
    if (
      !this.audioSync.isMusicMuted() &&
      this.musicEnabled &&
      this.player &&
      !this.player.playing
    ) {
      try {
        await this.player.play();
      } catch (err) {
        console.warn('Tartlet player play() deferred:', err);
      }
    }
  }

  toggleMute() {
    const next = this.audioSync.toggleMute();
    return next.muted;
  }

  setMuted(muted) {
    this.audioSync.set({ muted: Boolean(muted) });
  }

  update(
    dt,
    {
      mode = 'cube',
      speedMult = 1.0,
      gravityDir = 1,
      progress = 0,
      yNorm = 0.8,
      playing = true,
    } = {}
  ) {
    if (!this.unlocked || this.musicMuted) return;

    const voiceIndex = MODE_VOICE_INDEX[mode] ?? 0;
    const isHyper = speedMult >= 1.2;
    const isInverted = gravityDir < 0;

    const discreteKey = `${voiceIndex}|${isHyper ? 1 : 0}|${isInverted ? 1 : 0}|${playing ? 1 : 0}`;
    if (discreteKey !== this._prevDiscreteKey) {
      this._prevDiscreteKey = discreteKey;
      this._urgentDirty = true;
    }

    this._paramAccum += dt;
    const minInterval = this._urgentDirty ? PARAM_URGENT_DEBOUNCE : PARAM_BATCH_INTERVAL;
    if (this._paramAccum < minInterval || !this.player || !this.player.playing) return;
    this._paramAccum = 0;
    this._urgentDirty = false;

    const speedNorm = Math.max(0, Math.min(1, (speedMult - 0.8) / 0.7));
    const targetCutoff = Math.min(4600, 1200 + speedNorm * 1800 + progress * 900);
    const targetEnergy = Math.min(0.92, 0.36 + speedNorm * 0.36 + progress * 0.18);
    const targetSpace = mode === 'ship' ? 0.48 : isInverted ? 0.42 : 0.22 + progress * 0.12;
    const targetTension = Math.max(
      0.14,
      Math.min(0.84, 0.18 + speedNorm * 0.35 + (mode === 'wave' ? 0.22 : 0))
    );

    // Altitude -> D-minor scale degree shift (higher = brighter pitch)
    const clampedY = Math.max(0, Math.min(1, yNorm));
    const targetLeadDegree = Math.round((1 - clampedY) * 5) + (isInverted ? 1 : 0);

    const leadPly = isHyper || mode === 'wave' ? 2 : 1;
    const leadUnison = mode === 'wave' ? 3 : isHyper ? 2 : 1;
    const targetLeadDetune = mode === 'wave' ? 22 : isHyper ? 12 : 0;
    const targetLeadLpf = Math.min(5800, 1850 + speedNorm * 1900 + (mode === 'wave' ? 900 : 0));
    const targetLeadLpq = mode === 'wave' ? 6.5 : 2.2 + speedNorm * 2.2;
    const targetLeadRoom = mode === 'ship' ? 0.46 : 0.24;
    const targetLeadDelay = isHyper || mode === 'wave' ? 0.42 : 0.16;
    const targetLeadDelayTime = isHyper ? 0.14 : 0.1875;
    const targetLeadDelayFb = isHyper ? 0.42 : 0.22;
    const targetLeadFm = mode === 'ball' ? 2.4 : mode === 'ship' ? 1.5 : 0.9;
    const targetLeadVib = mode === 'ship' ? 4.8 : 0;
    const targetLeadVibDepth = mode === 'ship' ? 0.36 : 0;
    const targetLeadShape = mode === 'wave' ? 0.38 : 0;
    const targetLeadFshift = isInverted ? 85 : 0;
    const targetHyperGain = isHyper || mode === 'wave' ? 0.24 : 0;

    const k = 0.5;
    this._cutoff += (targetCutoff - this._cutoff) * k;
    this._energy += (targetEnergy - this._energy) * k;
    this._space += (targetSpace - this._space) * k;
    this._tension += (targetTension - this._tension) * k;

    this._leadDegree += (targetLeadDegree - this._leadDegree) * 0.55;
    this._leadLpf += (targetLeadLpf - this._leadLpf) * k;
    this._leadLpq += (targetLeadLpq - this._leadLpq) * k;
    this._leadRoom += (targetLeadRoom - this._leadRoom) * k;
    this._leadDetune += (targetLeadDetune - this._leadDetune) * k;
    this._leadDelay += (targetLeadDelay - this._leadDelay) * k;
    this._leadDelayTime += (targetLeadDelayTime - this._leadDelayTime) * k;
    this._leadDelayFb += (targetLeadDelayFb - this._leadDelayFb) * k;
    this._leadFm += (targetLeadFm - this._leadFm) * k;
    this._leadVib += (targetLeadVib - this._leadVib) * k;
    this._leadVibDepth += (targetLeadVibDepth - this._leadVibDepth) * k;
    this._leadShape += (targetLeadShape - this._leadShape) * k;
    this._leadFshift += (targetLeadFshift - this._leadFshift) * k;
    this._hyperGain += (targetHyperGain - this._hyperGain) * 0.5;

    // Snap inactive conditional DSP params cleanly to 0
    if (targetLeadShape === 0 && this._leadShape < 0.02) this._leadShape = 0;
    if (targetLeadVib === 0 && this._leadVib < 0.1) {
      this._leadVib = 0;
      this._leadVibDepth = 0;
    }
    if (targetLeadFshift === 0 && Math.abs(this._leadFshift) < 5) this._leadFshift = 0;
    if (targetHyperGain === 0 && this._hyperGain < 0.015) this._hyperGain = 0;

    const activeLeadGain = playing ? 0.36 : 0.16;
    for (let i = 0; i < 4; i++) {
      const targetV = i === voiceIndex ? activeLeadGain : 0;
      this._leadVoices[i] += (targetV - this._leadVoices[i]) * 0.6;
      if (targetV === 0 && this._leadVoices[i] < 0.015) {
        this._leadVoices[i] = 0;
      }
    }

    const nextParams = {
      cutoff: quantize(this._cutoff, 50),
      energy: Number(quantize(this._energy, 0.02).toFixed(2)),
      space: Number(quantize(this._space, 0.02).toFixed(2)),
      tension: Number(quantize(this._tension, 0.02).toFixed(2)),
      leadDegree: Math.round(this._leadDegree),
      leadLpf: quantize(this._leadLpf, 50),
      leadLpq: Number(quantize(this._leadLpq, 0.5).toFixed(1)),
      leadRoom: Number(quantize(this._leadRoom, 0.02).toFixed(2)),
      leadPly,
      leadUnison,
      leadDetune: quantize(this._leadDetune, 2),
      leadDelay: Number(quantize(this._leadDelay, 0.02).toFixed(2)),
      leadDelayTime: Number(quantize(this._leadDelayTime, 0.02).toFixed(3)),
      leadDelayFb: Number(quantize(this._leadDelayFb, 0.02).toFixed(2)),
      leadFm: Number(quantize(this._leadFm, 0.1).toFixed(1)),
      leadVib: Number(quantize(this._leadVib, 0.2).toFixed(1)),
      leadVibDepth: Number(quantize(this._leadVibDepth, 0.04).toFixed(2)),
      leadShape: Number(quantize(this._leadShape, 0.05).toFixed(2)),
      leadFshift: quantize(this._leadFshift, 10),
      leadV0: Number(quantize(this._leadVoices[0], 0.02).toFixed(2)),
      leadV1: Number(quantize(this._leadVoices[1], 0.02).toFixed(2)),
      leadV2: Number(quantize(this._leadVoices[2], 0.02).toFixed(2)),
      leadV3: Number(quantize(this._leadVoices[3], 0.02).toFixed(2)),
      hyperGain: Number(quantize(this._hyperGain, 0.02).toFixed(2)),
    };

    const delta = {};
    let changed = false;
    for (const key in nextParams) {
      if (this._sentParams[key] !== nextParams[key]) {
        delta[key] = nextParams[key];
        this._sentParams[key] = nextParams[key];
        changed = true;
      }
    }

    this._lastParams = nextParams;
    if (changed) {
      this._paramFlushCount += 1;
      this.player.setParams(delta);
    }
  }
}
