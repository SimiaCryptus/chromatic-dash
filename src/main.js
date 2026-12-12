import { themes } from '../themes.js';
import { ChromaticGraph } from './color/chromaticGraph.js';
import { createThemeSync } from './color/themeSync.js';
import { AudioManager } from './audio/audioManager.js';
import { GameLoop } from './engine/loop.js';
import { GameRenderer } from './render/renderer.js';
import { GameState } from './game/state.js';
import { LEVELS } from './game/levels.js';
import { createUrlSettings, parsers } from './urlSettings.js';
import { DEFAULT_DIFFICULTY, createDifficultySync, normalizeDifficulty } from './difficultySync.js';
import { getDifficultyConfig } from './difficultyConfig.js';

const canvas = document.getElementById('game-canvas');
const tartletPlayer = document.getElementById('soundtrack-player');

// HUD elements
const levelEl = document.getElementById('hud-level');
const progressEl = document.getElementById('hud-progress');
const bestEl = document.getElementById('hud-best');
const attemptEl = document.getElementById('hud-attempt');
const coinsEl = document.getElementById('hud-coins');
const pillDifficulty = document.getElementById('pill-difficulty');
const pillClassic = document.getElementById('pill-classic');
const pillMode = document.getElementById('pill-mode');
const pillGravity = document.getElementById('pill-gravity');
const pillSpeed = document.getElementById('pill-speed');
const pillSpectrum = document.getElementById('pill-spectrum');

// Overlays & controls
const overlay = document.getElementById('game-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const overlayMeta = document.getElementById('overlay-meta');
const modePicker = document.getElementById('mode-picker');
const btnModeSignature = document.getElementById('btn-mode-signature');
const btnModeClassic = document.getElementById('btn-mode-classic');
const modeDesc = document.getElementById('mode-desc');
const levelPicker = document.getElementById('level-picker');
const primaryBtn = document.getElementById('btn-primary');
const secondaryBtn = document.getElementById('btn-secondary');
const difficultySelect = document.getElementById('difficulty-select');
const practiceBtn = document.getElementById('btn-practice');
const pauseBtn = document.getElementById('btn-pause');
const muteBtn = document.getElementById('btn-mute');
const audioDrawerBtn = document.getElementById('btn-audio-drawer');
const audioDrawer = document.getElementById('audio-drawer');
const themeDropdown = document.querySelector('.theme-dropdown');
const themeMenu = document.getElementById('theme-list');
const lockThemeToggle = document.getElementById('toggle-lock-theme');
const helpBtn = document.getElementById('btn-help');
const helpModal = document.getElementById('help-modal');
const helpCloseBtn = document.getElementById('btn-help-close');
const stageWrap = document.querySelector('.stage-wrap');

// Linkable URL settings (preserves unrelated params like ?theme= and ?mute=)
const urlSettings = createUrlSettings({
  schema: {
    level: {
      default: 1,
      parse: parsers.int(1, LEVELS.length, 1),
      serialize: (v) => String(v),
    },
    classic: {
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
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
    difficulty: {
      default: DEFAULT_DIFFICULTY,
      parse: (raw) => normalizeDifficulty(raw),
      serialize: (v) => (v === DEFAULT_DIFFICULTY ? null : v),
    },
  },
});

function hasClassicModeAlias() {
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'classic';
}

function shouldAutostart() {
  const params = new URLSearchParams(window.location.search);
  const auto = params.get('autostart');
  return auto === '1' || auto === 'true' || params.has('room');
}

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

function syncDifficultyUi(info) {
  if (difficultySelect && difficultySelect.value !== info.id) {
    difficultySelect.value = info.id;
  }
  if (pillDifficulty) {
    pillDifficulty.textContent = info.shortLabel;
    pillDifficulty.title = `${info.label} — ${info.description}`;
  }
  if (pillSpeed) {
    pillSpeed.textContent = `${game.getEffectiveSpeedLabel()} SPEED`;
  }
}

const difficultySync = createDifficultySync({
  onApply(info, { source }) {
    game.setDifficulty(info.id);
    syncDifficultyUi(info);
    if (booted && (source === 'game' || source === 'bar' || source === 'storage')) {
      urlSettings.write({ difficulty: info.id });
    }
  },
});

if (difficultySelect) {
  difficultySync.populateSelect(difficultySelect);
  difficultySelect.addEventListener('change', (e) => {
    difficultySelect.blur();
    difficultySync.set(e.target.value);
  });
}
syncDifficultyUi(difficultySync.getInfo());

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

// Sync Classic Mode controls & HUD indicator
function syncModeUi(state = game) {
  const isClassic = Boolean(state.classicMode);
  if (pillClassic) pillClassic.hidden = !isClassic;
  if (pillGravity) pillGravity.hidden = isClassic;
  if (btnModeSignature) {
    btnModeSignature.classList.toggle('active', !isClassic);
    btnModeSignature.setAttribute('aria-pressed', String(!isClassic));
  }
  if (btnModeClassic) {
    btnModeClassic.classList.toggle('active', isClassic);
    btnModeClassic.setAttribute('aria-pressed', String(isClassic));
  }
  if (modeDesc) {
    modeDesc.textContent = isClassic
      ? 'Classic Single-Form Runner · Pure Cube jumping, no form or gravity portals'
      : 'Form-shifting portals, gravity flips & 4 vehicle modes';
  }
}

// Overlay management
function syncOverlay(state = game) {
  const { phase, levelConfig, attempts, coinsCollected, totalCoins } = state;

  practiceBtn.textContent = state.practiceMode ? 'Practice: On' : 'Practice: Off';
  practiceBtn.setAttribute('aria-pressed', String(state.practiceMode));
  syncModeUi(state);

  if (booted) {
    urlSettings.write({
      level: state.levelId,
      classic: state.classicMode,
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
    overlaySubtitle.textContent = state.classicMode
      ? `Classic Cube Runner — ${levelConfig.title}`
      : levelConfig.subtitle;
    if (modePicker) modePicker.hidden = false;
    if (modeDesc) modeDesc.hidden = false;
    levelPicker.hidden = false;
    renderLevelPicker(state);
    overlayMeta.textContent =
      'Jump / Fly: Hold Space, ↑, W, or Click  •  Practice Checkpoints: Z / X  •  Pause: P / Esc  •  Help: ?';
    primaryBtn.textContent = `Play Level ${levelConfig.id}`;
    primaryBtn.hidden = false;
    secondaryBtn.hidden = true;
  } else if (phase === 'paused') {
    overlayTitle.textContent = 'Paused';
    overlaySubtitle.textContent = `Level ${levelConfig.id}: ${levelConfig.title} (${state.getProgressPercent()}%)`;
    if (modePicker) modePicker.hidden = true;
    if (modeDesc) modeDesc.hidden = true;
    levelPicker.hidden = true;
    const rulesetLabel = state.classicMode ? 'Classic Cube' : state.getModeLabel();
    overlayMeta.textContent = `Attempt ${attempts}  •  Mode: ${rulesetLabel}  •  Best: ${state.getBestPercent()}%`;
    primaryBtn.textContent = 'Resume';
    primaryBtn.hidden = false;
    secondaryBtn.textContent = 'Level Select';
    secondaryBtn.hidden = false;
    pauseBtn.textContent = 'Resume';
  } else if (phase === 'levelClear') {
    overlayTitle.textContent = `Level ${levelConfig.id} Complete!`;
    overlaySubtitle.textContent = `${levelConfig.title} cleared in ${attempts} attempt${attempts === 1 ? '' : 's'} · Prisms: ${coinsCollected}/${totalCoins}`;
    if (modePicker) modePicker.hidden = false;
    if (modeDesc) modeDesc.hidden = false;
    levelPicker.hidden = false;
    renderLevelPicker(state);
    overlayMeta.textContent = state.practiceMode
      ? 'Cleared in Practice Mode — turn Practice Off to record official 100%!'
      : state.classicMode
        ? 'Classic Cube run complete — try the next level or switch to Signature Mode!'
        : 'Spectrum synchronized — ready for the next rhythm gauntlet!';
    const hasNext = levelConfig.id < LEVELS.length;
    primaryBtn.textContent = hasNext ? `Next: Level ${levelConfig.id + 1}` : 'Replay Finale';
    primaryBtn.hidden = false;
    secondaryBtn.textContent = 'Replay Level';
    secondaryBtn.hidden = false;
  }
}

btnModeSignature?.addEventListener('click', () => {
  game.setClassicMode(false, { nextPhase: game.phase === 'levelClear' ? 'title' : game.phase });
});

btnModeClassic?.addEventListener('click', () => {
  game.setClassicMode(true, { nextPhase: game.phase === 'levelClear' ? 'title' : game.phase });
});

let helpReturnFocus = null;
function openHelpModal() {
  if (!helpModal || !helpModal.hidden) return;
  helpReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (game.phase === 'playing') {
    game.pause();
  }
  helpModal.hidden = false;
  helpCloseBtn?.focus();
}

function closeHelpModal() {
  if (!helpModal || helpModal.hidden) return;
  helpModal.hidden = true;
  if (helpReturnFocus && typeof helpReturnFocus.focus === 'function') {
    helpReturnFocus.focus();
  }
  helpReturnFocus = null;
}

helpBtn?.addEventListener('click', () => {
  if (helpModal?.hidden) openHelpModal();
  else closeHelpModal();
});

helpCloseBtn?.addEventListener('click', () => {
  closeHelpModal();
});

helpModal?.addEventListener('click', (e) => {
  if (e.target === helpModal) {
    closeHelpModal();
  }
});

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

function isEditableElement(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

window.addEventListener('keydown', async (e) => {
  // Never swallow browser/OS shortcuts (Ctrl/Cmd/Alt combinations, including Alt+G)
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const active = document.activeElement;

  // Escape always closes topmost modal/drawer, blurs focused inputs, or toggles Pause
  if (e.key === 'Escape') {
    if (helpModal && !helpModal.hidden) {
      e.preventDefault();
      closeHelpModal();
      return;
    }
    if (themeDropdown?.open) {
      e.preventDefault();
      themeDropdown.open = false;
      return;
    }
    if (!audioDrawer.hidden) {
      e.preventDefault();
      audioDrawer.hidden = true;
      audioDrawerBtn.setAttribute('aria-expanded', 'false');
      return;
    }
    if (isEditableElement(active)) {
      active.blur();
      return;
    }
    game.togglePause();
    return;
  }

  // Ignore single-key game shortcuts while typing in inputs/selects
  if (isEditableElement(active)) return;

  if (e.key === '?' || e.key === 'F1') {
    e.preventDefault();
    if (helpModal?.hidden) openHelpModal();
    else closeHelpModal();
    return;
  }

  // Block gameplay shortcuts while Help modal is open
  if (helpModal && !helpModal.hidden) return;

  if (e.key === 'Enter') {
    if (active?.tagName === 'BUTTON' && !active.hidden && active.offsetParent !== null) {
      return;
    }
    if (game.phase === 'title' || game.phase === 'paused' || game.phase === 'levelClear') {
      e.preventDefault();
      primaryBtn.click();
    }
    return;
  }

  if (JUMP_KEYS.has(e.key)) {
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
  } else if (e.key === 'p' || e.key === 'P') {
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

// Auto-pause when tab is hidden so returning never causes an unfair crash
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.releaseJump();
    game.pause();
  }
});

window.addEventListener('resize', () => renderer.resize());
if (typeof ResizeObserver !== 'undefined' && stageWrap) {
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(stageWrap);
}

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
  pillSpeed.textContent = `${game.getEffectiveSpeedLabel()} SPEED`;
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
const initialClassic = initialSettings.classic || hasClassicModeAlias();
lockThemeToggle.checked = initialSettings.lockTheme;
colorGraph.setLocked(initialSettings.lockTheme);
if (initialSettings.practice) {
  game.setPracticeMode(true);
}
if (initialClassic) {
  game.setClassicMode(true, { nextPhase: 'title' });
}
if (initialSettings.level !== 1) {
  game.loadLevel(initialSettings.level, 'title');
}
if (shouldAutostart()) {
  game.startLevel(game.levelId);
}
booted = true;

urlSettings.onNavigate((next) => {
  const nextClassic = next.classic || hasClassicModeAlias();
  lockThemeToggle.checked = next.lockTheme;
  colorGraph.setLocked(next.lockTheme);
  if (game.practiceMode !== next.practice) {
    game.setPracticeMode(next.practice);
  }
  if (game.classicMode !== nextClassic) {
    game.setClassicMode(nextClassic, { nextPhase: 'title' });
  }
  if (game.levelId !== next.level) {
    game.loadLevel(next.level, 'title');
  }
  if (next.difficulty && next.difficulty !== difficultySync.get()) {
    difficultySync.set(next.difficulty);
  }
});

syncOverlay(game);
if (game.phase === 'title') {
  primaryBtn.focus({ preventScroll: true });
}
loop.start();

// Expose state for automated Playwright testing and inspection
window.__chromaticDash = {
  game,
  colorGraph,
  audio,
  audioSync: audio.audioSync,
  themeSync,
  difficultySync,
  getDifficultyConfig,
  urlSettings,
};
