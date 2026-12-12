import {
  CEILING_Y,
  GROUND_Y,
  MODES,
  MODE_LABELS,
  PLAYER_SCREEN_X,
  createCheckpoint,
  createPlayer,
  tileToX,
} from './entities.js';
import { LEVELS, instantiateLevel } from './levels.js';
import { stepPhysics } from '../engine/physics.js';
import { EffectsManager } from '../render/effects.js';
import { DEFAULT_DIFFICULTY } from '../difficultySync.js';
import { getDifficultyConfig } from '../difficultyConfig.js';

const STORAGE_BEST_KEY = 'chromatic-dash-best-v1';
const STORAGE_BEST_CLASSIC_KEY = 'chromatic-dash-best-classic-v1';

export class GameState {
  constructor({ colorGraph, audio, onStateChange } = {}) {
    this.colorGraph = colorGraph;
    this.audio = audio;
    this.onStateChange = onStateChange || (() => {});
    this.effects = new EffectsManager();

    this.phase = 'title'; // 'title' | 'playing' | 'paused' | 'dying' | 'levelClear'
    this.levelId = 1;
    this.levelConfig = LEVELS[0];
    this.objects = [];
    this.endX = tileToX(180);

    this.player = createPlayer();
    this.cameraX = 0;

    this.attempts = 1;
    this.coinsCollected = 0;
    this.totalCoins = 3;
    this.progress = 0; // 0..1
    this.bestByLevel = this._loadBestMap(STORAGE_BEST_KEY);
    this.bestByLevelClassic = this._loadBestMap(STORAGE_BEST_CLASSIC_KEY);

    this.classicMode = false;
    this.practiceMode = false;
    this.difficultyId = DEFAULT_DIFFICULTY;
    this.difficultyConfig = getDifficultyConfig(DEFAULT_DIFFICULTY);
    this.checkpoints = [];
    this._autoCheckpointTimer = 0;

    this._deathTimer = 0;
    this._beatPhase = 0;
    this.time = 0;

    // Input state
    this.input = {
      holding: false,
      justPressed: false,
    };

    this.loadLevel(1, 'title');
  }

  _loadBestMap(storageKey = STORAGE_BEST_KEY) {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _saveBestMap(classic = this.classicMode) {
    const key = classic ? STORAGE_BEST_CLASSIC_KEY : STORAGE_BEST_KEY;
    const map = classic ? this.bestByLevelClassic : this.bestByLevel;
    try {
      localStorage.setItem(key, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }

  getBestPercent(levelId = this.levelId, classic = this.classicMode) {
    const map = classic ? this.bestByLevelClassic : this.bestByLevel;
    return Math.round((map[String(levelId)] || 0) * 100);
  }

  getProgressPercent() {
    return Math.min(100, Math.max(0, Math.round(this.progress * 100)));
  }

  getModeLabel() {
    return MODE_LABELS[this.player.mode] || 'CUBE';
  }

  getGravityLabel() {
    return this.player.gravityDir === 1 ? 'NORMAL G' : 'INVERTED G';
  }

  getEffectiveSpeedLabel() {
    const scale = this.difficultyConfig?.timeScale ?? 1.0;
    if (Math.abs(scale - 1.0) < 1e-4) {
      return this.player.speedLabel;
    }
    const effective = this.player.speedMult * scale;
    return `${Number(effective.toFixed(2))}×`;
  }

  setDifficulty(levelOrId) {
    const cfg = getDifficultyConfig(levelOrId);
    this.difficultyId = cfg.id;
    this.difficultyConfig = cfg;
    return cfg;
  }

  loadLevel(levelId = 1, nextPhase = 'playing') {
    const inst = instantiateLevel(levelId, { classic: this.classicMode });
    this.levelId = inst.config.id;
    this.levelConfig = inst.config;
    this.objects = inst.objects;
    this.endX = inst.endX;
    this.totalCoins = this.objects.filter((o) => o.kind === 'coin').length;

    this.attempts = 1;
    this.checkpoints = [];
    this._autoCheckpointTimer = 0;
    this.effects.clear();
    this.colorGraph?.setBiome(this.levelConfig.biome);

    this._spawnAtStart();
    this.phase = nextPhase;
    this.onStateChange(this);
  }

  _spawnAtStart() {
    this.player = createPlayer(tileToX(2));
    this.cameraX = this.player.x - PLAYER_SCREEN_X;
    this.coinsCollected = 0;
    this.progress = 0;
    this._deathTimer = 0;
    this._autoCheckpointTimer = 0;
    this.input.justPressed = false;
    for (const obj of this.objects) {
      if (obj.triggered) obj.triggered = false;
      if (obj.collected) obj.collected = false;
    }
  }

  _respawnFromCheckpoint() {
    const cp = this.checkpoints[this.checkpoints.length - 1];
    if (!cp) {
      this._spawnAtStart();
      return;
    }
    this.player = createPlayer(cp.x);
    this.player.y = cp.y;
    this.player.vy = 0;
    this.player.mode = cp.mode;
    this.player.gravityDir = cp.gravityDir;
    this.player.speedMult = cp.speedMult;
    this.player.speedLabel = cp.speedLabel;
    this.cameraX = this.player.x - PLAYER_SCREEN_X;
    this.progress = cp.progress;
    this._deathTimer = 0;
    this._autoCheckpointTimer = 0;
    this.input.justPressed = false;

    // Reset triggers ahead of checkpoint so portals/pads/orbs work again
    for (const obj of this.objects) {
      if (obj.x >= cp.x - 24) {
        if (obj.triggered) obj.triggered = false;
      }
    }
  }

  startLevel(levelId = this.levelId) {
    this.loadLevel(levelId, 'playing');
  }

  restartAttempt() {
    this.attempts += 1;
    this.effects.clear();
    if (this.practiceMode && this.checkpoints.length > 0) {
      this._respawnFromCheckpoint();
    } else {
      this._spawnAtStart();
    }
    this.phase = 'playing';
    this.onStateChange(this);
  }

  setClassicMode(enabled, { nextPhase } = {}) {
    const next = Boolean(enabled);
    if (this.classicMode === next) return this.classicMode;
    this.classicMode = next;
    const targetPhase = nextPhase || (this.phase === 'title' ? 'title' : 'playing');
    this.loadLevel(this.levelId, targetPhase);
    return this.classicMode;
  }

  toggleClassicMode() {
    return this.setClassicMode(!this.classicMode);
  }

  pause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.input.holding = false;
      this.onStateChange(this);
      return true;
    }
    return false;
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.input.holding = false;
      this.onStateChange(this);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.onStateChange(this);
    }
  }

  setPracticeMode(enabled) {
    this.practiceMode = Boolean(enabled);
    if (!this.practiceMode) {
      this.checkpoints = [];
    }
    this.onStateChange(this);
  }

  togglePracticeMode() {
    this.setPracticeMode(!this.practiceMode);
    return this.practiceMode;
  }

  placeCheckpoint() {
    if (!this.practiceMode || this.phase !== 'playing' || !this.player.alive) return false;
    const cp = createCheckpoint(this.player, this.progress);
    this.checkpoints.push(cp);
    this.effects.spawnRing(
      cp.x + this.player.w * 0.5,
      cp.y + this.player.h * 0.5,
      'success',
      48,
      0.32
    );
    this.audio?.sfx?.playCheckpoint();
    return true;
  }

  removeCheckpoint() {
    if (this.checkpoints.length === 0) return false;
    this.checkpoints.pop();
    return true;
  }

  pressJump() {
    if (!this.input.holding) {
      this.input.justPressed = true;
    }
    this.input.holding = true;
  }

  releaseJump() {
    this.input.holding = false;
  }

  update(dt) {
    this.time += dt;
    // 128 BPM beat phase (2.1333 beats/sec)
    this._beatPhase = (this._beatPhase + dt * (128 / 60)) % 1;

    this.effects.update(dt);

    if (this.phase === 'title' || this.phase === 'paused' || this.phase === 'levelClear') {
      this.colorGraph?.update(dt, {
        intensity: this.phase === 'levelClear' ? 0.85 : 0.2,
        danger: 0,
        reducedMotion: this.effects.reducedMotion,
      });
      return;
    }

    if (this.phase === 'dying') {
      this._deathTimer -= dt;
      this.colorGraph?.update(dt, {
        intensity: 0.2,
        danger: 0.9,
        reducedMotion: this.effects.reducedMotion,
      });
      if (this._deathTimer <= 0) {
        this.restartAttempt();
      }
      return;
    }

    // Active 'playing' tick (timeScale preserves exact jump arc geometry across all 11 difficulties)
    const timeScale = this.difficultyConfig?.timeScale ?? 1.0;
    const events = stepPhysics(this.player, this.objects, this.input, dt * timeScale, {
      classicMode: this.classicMode,
      difficulty: this.difficultyConfig,
    });
    this.input.justPressed = false;

    // Camera smoothly locks to player X
    this.cameraX = this.player.x - PLAYER_SCREEN_X;

    // Update level progress
    const startX = tileToX(2);
    const span = Math.max(1, this.endX - startX);
    this.progress = Math.max(0, Math.min(1, (this.player.x - startX) / span));

    if (!this.practiceMode) {
      const key = String(this.levelId);
      const bestMap = this.classicMode ? this.bestByLevelClassic : this.bestByLevel;
      if (this.progress > (bestMap[key] || 0)) {
        bestMap[key] = this.progress;
        this._saveBestMap(this.classicMode);
      }
    }

    // Auto-checkpoint in Practice Mode at difficulty-calibrated cadence when grounded
    const autoCpInterval = this.difficultyConfig?.autoCheckpointInterval ?? 3.5;
    if (this.practiceMode && this.player.alive) {
      this._autoCheckpointTimer += dt;
      if (
        this._autoCheckpointTimer >= autoCpInterval &&
        (this.player.grounded || this.player.mode === MODES.SHIP || this.player.mode === MODES.WAVE)
      ) {
        this._autoCheckpointTimer = 0;
        this.placeCheckpoint();
      }
    }

    // Handle physics events
    if (events.jumped) {
      const footY = this.player.gravityDir === 1 ? this.player.y + this.player.h : this.player.y;
      this.effects.spawnDust(
        this.player.x + this.player.w * 0.5,
        footY,
        'trail',
        6,
        this.player.gravityDir
      );
      this.audio?.sfx?.playJump({ mode: this.player.mode, gravityDir: this.player.gravityDir });
    }

    if (events.landed) {
      const footY = this.player.gravityDir === 1 ? this.player.y + this.player.h : this.player.y;
      this.effects.spawnDust(
        this.player.x + this.player.w * 0.5,
        footY,
        'brand',
        5,
        this.player.gravityDir
      );
    }

    if (events.padHit) {
      this.effects.spawnRing(
        events.padHit.x + events.padHit.w * 0.5,
        events.padHit.y,
        'pad',
        62,
        0.32
      );
      this.effects.spawnBurst(
        events.padHit.x + events.padHit.w * 0.5,
        events.padHit.y,
        'pad',
        10,
        220
      );
      this.colorGraph?.triggerPadPulse();
      this.audio?.sfx?.playPad(events.padHit.variant);
    }

    if (events.orbHit) {
      this.effects.spawnRing(events.orbHit.x, events.orbHit.y, 'pad', 72, 0.34);
      this.effects.spawnBurst(events.orbHit.x, events.orbHit.y, 'accent', 12, 240);
      this.colorGraph?.triggerPadPulse();
      this.audio?.sfx?.playOrb(events.orbHit.variant);
    }

    if (events.portalHit) {
      const px = events.portalHit.x + events.portalHit.w * 0.5;
      const py = this.player.y + this.player.h * 0.5;
      this.effects.spawnRing(px, py, 'portal', 95, 0.42);
      this.effects.spawnBurst(px, py, 'portal', 16, 280);
      this.effects.addShake(5);
      this.colorGraph?.triggerPortalShift();
      this.audio?.sfx?.playPortal(events.portalHit.portalType, events.portalHit.value);
    }

    if (events.coinCollected) {
      this.coinsCollected += 1;
      this.effects.spawnRing(events.coinCollected.x, events.coinCollected.y, 'success', 82, 0.42);
      this.effects.spawnBurst(events.coinCollected.x, events.coinCollected.y, 'success', 18, 280);
      this.colorGraph?.triggerPrismShift();
      this.audio?.sfx?.playCoin(this.coinsCollected);
    }

    if (events.died) {
      this.effects.spawnCrash(
        this.player.x + this.player.w * 0.5,
        this.player.y + this.player.h * 0.5
      );
      this.colorGraph?.triggerCrashFlash();
      this.audio?.sfx?.playCrash();
      this.phase = 'dying';
      this._deathTimer = 0.62;
      this.onStateChange(this);
      return;
    }

    // Check finish line
    if (this.player.x >= this.endX) {
      this.progress = 1;
      if (!this.practiceMode) {
        const bestMap = this.classicMode ? this.bestByLevelClassic : this.bestByLevel;
        bestMap[String(this.levelId)] = 1;
        this._saveBestMap(this.classicMode);
      }
      this.effects.spawnBurst(
        this.player.x + this.player.w * 0.5,
        this.player.y + this.player.h * 0.5,
        'success',
        28,
        360
      );
      this.colorGraph?.triggerPrismShift();
      this.audio?.sfx?.playLevelComplete();
      this.phase = 'levelClear';
      this.onStateChange(this);
      return;
    }

    // Update ChromaticGraph & Tartlet adaptive audio telemetry
    const speedIntensity = Math.max(0, Math.min(1, (this.player.speedMult - 0.8) / 0.7));
    const yNorm = Math.max(0, Math.min(1, (this.player.y - CEILING_Y) / (GROUND_Y - CEILING_Y)));

    this.colorGraph?.update(dt, {
      intensity: 0.25 + speedIntensity * 0.55 + this.progress * 0.2,
      danger: this.player.mode === MODES.WAVE ? 0.35 : 0.1,
      reducedMotion: this.effects.reducedMotion,
    });

    this.audio?.update(dt, {
      mode: this.player.mode,
      speedMult: this.player.speedMult,
      gravityDir: this.player.gravityDir,
      progress: this.progress,
      yNorm,
      playing: this.phase === 'playing',
    });
  }
}
