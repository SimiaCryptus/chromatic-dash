import { themes } from '../themes.js';
import { ChromaticGraph } from './color/chromaticGraph.js';
import { createThemeSync } from './color/themeSync.js';
import { AudioManager } from './audio/audioManager.js';
import { GameLoop } from './engine/loop.js';
import { GameRenderer } from './render/renderer.js';
import { GameState } from './game/state.js';
import { LEVELS } from './game/levels.js';
import { createUrlSettings, parsers } from './urlSettings.js';

const canvas = document.getElementById('game-canvas');
const tartletPlayer = document.getElementById('soundtrack-player');

// HUD elements
const levelEl = document.getElementById('hud-level');
const progressEl = document.getElementById('hud-progress');
const bestEl = document.getElementById('hud-best');
const attemptEl = document.getElementById('hud-attempt');
const coinsEl = document.getElementById('hud-coins');
const pillMode = document.getElementById('pill-mode');
const pillGravity = document.getElementById('pill-gravity');
const pillSpeed = document.getElementById('pill-speed');
const pillSpectrum = document.getElementById('pill-spectrum');

// Overlays & controls
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const overlayMeta = document.getElementById('overlay-meta');
const levelPicker = document.getElementById('level-picker');
const primaryBtn = document.getElementById('btn-primary');
const secondaryBtn = document.getElementById('btn-secondary');
const practiceBtn = document.getElementById('btn-practice');
const pauseBtn = document.getElementById('btn-pause');
const muteBtn = document.getElementById('btn-mute');
const audioDrawerBtn = document.getElementById('btn-audio-drawer');
const audioDrawer = document.getElementById('audio-drawer');
const themeMenu = document.getElementById('theme-list');
const lockThemeToggle = document.getElementById('toggle-lock-theme');

// Linkable URL settings (preserves unrelated params like ?theme= and ?mute=)
const urlSettings = createUrlSettings({
  schema: {
    level: {
      default: 1,
      parse: parsers.int(1, LEVELS.length, 1),
      serialize: (v) => String(v),
    },
    practice: {
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
    },
    lockTheme: {
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
    },
  },
});

function syncMuteButton(prefs) {
  const muted = Boolean(prefs?.muted);
  muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  muteBtn.setAttribute('aria-pressed', String(muted));
}

let booted = false;

// Initialize core systems
const colorGraph = new ChromaticGraph();
const audio = new AudioManager(tartletPlayer, { onPrefsChange: syncMuteButton });
syncMuteButton(audio.audioSync.get());
const renderer = new GameRenderer(canvas);

const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
const game = new GameState({
  colorGraph,
  audio,
  onStateChange: syncOverlay,
});
game.effects.reducedMotion = motionMedia.matches;
motionMedia.addEventListener('change', (e) => {
  game.effects.reducedMotion = e.matches;
});

// Preload soundtrack text (playback remains locked until user gesture)
audio.loadSoundtrack('./audio/soundtrack.tartlet');

// Build extensible ThemeCAD theme switcher synced with cognotik:theme & <cognotik-game-bar>
function syncThemePickerActive(activeId) {
  for (const el of themeMenu.querySelectorAll('.theme-option')) {
    el.classList.toggle('active', el.dataset.themeId === activeId);
  }
}

const themeSync = createThemeSync({
  gameId: 'chromatic-dash',
  themes,
  legacyStorageKeys: ['chromatic-dash-theme'],
  onApply: (themeId) => {
    colorGraph.selectTheme(themeId);
    syncThemePickerActive(themeId);
  },
});

function buildThemePicker() {
  const activeId = themeSync.getTheme();
  themeMenu.innerHTML = '';
  for (const t of themes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-option';
    btn.dataset.themeId = t.id;
    if (t.id === activeId) btn.classList.add('active');

    const chips = document.createElement('span');
    chips.className = 'theme-chips';
    for (const swatchKey of ['canvas', 'brand', 'accent']) {
      const dot = document.createElement('i');
      dot.style.background = t.swatches[swatchKey];
      chips.append(dot);
    }

    const label = document.createElement('span');
    label.textContent = t.label;

    btn.append(chips, label);
    btn.addEventListener('click', () => {
      themeSync.select(t.id);
    });
    themeMenu.append(btn);
  }
}
buildThemePicker();

lockThemeToggle.addEventListener('change', (e) => {
  const locked = e.target.checked;
  colorGraph.setLocked(locked);
  urlSettings.write({ lockTheme: locked });
});

// Build 6-level selector chips
function renderLevelPicker(state = game) {
  levelPicker.innerHTML = '';
  for (const lvl of LEVELS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'level-chip';
    btn.dataset.levelId = String(lvl.id);
    if (lvl.id === state.levelId) btn.classList.add('active');

    const best = state.getBestPercent(lvl.id);
    btn.innerHTML = `<span>${lvl.id}. ${lvl.title}</span><small>${lvl.difficulty} · Best ${best}%</small>`;
    btn.addEventListener('click', () => {
      state.loadLevel(lvl.id, 'title');
    });
    levelPicker.append(btn);
  }
}

// Overlay management
function syncOverlay(state = game) {
  const { phase, levelConfig, attempts, coinsCollected, totalCoins } = state;

  practiceBtn.textContent = state.practiceMode ? 'Practice: On' : 'Practice: Off';
  practiceBtn.setAttribute('aria-pressed', String(state.practiceMode));
  if (booted) {
    urlSettings.write({
      level: state.levelId,
      practice: state.practiceMode,
      lockTheme: lockThemeToggle.checked,
    });
  }

  if (phase === 'playing' || phase === 'dying') {
    overlay.hidden = true;
    pauseBtn.textContent = 'Pause';
    return;
  }

  overlay.hidden = false;
  if (phase === 'title') {
    overlayTitle.textContent = 'Chromatic Dash';
    overlaySubtitle.textContent = levelConfig.subtitle;
    levelPicker.hidden = false;
    renderLevelPicker(state);
    overlayMeta.textContent =
      'Jump / Fly: Hold Space, ↑, W, or Click  •  Practice Checkpoints: Z / X  •  Pause: P';
    primaryBtn.textContent = `Play Level ${levelConfig.id}`;
    primaryBtn.hidden = false;
    secondaryBtn.hidden = true;
  } else if (phase === 'paused') {
    overlayTitle.textContent = 'Paused';
    overlaySubtitle.textContent = `Level ${levelConfig.id}: ${levelConfig.title} (${state.getProgressPercent()}%)`;
    levelPicker.hidden = true;
    overlayMeta.textContent = `Attempt ${attempts}  •  Mode: ${state.getModeLabel()}  •  Best: ${state.getBestPercent()}%`;
    primaryBtn.textContent = 'Resume';
    primaryBtn.hidden = false;
    secondaryBtn.textContent = 'Level Select';
    secondaryBtn.hidden = false;
    pauseBtn.textContent = 'Resume';
  } else if (phase === 'levelClear') {
    overlayTitle.textContent = `Level ${levelConfig.id} Complete!`;
    overlaySubtitle.textContent = `${levelConfig.title} cleared in ${attempts} attempt${attempts === 1 ? '' : 's'} · Prisms: ${coinsCollected}/${totalCoins}`;
    levelPicker.hidden = false;
    renderLevelPicker(state);
    overlayMeta.textContent = state.practiceMode
      ? 'Cleared in Practice Mode — turn Practice Off to record official 100%!'
      : 'Spectrum synchronized — ready for the next rhythm gauntlet!';
    const hasNext = levelConfig.id < LEVELS.length;
    primaryBtn.textContent = hasNext ? `Next: Level ${levelConfig.id + 1}` : 'Replay Finale';
    primaryBtn.hidden = false;
    secondaryBtn.textContent = 'Replay Level';
    secondaryBtn.hidden = false;
  }
}

primaryBtn.addEventListener('click', async () => {
  primaryBtn.blur();
  await audio.unlockAndStartMusic();
  if (game.phase === 'title') {
    game.startLevel(game.levelId);
  } else if (game.phase === 'paused') {
    game.togglePause();
  } else if (game.phase === 'levelClear') {
    const nextId = game.levelId < LEVELS.length ? game.levelId + 1 : game.levelId;
    game.startLevel(nextId);
  }
});

secondaryBtn.addEventListener('click', async () => {
  secondaryBtn.blur();
  await audio.unlockAndStartMusic();
  if (game.phase === 'paused') {
    game.loadLevel(game.levelId, 'title');
  } else if (game.phase === 'levelClear') {
    game.startLevel(game.levelId);
  }
});

practiceBtn.addEventListener('click', () => {
  practiceBtn.blur();
  game.togglePracticeMode();
});

pauseBtn.addEventListener('click', () => {
  pauseBtn.blur();
  if (game.phase === 'playing' || game.phase === 'paused') {
    game.togglePause();
  }
});

muteBtn.addEventListener('click', async () => {
  const muted = audio.toggleMute();
  if (!muted && !audio.unlocked) {
    await audio.unlockAndStartMusic();
  }
});

audioDrawerBtn.addEventListener('click', () => {
  const open = !audioDrawer.hidden;
  audioDrawer.hidden = open;
  audioDrawerBtn.setAttribute('aria-expanded', String(!open));
});

// Pointer & touch jump/fly controls on canvas
canvas.addEventListener('pointerdown', async (e) => {
  e.preventDefault();
  await audio.unlockAndStartMusic();
  if (game.phase === 'title') {
    game.startLevel(game.levelId);
  } else if (game.phase === 'playing') {
    game.pressJump();
  }
});

window.addEventListener('pointerup', () => {
  game.releaseJump();
});

window.addEventListener('pointercancel', () => {
  game.releaseJump();
});

// Keyboard controls
const JUMP_KEYS = new Set([' ', 'ArrowUp', 'w', 'W']);

window.addEventListener('keydown', async (e) => {
  if (JUMP_KEYS.has(e.key)) {
    const active = document.activeElement;
    if (
      e.key === ' ' &&
      active?.tagName === 'BUTTON' &&
      !active.hidden &&
      active.offsetParent !== null
    ) {
      return;
    }
    e.preventDefault();
    await audio.unlockAndStartMusic();
    if (game.phase === 'title') {
      game.startLevel(game.levelId);
    } else if (game.phase === 'playing') {
      game.pressJump();
    }
  } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    game.togglePause();
  } else if (e.key === 'r' || e.key === 'R') {
    if (game.phase === 'playing' || game.phase === 'dying' || game.phase === 'paused') {
      game.restartAttempt();
    }
  } else if (e.key === 'z' || e.key === 'Z') {
    game.placeCheckpoint();
  } else if (e.key === 'x' || e.key === 'X') {
    game.removeCheckpoint();
  } else if (e.key === 'm' || e.key === 'M') {
    const muted = audio.toggleMute();
    if (!muted && !audio.unlocked) {
      await audio.unlockAndStartMusic();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (JUMP_KEYS.has(e.key)) {
    game.releaseJump();
  }
});

window.addEventListener('resize', () => renderer.resize());

// Throttled HUD refresh
let hudAccum = 0;
function updateHud(dt) {
  hudAccum += dt;
  if (hudAccum < 0.08) return;
  hudAccum = 0;

  levelEl.textContent = `${game.levelId} · ${game.levelConfig.title}`;
  progressEl.textContent = `${game.getProgressPercent()}%`;
  bestEl.textContent = `${game.getBestPercent()}%`;
  attemptEl.textContent = String(game.attempts);

  const filled = '◆'.repeat(game.coinsCollected);
  const empty = '◇'.repeat(Math.max(0, game.totalCoins - game.coinsCollected));
  coinsEl.textContent = filled + empty;

  pillMode.textContent = game.getModeLabel();
  pillGravity.textContent = game.getGravityLabel();
  pillSpeed.textContent = `${game.player.speedLabel} SPEED`;
  pillSpectrum.textContent = colorGraph.getStatusLabel();
}

const loop = new GameLoop({
  fixedDt: 1 / 120,
  onUpdate: (dt) => {
    game.update(dt);
  },
  onRender: (frameDt) => {
    renderer.render(frameDt, game, colorGraph);
    updateHud(frameDt);
  },
});

const initialSettings = urlSettings.read();
lockThemeToggle.checked = initialSettings.lockTheme;
colorGraph.setLocked(initialSettings.lockTheme);
if (initialSettings.practice) {
  game.setPracticeMode(true);
}
if (initialSettings.level !== 1) {
  game.loadLevel(initialSettings.level, 'title');
}
booted = true;

urlSettings.onNavigate((next) => {
  lockThemeToggle.checked = next.lockTheme;
  colorGraph.setLocked(next.lockTheme);
  if (game.practiceMode !== next.practice) {
    game.setPracticeMode(next.practice);
  }
  if (game.levelId !== next.level) {
    game.loadLevel(next.level, 'title');
  }
});

syncOverlay(game);
loop.start();

// Expose state for automated Playwright testing and inspection
window.__chromaticDash = {
  game,
  colorGraph,
  audio,
  audioSync: audio.audioSync,
  themeSync,
  urlSettings,
};
