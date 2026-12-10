import { CEILING_Y, GROUND_Y, MODES, TILE, tileToX, tileToY } from './entities.js';

/**
 * Six hand-crafted Geometry Dash levels for Chromatic Dash.
 * Each level defines:
 *  - Metadata (id, title, difficulty, subtitle, biome theme vertices)
 *  - A clean grid-based obstacle layout built with helper primitives
 *  - 3 optional collectible Prism Coins per level
 *  - End X coordinate where the finish beam triggers Level Complete
 */

class LevelBuilder {
  constructor() {
    this.objects = [];
    this.maxCol = 40;
  }

  _track(col) {
    if (col > this.maxCol) this.maxCol = col;
  }

  block(col, row = 0, wCols = 1, hRows = 1, slot = 0) {
    this._track(col + wCols);
    this.objects.push({
      kind: 'block',
      x: tileToX(col),
      y: tileToY(row, hRows * TILE),
      w: wCols * TILE,
      h: hRows * TILE,
      slot,
    });
    return this;
  }

  /**
   * Ceiling-hanging pillar extending down from the ceiling.
   */
  ceilingBlock(col, wCols = 1, hRows = 2, slot = 2) {
    this._track(col + wCols);
    this.objects.push({
      kind: 'block',
      x: tileToX(col),
      y: CEILING_Y,
      w: wCols * TILE,
      h: hRows * TILE,
      slot,
    });
    return this;
  }

  spike(col, row = 0, { inverted = false, half = false } = {}) {
    this._track(col + 1);
    const h = half ? TILE * 0.55 : TILE;
    const y = inverted ? tileToY(row, TILE) : tileToY(row, h);
    this.objects.push({
      kind: 'spike',
      x: tileToX(col),
      y,
      w: TILE,
      h,
      inverted,
    });
    return this;
  }

  spikes(col, count = 2, row = 0, opts = {}) {
    for (let i = 0; i < count; i++) {
      this.spike(col + i, row, opts);
    }
    return this;
  }

  ceilingSpike(col, count = 1, rowBelowCeiling = 0) {
    for (let i = 0; i < count; i++) {
      this._track(col + i + 1);
      this.objects.push({
        kind: 'spike',
        x: tileToX(col + i),
        y: CEILING_Y + rowBelowCeiling * TILE,
        w: TILE,
        h: TILE,
        inverted: true,
      });
    }
    return this;
  }

  saw(col, row = 1, radius = TILE * 0.72) {
    this._track(col + 1);
    this.objects.push({
      kind: 'saw',
      x: tileToX(col) + TILE * 0.5,
      y: tileToY(row, TILE) + TILE * 0.5,
      r: radius,
    });
    return this;
  }

  pad(col, row = 0, variant = 'yellow') {
    this._track(col + 1);
    const h = 16;
    this.objects.push({
      kind: 'pad',
      variant,
      x: tileToX(col) + 6,
      y: tileToY(row, h),
      w: TILE - 12,
      h,
      triggered: false,
    });
    return this;
  }

  orb(col, row = 2, variant = 'yellow') {
    this._track(col + 1);
    this.objects.push({
      kind: 'orb',
      variant,
      x: tileToX(col) + TILE * 0.5,
      y: tileToY(row, TILE) + TILE * 0.5,
      r: 22,
      triggered: false,
    });
    return this;
  }

  portal(col, portalType, value, row = 0, heightRows = 4) {
    this._track(col + 1);
    const h = heightRows * TILE;
    this.objects.push({
      kind: 'portal',
      portalType,
      value,
      x: tileToX(col) + 8,
      y: Math.max(CEILING_Y + 8, tileToY(row, h)),
      w: 38,
      h,
      triggered: false,
    });
    return this;
  }

  coin(col, row = 2) {
    this._track(col + 1);
    this.objects.push({
      kind: 'coin',
      x: tileToX(col) + TILE * 0.5,
      y: tileToY(row, TILE) + TILE * 0.5,
      r: 20,
      collected: false,
    });
    return this;
  }

  build(endPaddingCols = 14) {
    return {
      objects: this.objects,
      endX: tileToX(this.maxCol + endPaddingCols),
    };
  }
}

function buildLevel1() {
  const b = new LevelBuilder();
  // Warmup single & double spikes
  b.spike(14, 0).spike(22, 0).spikes(30, 2, 0);

  // Stair-step platforms with optional Coin #1
  b.block(39, 0, 3, 1, 0)
    .spike(42, 0)
    .block(45, 0, 3, 2, 1)
    .coin(46, 3.3)
    .spike(48, 0)
    .block(51, 0, 4, 1, 2);

  // Yellow Jump Pad launch over a 3-spike pit onto high deck
  b.pad(60, 0, 'yellow')
    .spikes(61, 3, 0)
    .block(64, 0, 4, 2, 3)
    .block(70, 0, 3, 1, 4);

  // Mid-air Yellow Orb jump over spikes
  b.spikes(77, 4, 0).orb(79, 2, 'yellow').block(82, 0, 4, 2, 5);

  // Brief Ship flight section with Coin #2
  b.portal(92, 'mode', MODES.SHIP, 0, 5)
    .block(100, 0, 3, 2, 1)
    .ceilingBlock(108, 3, 2, 2)
    .coin(109, 3.6)
    .block(116, 0, 3, 2, 3)
    .ceilingBlock(124, 3, 2, 4)
    .portal(132, 'mode', MODES.CUBE, 0, 6);

  // Finale Cube rhythm hops + Coin #3
  b.spike(141, 0)
    .block(147, 0, 3, 1, 0)
    .pad(150, 0, 'yellow')
    .spikes(151, 3, 0)
    .coin(152, 4.2)
    .block(155, 0, 4, 2, 2)
    .spikes(163, 2, 0);

  return b.build(14);
}

function buildLevel2() {
  const b = new LevelBuilder();
  // Opening rhythmic jumps & orbs
  b.spikes(14, 2, 0)
    .block(20, 0, 3, 1, 1)
    .orb(25, 2.2, 'yellow')
    .spikes(24, 3, 0)
    .block(28, 0, 3, 2, 2)
    .coin(29, 3.5);

  // Speed up to Fast (1.25x)
  b.portal(36, 'speed', 'fast', 0, 5)
    .spike(44, 0)
    .pad(50, 0, 'yellow')
    .spikes(51, 3, 0)
    .block(55, 0, 4, 2, 3)
    .spikes(63, 2, 0);

  // Ship corridor with sawblades + Coin #2
  b.portal(71, 'mode', MODES.SHIP, 0, 6)
    .saw(81, 1.5)
    .saw(89, 5.2)
    .coin(89, 2.2)
    .block(97, 0, 3, 2, 4)
    .ceilingBlock(97, 3, 2, 4)
    .saw(107, 3.6)
    .portal(115, 'mode', MODES.CUBE, 0, 6);

  // Gravity flip showcase (Cube inverted briefly then back to normal)
  b.portal(123, 'gravity', -1, 0, 6)
    .ceilingSpike(133, 1)
    .ceilingSpike(142, 2)
    .coin(143, 6.2)
    .portal(150, 'gravity', 1, 0, 8)
    .pad(158, 0, 'pink')
    .spikes(159, 2, 0)
    .block(164, 0, 4, 1, 5);

  return b.build(14);
}

function buildLevel3() {
  const b = new LevelBuilder();
  // Cube warmup into Ball mode
  b.spikes(14, 2, 0)
    .block(20, 0, 3, 1, 0)
    .orb(25, 2, 'yellow')
    .spikes(24, 3, 0)
    .block(28, 0, 3, 1, 1);

  // Ball Mode gravity-flip gauntlet
  b.portal(36, 'mode', MODES.BALL, 0, 6)
    .spikes(45, 2, 0)
    .ceilingSpike(53, 2)
    .coin(54, 1.4)
    .spikes(61, 3, 0)
    .block(68, 0, 4, 1, 2)
    .ceilingSpike(70, 2)
    .saw(79, 3.8)
    .spikes(86, 2, 0)
    .ceilingSpike(94, 2)
    .portal(102, 'mode', MODES.CUBE, 0, 8)
    .portal(104, 'gravity', 1, 0, 8);

  // Fast Cube + Blue Gravity Orb chain
  b.portal(112, 'speed', 'fast', 0, 5)
    .pad(119, 0, 'yellow')
    .spikes(120, 3, 0)
    .orb(125, 3.5, 'blue')
    .coin(130, 6.0)
    .ceilingSpike(134, 1)
    .portal(142, 'gravity', 1, 0, 8)
    .spikes(150, 2, 0)
    .block(156, 0, 4, 2, 4)
    .coin(158, 3.4);

  return b.build(14);
}

function buildLevel4() {
  const b = new LevelBuilder();
  // Fast Cube opener
  b.portal(10, 'speed', 'fast', 0, 5)
    .spikes(18, 2, 0)
    .pad(25, 0, 'yellow')
    .spikes(26, 3, 0)
    .block(30, 0, 4, 2, 0)
    .orb(36, 3, 'yellow')
    .spikes(35, 3, 0)
    .coin(36, 4.4);

  // Wave Mode zig-zag tunnel
  b.portal(44, 'mode', MODES.WAVE, 0, 7)
    .block(54, 0, 4, 2, 1)
    .ceilingBlock(62, 4, 2, 2)
    .block(70, 0, 4, 3, 3)
    .coin(72, 4.6)
    .ceilingBlock(78, 4, 3, 4)
    .saw(88, 3.8)
    .block(96, 0, 4, 2, 5)
    .ceilingBlock(104, 4, 2, 0)
    .portal(114, 'mode', MODES.CUBE, 0, 8);

  // Hyper-Speed Cube sprint + Coin #3
  b.portal(122, 'speed', 'hyper', 0, 5)
    .spike(132, 0)
    .block(139, 0, 4, 1, 2)
    .pad(143, 0, 'yellow')
    .spikes(144, 3, 0)
    .coin(146, 4.5)
    .block(149, 0, 5, 2, 3)
    .spikes(159, 2, 0);

  return b.build(14);
}

function buildLevel5() {
  const b = new LevelBuilder();
  // Cube -> Ship -> Ball -> Wave polychrome medley
  b.portal(10, 'speed', 'fast', 0, 5)
    .spikes(18, 2, 0)
    .orb(24, 2, 'yellow')
    .spikes(23, 3, 0)
    .block(28, 0, 3, 2, 0)
    .coin(29, 3.5);

  // Ship section
  b.portal(36, 'mode', MODES.SHIP, 0, 6)
    .saw(46, 2.2)
    .saw(55, 5.2)
    .block(63, 0, 3, 2, 1)
    .ceilingBlock(63, 3, 2, 2)
    .portal(72, 'mode', MODES.BALL, 0, 8);

  // Ball section
  b.spikes(81, 2, 0)
    .ceilingSpike(89, 2)
    .coin(90, 1.5)
    .spikes(97, 3, 0)
    .portal(106, 'mode', MODES.WAVE, 0, 8)
    .portal(108, 'gravity', 1, 0, 8);

  // Wave + Hyper finale
  b.portal(114, 'speed', 'hyper', 0, 7)
    .block(124, 0, 4, 2, 3)
    .ceilingBlock(133, 4, 3, 4)
    .coin(135, 2.2)
    .block(143, 0, 4, 3, 5)
    .portal(153, 'mode', MODES.CUBE, 0, 8)
    .pad(161, 0, 'yellow')
    .spikes(162, 3, 0);

  return b.build(14);
}

function buildLevel6() {
  const b = new LevelBuilder();
  // Spectrum Finale: Hyper speed from the start
  b.portal(10, 'speed', 'hyper', 0, 5)
    .spikes(19, 2, 0)
    .block(26, 0, 3, 1, 0)
    .orb(32, 2.5, 'yellow')
    .spikes(31, 3, 0)
    .block(36, 0, 3, 2, 1)
    .coin(37, 3.8);

  // Inverted Ship flight
  b.portal(44, 'mode', MODES.SHIP, 0, 7)
    .portal(46, 'gravity', -1, 0, 7)
    .saw(57, 4.5)
    .saw(67, 2.0)
    .block(76, 0, 3, 2, 2)
    .ceilingBlock(76, 3, 2, 3)
    .portal(85, 'gravity', 1, 0, 8)
    .portal(87, 'mode', MODES.WAVE, 0, 8);

  // Wave precision slalom + Coin #2
  b.block(97, 0, 4, 3, 4)
    .ceilingBlock(106, 4, 3, 5)
    .coin(108, 2.3)
    .saw(117, 3.8)
    .block(125, 0, 4, 2, 0)
    .portal(135, 'mode', MODES.BALL, 0, 8);

  // Ball finale -> Cube victory leap + Coin #3
  b.spikes(144, 2, 0)
    .ceilingSpike(153, 2)
    .spikes(162, 2, 0)
    .portal(170, 'mode', MODES.CUBE, 0, 8)
    .portal(172, 'gravity', 1, 0, 8)
    .pad(180, 0, 'yellow')
    .spikes(181, 3, 0)
    .coin(183, 4.4);

  return b.build(14);
}

export const LEVELS = [
  {
    id: 1,
    title: 'Stereo Prism',
    difficulty: 'Easy',
    subtitle: 'Master Cube timing, yellow jump pads, mid-air orbs, and your first Ship glide.',
    biome: ['synthwave', 'hydroZone', 'solstice'],
    build: buildLevel1,
  },
  {
    id: 2,
    title: 'Chromatic Pulse',
    difficulty: 'Normal',
    subtitle: 'Accelerate through Fast portals, weave past sawblades, and flip gravity.',
    biome: ['hydroZone', 'solstice', 'jungleBiome'],
    build: buildLevel2,
  },
  {
    id: 3,
    title: 'Gravity Flux',
    difficulty: 'Hard',
    subtitle: 'Enter Ball mode to snap between floor and ceiling on every beat.',
    biome: ['jungleBiome', 'amberCrt', 'solstice'],
    build: buildLevel3,
  },
  {
    id: 4,
    title: 'Hyper Wave',
    difficulty: 'Harder',
    subtitle: 'Thread diagonal Wave tunnels and launch into 1.5× Hyper speed.',
    biome: ['amberCrt', 'rosewood', 'synthwave'],
    build: buildLevel4,
  },
  {
    id: 5,
    title: 'Polychrome Core',
    difficulty: 'Insane',
    subtitle: 'All four vehicle modes fused into a non-stop chromatic gauntlet.',
    biome: ['rosewood', 'synthwave', 'hydroZone'],
    build: buildLevel5,
  },
  {
    id: 6,
    title: 'Spectrum Finale',
    difficulty: 'Demon',
    subtitle: 'Full Hyper velocity with inverted Ship flight, Wave slaloms, and Ball flips.',
    biome: ['hardcoreMode', 'synthwave', 'hydroZone'],
    build: buildLevel6,
  },
];

/**
 * Transform any level's objects into Classic Single-Form Cube Runner geometry:
 *  - Strips form-shift (Ship/Ball/Wave) and gravity-flip portals
 *  - Removes ceiling-hanging blocks and inverted ceiling spikes
 *  - Converts floating sawblades into rhythmic ground spikes
 *  - Converts blue gravity-flip orbs into yellow jump orbs at reachable cube height
 *  - Clamps stepped ground blocks to max 2 rows (100% cube-jumpable)
 *  - Clamps high prism coins to reachable cube-jump arcs
 */
function adaptObjectsForClassic(objects) {
  const classic = [];
  for (const obj of objects) {
    if (obj.kind === 'portal') {
      if (obj.portalType === 'mode' || obj.portalType === 'gravity') {
        continue;
      }
      classic.push({ ...obj });
      continue;
    }

    if (obj.kind === 'block') {
      if (obj.y <= CEILING_Y + 4) {
        continue;
      }
      const maxH = TILE * 2;
      if (obj.h > maxH) {
        classic.push({
          ...obj,
          y: GROUND_Y - maxH,
          h: maxH,
        });
      } else {
        classic.push({ ...obj });
      }
      continue;
    }

    if (obj.kind === 'spike') {
      if (obj.inverted) {
        continue;
      }
      classic.push({ ...obj });
      continue;
    }

    if (obj.kind === 'saw') {
      const col = Math.round((obj.x - TILE * 0.5) / TILE);
      classic.push({
        kind: 'spike',
        x: tileToX(col),
        y: tileToY(0, TILE),
        w: TILE,
        h: TILE,
        inverted: false,
      });
      continue;
    }

    if (obj.kind === 'orb') {
      const minY = tileToY(2.6, TILE) + TILE * 0.5;
      classic.push({
        ...obj,
        variant: obj.variant === 'blue' ? 'yellow' : obj.variant,
        y: Math.max(obj.y, minY),
      });
      continue;
    }

    if (obj.kind === 'coin') {
      const minY = tileToY(3.4, TILE) + TILE * 0.5;
      classic.push({
        ...obj,
        y: Math.max(obj.y, minY),
      });
      continue;
    }

    classic.push({ ...obj });
  }
  return classic;
}

export function instantiateLevel(levelId, { classic = false } = {}) {
  const def = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
  const built = def.build();
  const objects = classic ? adaptObjectsForClassic(built.objects) : built.objects;
  return {
    config: def,
    objects,
    endX: built.endX,
    groundY: GROUND_Y,
    ceilingY: CEILING_Y,
    classic: Boolean(classic),
  };
}
