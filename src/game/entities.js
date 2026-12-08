/**
 * World geometry constants and entity factories for Chromatic Dash.
 *
 * Coordinate system:
 *  - Logical canvas: 1280 x 720 (16:9 widescreen)
 *  - Grid tile size: 56 px
 *  - Ground line: Y = 588 (bottom 132 px is the scrolling geometric floor)
 *  - Ceiling line: Y = 56 (top 56 px holds progress bar & ceiling beam)
 *  - Level coordinates are authored in grid units (col, rowFromGround),
 *    where row 0 rests directly on the floor (`y = GROUND_Y - TILE`).
 */

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const TILE = 56;
export const GROUND_Y = 588;
export const CEILING_Y = 56;
export const PLAYER_SIZE = 44;
export const PLAYER_SCREEN_X = 290;

export const BASE_SPEED = 410; // px/s at 1.0x speed (~7.3 tiles/s)

export const MODES = {
  CUBE: 'cube',
  SHIP: 'ship',
  BALL: 'ball',
  WAVE: 'wave',
};

export const MODE_LABELS = {
  cube: 'CUBE',
  ship: 'SHIP',
  ball: 'BALL',
  wave: 'WAVE',
};

export const SPEED_MULTIPLIERS = {
  slow: 0.82,
  normal: 1.0,
  fast: 1.24,
  hyper: 1.46,
};

export function tileToX(col) {
  return col * TILE;
}

/**
 * Convert grid row (0 = sitting on ground, 1 = 1 tile above ground, etc.) to top-left Y.
 */
export function tileToY(rowFromGround, heightPx = TILE) {
  return GROUND_Y - rowFromGround * TILE - heightPx;
}

export function createPlayer(startX = tileToX(2)) {
  return {
    x: startX,
    y: GROUND_Y - PLAYER_SIZE,
    w: PLAYER_SIZE,
    h: PLAYER_SIZE,
    vy: 0,
    rotation: 0,
    mode: MODES.CUBE,
    gravityDir: 1, // +1 = normal (down), -1 = inverted (up)
    speedMult: SPEED_MULTIPLIERS.normal,
    speedLabel: '1.0×',
    grounded: true,
    coyoteTimer: 0,
    jumpBuffer: 0,
    orbCooldown: 0,
    alive: true,
    trail: [], // Array of { x, y, mode }
    squash: 0, // Landing squash/stretch animation
  };
}

export function createCheckpoint(player, progress) {
  return {
    x: player.x,
    y: player.y,
    vy: 0,
    mode: player.mode,
    gravityDir: player.gravityDir,
    speedMult: player.speedMult,
    speedLabel: player.speedLabel,
    progress,
  };
}
