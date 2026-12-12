import { describeDifficulty, interpolateDifficulty } from './difficultySync.js';

/**
 * 11-level difficulty calibration for Chromatic Dash.
 *
 * Design principles:
 *  - `grade-10` (Normal) matches the original hardcoded physics & hitbox baseline exactly.
 *  - Speed is calibrated via `timeScale` (scaling physics timestep) rather than raw horizontal
 *    velocity alone, preserving exact jump arcs, pad trajectories, and Wave slopes so every
 *    hand-crafted course stays 100% geometrically solvable from Grade 3 through Insane.
 *  - Reaction windows (coyote time, jump buffer), landing lip bevels, jump orb reach,
 *    spike/saw hitbox forgiveness, and practice auto-checkpoint cadence scale monotonically.
 */

function roundTo(value, decimals = 4) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function getDifficultyConfig(levelOrId) {
  const info = describeDifficulty(levelOrId);

  return Object.freeze({
    id: info.id,
    label: info.label,
    shortLabel: info.shortLabel,
    rank: info.rank,

    // Real-time physics pace multiplier (preserves exact jump arc geometry)
    timeScale: roundTo(interpolateDifficulty(0.68, 1.0, 1.3, info), 3),

    // Grace windows (in physics seconds)
    coyoteTime: roundTo(interpolateDifficulty(0.13, 0.07, 0.04, info), 4),
    jumpBufferTime: roundTo(interpolateDifficulty(0.19, 0.11, 0.065, info), 4),

    // Solid block top/bottom landing lip tolerance (px)
    lipTolerance: Math.round(interpolateDifficulty(24, 16, 10, info)),

    // Forgiving inner spike hitbox insets (fraction of tile width/height)
    spikeInsetX: roundTo(interpolateDifficulty(0.36, 0.28, 0.2, info), 4),
    spikeInsetTip: roundTo(interpolateDifficulty(0.44, 0.34, 0.24, info), 4),
    spikeInsetBase: roundTo(interpolateDifficulty(0.22, 0.16, 0.1, info), 4),

    // Player inner hazard collision inset (px)
    playerHazardInset: roundTo(interpolateDifficulty(7, 4, 2, info), 2),

    // Sawblade collision radius multiplier (relative to visual radius)
    sawHitboxScale: roundTo(interpolateDifficulty(0.62, 0.78, 0.9, info), 4),

    // Jump orb activation reach bonus (fraction of player width)
    orbReachFactor: roundTo(interpolateDifficulty(0.85, 0.62, 0.45, info), 4),

    // Practice mode auto-checkpoint interval (seconds)
    autoCheckpointInterval: roundTo(interpolateDifficulty(2.0, 3.5, 6.0, info), 2),
  });
}

export const NORMAL_DIFFICULTY_CONFIG = getDifficultyConfig('grade-10');
