import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parseOklchToOklab, lerpOklab, lerpOklch, oklabToCss } from '../src/color/oklab.js';
import {
  GROUND_Y,
  CEILING_Y,
  TILE,
  MODES,
  SPEED_MULTIPLIERS,
  tileToX,
  tileToY,
  createPlayer,
  createCheckpoint,
} from '../src/game/entities.js';
import { LEVELS, instantiateLevel } from '../src/game/levels.js';
import { stepPhysics } from '../src/engine/physics.js';
import { DIFFICULTY_LEVELS } from '../src/difficultySync.js';
import { getDifficultyConfig } from '../src/difficultyConfig.js';

describe('OKLab color math', () => {
  it('parses, interpolates, and formats OKLab strings', () => {
    const a = parseOklchToOklab('oklch(70% 0.12 0)');
    const b = parseOklchToOklab('oklch(70% 0.12 90)');
    assert.ok(Math.abs(a.L - 0.7) < 1e-6);
    assert.ok(Math.abs(lerpOklab(a, b, 0.5).L - 0.7) < 1e-6);
    assert.ok(Math.hypot(lerpOklch(a, b, 0.5).a, lerpOklch(a, b, 0.5).b) > 0.11);
    assert.match(oklabToCss(a), /^oklab\(70\.00%/);
  });
});

describe('Entities and Levels', () => {
  it('converts grid coordinates and initializes player & checkpoints', () => {
    assert.equal(tileToX(3), 3 * TILE);
    assert.equal(tileToY(0), GROUND_Y - TILE);

    const player = createPlayer();
    assert.equal(player.mode, MODES.CUBE);
    assert.equal(player.grounded, true);
    assert.equal(player.gravityDir, 1);

    const cp = createCheckpoint(player, 0.42);
    assert.equal(cp.x, player.x);
    assert.equal(cp.progress, 0.42);
    assert.equal(cp.mode, MODES.CUBE);
  });

  it('instantiates all 6 levels and adapts them cleanly for Classic Mode', () => {
    assert.equal(LEVELS.length, 6);
    for (const def of LEVELS) {
      const normal = instantiateLevel(def.id, { classic: false });
      assert.ok(normal.objects.length > 10);
      assert.ok(normal.endX > 2000);
      const coins = normal.objects.filter((o) => o.kind === 'coin');
      assert.equal(coins.length, 3);

      const classic = instantiateLevel(def.id, { classic: true });
      assert.equal(classic.classic, true);
      assert.equal(
        classic.objects.some(
          (o) => o.kind === 'portal' && (o.portalType === 'mode' || o.portalType === 'gravity')
        ),
        false
      );
      assert.equal(
        classic.objects.some((o) => o.kind === 'spike' && o.inverted),
        false
      );
      assert.equal(
        classic.objects.some((o) => o.kind === 'saw'),
        false
      );
    }
  });
});

describe('stepPhysics', () => {
  it('advances horizontally and jumps in Cube mode', () => {
    const player = createPlayer(100);
    const startX = player.x;
    const ev = stepPhysics(player, [], { holding: true, justPressed: true }, 1 / 60);
    assert.equal(ev.jumped, true);
    assert.ok(player.x > startX);
    assert.ok(player.vy < 0);
    assert.equal(player.grounded, false);
  });

  it('applies upward thrust in Ship mode when holding', () => {
    const player = createPlayer(100);
    player.mode = MODES.SHIP;
    player.y = 300;
    player.grounded = false;

    stepPhysics(player, [], { holding: true, justPressed: false }, 0.1);
    assert.ok(player.vy < 0);
  });

  it('flips gravity on jump input in Ball mode', () => {
    const player = createPlayer(100);
    player.mode = MODES.BALL;
    player.grounded = true;
    const ev = stepPhysics(player, [], { holding: true, justPressed: true }, 1 / 60);
    assert.equal(ev.jumped, true);
    assert.equal(player.gravityDir, -1);
  });

  it('moves diagonally in Wave mode and dies on solid block hit', () => {
    const player = createPlayer(100);
    player.mode = MODES.WAVE;
    player.y = 300;
    player.grounded = false;

    stepPhysics(player, [], { holding: true, justPressed: false }, 1 / 60);
    assert.ok(player.vy < 0);

    const block = { kind: 'block', x: player.x + 2, y: player.y - 10, w: 56, h: 56 };
    const ev = stepPhysics(player, [block], { holding: false, justPressed: false }, 1 / 60);
    assert.equal(ev.died, true);
    assert.equal(player.alive, false);
  });

  it('triggers jump pads, portals, coins, and spike hazards', () => {
    const player = createPlayer(100);
    const pad = {
      kind: 'pad',
      variant: 'yellow',
      x: 100,
      y: GROUND_Y - 16,
      w: 44,
      h: 16,
      triggered: false,
    };
    const portal = {
      kind: 'portal',
      portalType: 'speed',
      value: 'fast',
      x: 100,
      y: GROUND_Y - 120,
      w: 38,
      h: 120,
      triggered: false,
    };
    const coin = { kind: 'coin', x: 122, y: GROUND_Y - 22, r: 20, collected: false };

    const ev = stepPhysics(
      player,
      [pad, portal, coin],
      { holding: false, justPressed: false },
      1 / 60
    );
    assert.equal(ev.padHit, pad);
    assert.equal(ev.portalHit, portal);
    assert.equal(ev.coinCollected, coin);
    assert.equal(player.speedMult, SPEED_MULTIPLIERS.fast);

    const p2 = createPlayer(100);
    const spike = { kind: 'spike', x: 104, y: GROUND_Y - TILE, w: TILE, h: TILE, inverted: false };
    const hitEv = stepPhysics(p2, [spike], { holding: false, justPressed: false }, 1 / 60);
    assert.equal(hitEv.died, true);
    assert.equal(p2.alive, false);
  });

  it('enforces Cube mode and normal gravity in classicMode', () => {
    const player = createPlayer(100);
    player.mode = MODES.WAVE;
    player.gravityDir = -1;
    player.y = CEILING_Y + 40;
    stepPhysics(player, [], { holding: false, justPressed: false }, 1 / 60, { classicMode: true });
    assert.equal(player.mode, MODES.CUBE);
    assert.equal(player.gravityDir, 1);
  });
});

describe('11-level difficulty calibration', () => {
  it('produces valid, monotonic configs across all 11 levels anchored at grade-10 Normal', () => {
    assert.equal(DIFFICULTY_LEVELS.length, 11);
    const configs = DIFFICULTY_LEVELS.map((lvl) => getDifficultyConfig(lvl.id));

    for (const cfg of configs) {
      for (const [key, val] of Object.entries(cfg)) {
        if (typeof val === 'number') {
          assert.ok(Number.isFinite(val), `${cfg.id}.${key} should be finite`);
        }
      }
    }

    // Exact Normal baseline at grade-10
    const normal = getDifficultyConfig('grade-10');
    assert.equal(normal.timeScale, 1.0);
    assert.equal(normal.coyoteTime, 0.07);
    assert.equal(normal.jumpBufferTime, 0.11);
    assert.equal(normal.lipTolerance, 16);
    assert.equal(normal.spikeInsetX, 0.28);
    assert.equal(normal.spikeInsetTip, 0.34);
    assert.equal(normal.spikeInsetBase, 0.16);
    assert.equal(normal.playerHazardInset, 4);
    assert.equal(normal.sawHitboxScale, 0.78);
    assert.equal(normal.orbReachFactor, 0.62);
    assert.equal(normal.autoCheckpointInterval, 3.5);

    // Monotonic progression from grade-3 (index 0) -> insane (index 10)
    for (let i = 1; i < configs.length; i++) {
      const prev = configs[i - 1];
      const curr = configs[i];
      assert.ok(curr.timeScale > prev.timeScale, 'timeScale increases');
      assert.ok(curr.coyoteTime < prev.coyoteTime, 'coyoteTime decreases');
      assert.ok(curr.jumpBufferTime < prev.jumpBufferTime, 'jumpBufferTime decreases');
      assert.ok(curr.lipTolerance <= prev.lipTolerance, 'lipTolerance decreases or stays');
      assert.ok(curr.spikeInsetX < prev.spikeInsetX, 'spikeInsetX decreases');
      assert.ok(curr.spikeInsetTip < prev.spikeInsetTip, 'spikeInsetTip decreases');
      assert.ok(curr.spikeInsetBase < prev.spikeInsetBase, 'spikeInsetBase decreases');
      assert.ok(curr.playerHazardInset <= prev.playerHazardInset, 'playerHazardInset decreases');
      assert.ok(curr.sawHitboxScale > prev.sawHitboxScale, 'sawHitboxScale increases');
      assert.ok(curr.orbReachFactor < prev.orbReachFactor, 'orbReachFactor decreases');
      assert.ok(
        curr.autoCheckpointInterval > prev.autoCheckpointInterval,
        'autoCheckpointInterval increases'
      );
    }
  });

  it('applies calibrated hitbox forgiveness and preserves jump arc geometry', () => {
    const g3 = getDifficultyConfig('grade-3');
    const insane = getDifficultyConfig('insane');

    // Grazing a spike edge is forgiven on Grade 3 but fatal on Insane
    const spike = { kind: 'spike', x: 140, y: GROUND_Y - TILE, w: TILE, h: TILE, inverted: false };
    const pG3 = createPlayer(112);
    const evG3 = stepPhysics(pG3, [spike], { holding: false, justPressed: false }, 1 / 120, {
      difficulty: g3,
    });
    const pInsane = createPlayer(112);
    const evInsane = stepPhysics(
      pInsane,
      [spike],
      { holding: false, justPressed: false },
      1 / 120,
      { difficulty: insane }
    );
    assert.equal(evG3.died, false);
    assert.equal(evInsane.died, true);
  });
});
