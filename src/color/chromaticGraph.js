import { themes, defaultTheme, applyTheme } from '../../themes.js';
import { themePaths } from '../../theme-paths.js';
import { parseOklchToOklab, lerpOklch, tweakOklab, oklabToCss } from './oklab.js';

/**
 * ChromaticGraph for Chromatic Dash
 *
 * Treats ThemeCAD-solved themes as vertices in a perceptual color graph.
 * Continuously interpolates between same-polarity vertices in OKLCH space based on:
 *   - Level biome region (pairs/triads of solved themes)
 *   - Beat-synced ambient orbital drift along graph edges
 *   - Speed multiplier & intensity (pulls smoothly toward higher-energy vertices)
 *   - Portal transitions, jump pad/orb hits, and prism coin pickups
 *
 * Updates both an in-memory OKLab palette for the Canvas renderer AND
 * live CSS custom properties on `:root` (~20Hz) so HUD + `<tartlet-player>` stay in sync.
 */

const TOKEN_MAP = {
  canvas: '--color-canvas',
  surface1: '--color-surface-1',
  surface2: '--color-surface-2',
  text: '--color-text',
  textMuted: '--color-text-muted',
  border: '--color-border',
  brand: '--color-brand',
  brandHover: '--color-brand-hover',
  onAccent: '--color-on-accent',
  link: '--color-link',
  accent: '--color-accent',
  player: '--color-player',
  trail: '--color-trail',
  block1: '--color-block-1',
  block2: '--color-block-2',
  block3: '--color-block-3',
  block4: '--color-block-4',
  block5: '--color-block-5',
  block6: '--color-block-6',
  pad: '--color-pad',
  portal: '--color-portal',
  warning: '--color-warning',
  danger: '--color-danger',
  success: '--color-success',
};

const TOKEN_KEYS = Object.keys(TOKEN_MAP);

const GRAPH_EDGES = {
  mainMenu: ['synthwave', 'hydroZone', 'solstice', 'jungleBiome'],
  newGame: ['questLog', 'powerUp'],
  hardcoreMode: ['mainMenu', 'synthwave', 'hydroZone'],
  synthwave: ['hydroZone', 'solstice', 'jungleBiome', 'rosewood', 'mainMenu'],
  hydroZone: ['synthwave', 'solstice', 'amberCrt', 'jungleBiome', 'mainMenu'],
  jungleBiome: ['synthwave', 'solstice', 'hydroZone', 'amberCrt'],
  questLog: ['powerUp', 'newGame'],
  powerUp: ['questLog', 'newGame'],
  rosewood: ['synthwave', 'amberCrt', 'solstice'],
  amberCrt: ['rosewood', 'hydroZone', 'jungleBiome', 'solstice'],
  solstice: ['synthwave', 'hydroZone', 'jungleBiome', 'rosewood', 'amberCrt'],
};

const MAX_SMOOTH_KEYFRAME_STEP = 0.25;

function clonePalette(palette) {
  const out = {};
  for (const key of TOKEN_KEYS) {
    const c = palette[key];
    out[key] = { L: c.L, a: c.a, b: c.b };
  }
  return out;
}

function isPathContinuous(keyframes) {
  if (!keyframes || keyframes.length < 2) return true;
  for (let i = 1; i < keyframes.length; i++) {
    const a = keyframes[i - 1].tokens;
    const b = keyframes[i].tokens;
    const polA = a.text[0] >= a.canvas[0];
    const polB = b.text[0] >= b.canvas[0];
    if (polA !== polB) return false;
    const dCanvas = Math.hypot(
      b.canvas[0] - a.canvas[0],
      b.canvas[1] - a.canvas[1],
      b.canvas[2] - a.canvas[2]
    );
    const dText = Math.hypot(b.text[0] - a.text[0], b.text[1] - a.text[1], b.text[2] - a.text[2]);
    if (dCanvas > MAX_SMOOTH_KEYFRAME_STEP || dText > MAX_SMOOTH_KEYFRAME_STEP) {
      return false;
    }
  }
  return true;
}

export class ChromaticGraph {
  constructor() {
    this.nodes = new Map();
    for (const t of themes) {
      const parsed = {};
      for (const key of TOKEN_KEYS) {
        const prop = TOKEN_MAP[key];
        parsed[key] = parseOklchToOklab(t.tokens[prop]);
      }
      this.nodes.set(t.id, {
        id: t.id,
        label: t.label,
        colorScheme: t.colorScheme,
        tokens: parsed,
      });
    }

    this.locked = false;
    this.lockedThemeId = defaultTheme;
    this.biomeNodes = ['mainMenu', 'synthwave', 'hydroZone'];
    this.activeVertex = defaultTheme;
    this.targetVertex = this.biomeNodes[1] || defaultTheme;
    this.edgeProgress = 0;
    this._fromPalette = null;

    // Live reactive drivers
    this.speedEnergy = 0;
    this.dangerWeight = 0;
    this.portalFlash = 0;
    this.padFlash = 0;
    this.prismFlash = 0;
    this.crashFlash = 0;
    this.transitionBoost = 0;
    this.time = 0;

    this.current = {};
    this.css = {};
    this._domSyncAccum = 0;

    this._setPaletteFromNode(defaultTheme);
  }

  _setPaletteFromNode(id) {
    const node = this.nodes.get(id) || this.nodes.get(defaultTheme);
    for (const key of TOKEN_KEYS) {
      this.current[key] = { ...node.tokens[key] };
      this.css[key] = oklabToCss(this.current[key]);
    }
  }

  isTransitionAllowed(idA, idB) {
    if (idA === idB) return true;
    const nodeA = this.nodes.get(idA);
    const nodeB = this.nodes.get(idB);
    if (!nodeA || !nodeB) return false;
    if (nodeA.colorScheme !== nodeB.colorScheme) return false;
    const key = idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
    const keyframes = themePaths[key];
    if (keyframes && !isPathContinuous(keyframes)) return false;
    return true;
  }

  getAllowedNeighbors(id) {
    const raw = GRAPH_EDGES[id] || [];
    const allowed = raw.filter((n) => n !== id && this.isTransitionAllowed(id, n));
    if (allowed.length > 0) return allowed;
    const out = [];
    for (const otherId of this.nodes.keys()) {
      if (otherId !== id && this.isTransitionAllowed(id, otherId)) out.push(otherId);
    }
    return out;
  }

  setBiome(nodeIds) {
    const existing = (nodeIds || []).filter((id) => this.nodes.has(id));
    if (existing.length === 0) return;

    // Preserve light polarity if the user explicitly chose a light theme.
    const currentScheme = this.nodes.get(this.activeVertex)?.colorScheme;
    const anchorScheme = this.nodes.get(existing[0])?.colorScheme;
    if (currentScheme === 'light' && anchorScheme === 'dark') {
      const lightNodes = [this.activeVertex, ...this.getAllowedNeighbors(this.activeVertex)];
      this.biomeNodes = lightNodes;
      return;
    }

    const anchor = existing[0];
    const compatible = existing.filter((id) => this.isTransitionAllowed(anchor, id));
    if (compatible.length < 2) {
      const neighbors = this.getAllowedNeighbors(anchor);
      if (neighbors.length > 0) compatible.push(neighbors[0]);
    }
    this.biomeNodes = compatible;
    if (!this.locked) {
      this.activeVertex = compatible[0];
      this.targetVertex = compatible[1] || compatible[0];
      this.edgeProgress = 0;
      this._fromPalette = null;
      this._setPaletteFromNode(this.activeVertex);
    }
  }

  selectTheme(id) {
    if (!this.nodes.has(id)) return;
    this.lockedThemeId = id;
    this.activeVertex = id;
    const neighbors = this.getAllowedNeighbors(id);
    this.targetVertex = neighbors[0] || id;
    this.edgeProgress = 0;
    this._fromPalette = null;
    this._domSyncAccum = 0;
    applyTheme(id);
    this._setPaletteFromNode(id);
    this._clearInlineOverrides();
  }

  setLocked(locked) {
    this.locked = Boolean(locked);
    if (this.locked) {
      applyTheme(this.lockedThemeId);
      this._setPaletteFromNode(this.lockedThemeId);
      this._clearInlineOverrides();
    }
  }

  _beginSmoothShift(nextTarget, { boost = 0.5 } = {}) {
    if (!nextTarget || !this.nodes.has(nextTarget)) return false;
    if (!this.isTransitionAllowed(this.activeVertex, nextTarget)) return false;
    this._fromPalette = clonePalette(this.current);
    this.targetVertex = nextTarget;
    this.edgeProgress = 0;
    this.transitionBoost = Math.max(this.transitionBoost, boost);
    return true;
  }

  _pickNextVertex({ excludeTarget = true } = {}) {
    const neighbors = this.getAllowedNeighbors(this.activeVertex);
    if (neighbors.length === 0) return null;
    const pool = excludeTarget ? neighbors.filter((n) => n !== this.targetVertex) : neighbors;
    const candidates = pool.length > 0 ? pool : neighbors;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  triggerPortalShift() {
    this.portalFlash = 1.0;
    if (this.locked) return false;
    const next = this._pickNextVertex({ excludeTarget: true });
    return this._beginSmoothShift(next, { boost: 0.72 });
  }

  triggerPrismShift() {
    this.prismFlash = 1.0;
    if (this.locked) return false;
    const next = this._pickNextVertex({ excludeTarget: true });
    return this._beginSmoothShift(next, { boost: 0.65 });
  }

  triggerPadPulse() {
    this.padFlash = 0.85;
  }

  triggerCrashFlash() {
    this.crashFlash = 1.0;
  }

  _sampleEdge(idA, idB, t) {
    const nodeA = this.nodes.get(idA) || this.nodes.get(defaultTheme);
    const nodeB = this.nodes.get(idB) || nodeA;
    if (idA === idB) return nodeA.tokens;

    const forward = idA < idB;
    const key = forward ? `${idA}|${idB}` : `${idB}|${idA}`;
    const keyframes = themePaths[key];

    if (keyframes && keyframes.length >= 2) {
      const uRaw = forward ? t : 1 - t;
      const u = uRaw <= 0 ? 0 : uRaw >= 1 ? 1 : uRaw;
      let hi = 1;
      while (hi < keyframes.length - 1 && keyframes[hi].u < u) hi++;
      const kf0 = keyframes[hi - 1];
      const kf1 = keyframes[hi];
      const span = kf1.u - kf0.u;
      const alpha = span > 1e-6 ? Math.max(0, Math.min(1, (u - kf0.u) / span)) : 0;
      const pol0 = kf0.tokens.text[0] >= kf0.tokens.canvas[0];
      const pol1 = kf1.tokens.text[0] >= kf1.tokens.canvas[0];
      const out = {};
      if (pol0 !== pol1) {
        const chosen = alpha < 0.5 ? kf0.tokens : kf1.tokens;
        for (const k of TOKEN_KEYS) {
          const v = chosen[k];
          out[k] = { L: v[0], a: v[1], b: v[2] };
        }
        return out;
      }
      for (const k of TOKEN_KEYS) {
        const v0 = kf0.tokens[k];
        const v1 = kf1.tokens[k];
        out[k] = lerpOklch(
          { L: v0[0], a: v0[1], b: v0[2] },
          { L: v1[0], a: v1[1], b: v1[2] },
          alpha
        );
      }
      return out;
    }

    if (nodeA.colorScheme !== nodeB.colorScheme) {
      return t < 0.5 ? nodeA.tokens : nodeB.tokens;
    }
    const out = {};
    for (const k of TOKEN_KEYS) {
      out[k] = lerpOklch(nodeA.tokens[k], nodeB.tokens[k], t);
    }
    return out;
  }

  update(dt, { intensity = 0, danger = 0, reducedMotion = false } = {}) {
    this.time += dt;

    if (this.locked) {
      this.portalFlash = Math.max(0, this.portalFlash - dt * 2.4);
      this.padFlash = Math.max(0, this.padFlash - dt * 3.0);
      this.prismFlash = Math.max(0, this.prismFlash - dt * 2.2);
      this.crashFlash = Math.max(0, this.crashFlash - dt * 2.6);
      this.transitionBoost = Math.max(0, this.transitionBoost - dt * 1.4);
      return;
    }

    const targetIntensity = Math.max(0, Math.min(1, intensity));
    const targetDanger = Math.max(0, Math.min(1, danger));
    const rate = reducedMotion ? 1.5 : 4.0;
    this.speedEnergy += (targetIntensity - this.speedEnergy) * Math.min(1, dt * rate);
    this.dangerWeight += (targetDanger - this.dangerWeight) * Math.min(1, dt * rate);
    this.portalFlash = Math.max(0, this.portalFlash - dt * 2.2);
    this.padFlash = Math.max(0, this.padFlash - dt * 3.0);
    this.prismFlash = Math.max(0, this.prismFlash - dt * 2.2);
    this.crashFlash = Math.max(0, this.crashFlash - dt * 2.4);
    this.transitionBoost = Math.max(0, this.transitionBoost - dt * 0.55);

    const boost = reducedMotion ? this.transitionBoost * 0.35 : this.transitionBoost;
    const driftSpeed = (reducedMotion ? 0.03 : 0.09) + this.speedEnergy * 0.14 + boost;
    this.edgeProgress += dt * driftSpeed;
    if (this.edgeProgress >= 1) {
      this.edgeProgress -= 1;
      this.activeVertex = this.targetVertex;
      this._fromPalette = null;
      const idx = this.biomeNodes.indexOf(this.activeVertex);
      let next = null;
      if (idx >= 0 && this.biomeNodes.length > 1) {
        const candidate = this.biomeNodes[(idx + 1) % this.biomeNodes.length];
        if (this.isTransitionAllowed(this.activeVertex, candidate)) {
          next = candidate;
        }
      }
      if (!next) {
        const allowed = this.getAllowedNeighbors(this.activeVertex);
        next = allowed[0] || this.activeVertex;
      }
      this.targetVertex = next;
    }

    const t = this.edgeProgress * this.edgeProgress * (3 - 2 * this.edgeProgress);
    let basePalette;
    if (this._fromPalette) {
      const targetNode = this.nodes.get(this.targetVertex) || this.nodes.get(defaultTheme);
      basePalette = {};
      for (const k of TOKEN_KEYS) {
        basePalette[k] = lerpOklch(this._fromPalette[k], targetNode.tokens[k], t);
      }
    } else {
      basePalette = this._sampleEdge(this.activeVertex, this.targetVertex, t);
    }

    const isLight = basePalette.canvas.L > 0.55;
    const dangerNode =
      this.nodes.get(isLight ? 'questLog' : 'rosewood') || this.nodes.get(defaultTheme);
    const highEnergyNode = this.nodes.get(isLight ? 'powerUp' : 'synthwave') || dangerNode;

    const wDanger = this.dangerWeight * 0.48;
    const wEnergy = this.speedEnergy * 0.25;

    for (const key of TOKEN_KEYS) {
      let blended = basePalette[key];
      if (wDanger > 0.005) blended = lerpOklch(blended, dangerNode.tokens[key], wDanger);
      if (wEnergy > 0.005) blended = lerpOklch(blended, highEnergyNode.tokens[key], wEnergy);

      if (this.portalFlash > 0.01 && (key === 'portal' || key === 'accent' || key === 'brand')) {
        blended = tweakOklab(
          blended,
          this.portalFlash * (isLight ? -0.05 : 0.07),
          1 + this.portalFlash * 0.14,
          this.portalFlash * 22
        );
      } else if (
        this.prismFlash > 0.01 &&
        (key === 'accent' || key === 'player' || key === 'trail')
      ) {
        blended = tweakOklab(
          blended,
          this.prismFlash * (isLight ? -0.05 : 0.07),
          1 + this.prismFlash * 0.14,
          this.prismFlash * 26
        );
      } else if (this.padFlash > 0.01 && (key === 'pad' || key === 'trail')) {
        blended = tweakOklab(
          blended,
          this.padFlash * (isLight ? -0.04 : 0.06),
          1 + this.padFlash * 0.12,
          0
        );
      } else if (this.crashFlash > 0.01 && (key === 'danger' || key === 'border')) {
        blended = tweakOklab(
          blended,
          this.crashFlash * (isLight ? -0.05 : 0.07),
          1 + this.crashFlash * 0.15,
          -this.crashFlash * 14
        );
      }

      this.current[key] = blended;
      this.css[key] = oklabToCss(blended);
    }

    this._domSyncAccum += dt;
    if (this._domSyncAccum >= 0.05) {
      this._domSyncAccum = 0;
      const rootStyle = document.documentElement.style;
      for (const key of TOKEN_KEYS) {
        rootStyle.setProperty(TOKEN_MAP[key], this.css[key]);
      }
      rootStyle.colorScheme = this.current.canvas.L > 0.55 ? 'light' : 'dark';
    }
  }

  _clearInlineOverrides() {
    const rootStyle = document.documentElement.style;
    for (const key of TOKEN_KEYS) {
      rootStyle.removeProperty(TOKEN_MAP[key]);
    }
  }

  get(key, alpha = 1) {
    const c = this.current[key] || this.current.brand;
    if (alpha >= 0.999) return this.css[key] || oklabToCss(c);
    return oklabToCss(c, alpha);
  }

  getBlockColor(slotIndex, alpha = 1) {
    const keys = ['block1', 'block2', 'block3', 'block4', 'block5', 'block6'];
    const base = this.current[keys[Math.abs(slotIndex) % keys.length]] || this.current.brand;
    return oklabToCss(base, alpha);
  }

  getStatusLabel() {
    if (this.locked) {
      const node = this.nodes.get(this.lockedThemeId);
      return node ? `${node.label} (Locked)` : 'Locked';
    }
    const a = this.nodes.get(this.activeVertex)?.label || this.activeVertex;
    const b = this.nodes.get(this.targetVertex)?.label || this.targetVertex;
    return a === b ? a : `${a} → ${b}`;
  }
}
