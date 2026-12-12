import { BASE_SPEED, CEILING_Y, GROUND_Y, MODES, SPEED_MULTIPLIERS } from '../game/entities.js';

/**
 * Fixed-timestep Geometry Dash physics & collision engine.
 *
 * Features:
 *  - Four distinct vehicle modes: Cube, Ship, Ball, Wave
 *  - Forgiving inner spike/saw hitboxes (classic GD feel)
 *  - Coyote time (70ms) and jump input buffering (110ms)
 *  - Solid block top/bottom landing with generous lip bevel tolerance
 *  - Jump pads (yellow, pink), jump orbs (yellow, pink, blue gravity-flip)
 *  - Mode, gravity, and speed portals
 *  - Collectible Prism coins
 */

const CUBE_GRAVITY = 2950;
const CUBE_JUMP_VEL = 840;
const PAD_YELLOW_VEL = 1120;
const PAD_PINK_VEL = 730;
const ORB_YELLOW_VEL = 860;
const ORB_PINK_VEL = 680;

const SHIP_GRAVITY = 1380;
const SHIP_THRUST = 2850;
const SHIP_MAX_VY = 540;

const BALL_GRAVITY = 2850;
const BALL_MAX_VY = 940;

const COYOTE_TIME = 0.07;
const JUMP_BUFFER_TIME = 0.11;

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Advance player physics by one fixed timestep `dt`.
 * Returns an events object so GameState can fire SFX, particles, and ChromaticGraph shifts.
 */
export function stepPhysics(
  player,
  levelObjects,
  input,
  dt,
  { classicMode = false, difficulty = null } = {}
) {
  const coyoteTime = difficulty?.coyoteTime ?? COYOTE_TIME;
  const jumpBufferTime = difficulty?.jumpBufferTime ?? JUMP_BUFFER_TIME;
  const lipTolerance = difficulty?.lipTolerance ?? 16;
  const spikeInsetXFrac = difficulty?.spikeInsetX ?? 0.28;
  const spikeInsetTipFrac = difficulty?.spikeInsetTip ?? 0.34;
  const spikeInsetBaseFrac = difficulty?.spikeInsetBase ?? 0.16;
  const playerHazardInset = difficulty?.playerHazardInset ?? 4;
  const sawHitboxScale = difficulty?.sawHitboxScale ?? 0.78;
  const orbReachFactor = difficulty?.orbReachFactor ?? 0.62;

  const events = {
    jumped: false,
    landed: false,
    padHit: null,
    orbHit: null,
    portalHit: null,
    coinCollected: null,
    died: false,
  };

  if (!player.alive) return events;

  if (classicMode) {
    player.mode = MODES.CUBE;
    player.gravityDir = 1;
  }

  const speed = BASE_SPEED * player.speedMult;
  const prevX = player.x;
  const prevY = player.y;

  // Update timers
  if (player.orbCooldown > 0) player.orbCooldown = Math.max(0, player.orbCooldown - dt);
  if (player.squash > 0) player.squash = Math.max(0, player.squash - dt * 5.5);

  if (input.justPressed) {
    player.jumpBuffer = jumpBufferTime;
  } else if (player.jumpBuffer > 0) {
    player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
  }

  if (player.grounded) {
    player.coyoteTimer = coyoteTime;
  } else if (player.coyoteTimer > 0) {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Horizontal advance
  player.x += speed * dt;

  // 1. Check Jump Orbs (active while jump pressed or buffered)
  const wantOrb = input.justPressed || player.jumpBuffer > 0;
  if (wantOrb && player.orbCooldown <= 0) {
    for (let i = 0; i < levelObjects.length; i++) {
      const obj = levelObjects[i];
      if (obj.kind !== 'orb' || obj.triggered) continue;
      if (obj.x + obj.r < player.x - 16 || obj.x - obj.r > player.x + player.w + 16) continue;
      const cx = player.x + player.w * 0.5;
      const cy = player.y + player.h * 0.5;
      const dist = Math.hypot(cx - obj.x, cy - obj.y);
      if (dist <= obj.r + player.w * orbReachFactor) {
        obj.triggered = true;
        player.jumpBuffer = 0;
        player.orbCooldown = 0.14;
        player.grounded = false;
        player.coyoteTimer = 0;

        if (obj.variant === 'blue') {
          player.gravityDir = -player.gravityDir;
          player.vy = 260 * player.gravityDir;
        } else if (obj.variant === 'pink') {
          player.vy = -ORB_PINK_VEL * player.gravityDir;
        } else {
          player.vy = -ORB_YELLOW_VEL * player.gravityDir;
        }
        events.orbHit = obj;
        break;
      }
    }
  }

  // 2. Mode-specific vertical dynamics
  const gDir = player.gravityDir;
  if (player.mode === MODES.CUBE) {
    // Hold-to-jump or buffered jump when grounded/coyote
    if ((input.holding || player.jumpBuffer > 0) && player.coyoteTimer > 0 && !events.orbHit) {
      player.vy = -CUBE_JUMP_VEL * gDir;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBuffer = 0;
      events.jumped = true;
    }
    player.vy += CUBE_GRAVITY * gDir * dt;
    player.vy = Math.max(-1250, Math.min(1250, player.vy));
  } else if (player.mode === MODES.SHIP) {
    if (input.holding) {
      player.vy += (SHIP_GRAVITY - SHIP_THRUST) * gDir * dt;
    } else {
      player.vy += SHIP_GRAVITY * gDir * dt;
    }
    player.vy = Math.max(-SHIP_MAX_VY, Math.min(SHIP_MAX_VY, player.vy));
  } else if (player.mode === MODES.BALL) {
    if ((input.justPressed || player.jumpBuffer > 0) && player.coyoteTimer > 0 && !events.orbHit) {
      player.gravityDir = -player.gravityDir;
      player.vy = 160 * player.gravityDir;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBuffer = 0;
      events.jumped = true;
    }
    player.vy += BALL_GRAVITY * player.gravityDir * dt;
    player.vy = Math.max(-BALL_MAX_VY, Math.min(BALL_MAX_VY, player.vy));
  } else if (player.mode === MODES.WAVE) {
    const diagDir = input.holding ? -1 : 1;
    player.vy = diagDir * gDir * speed * 0.92;
  }

  player.y += player.vy * dt;

  const wasGrounded = player.grounded;
  player.grounded = false;

  // 3. Floor & Ceiling bounds
  if (player.y + player.h >= GROUND_Y) {
    player.y = GROUND_Y - player.h;
    if (player.gravityDir === 1) {
      player.vy = 0;
      player.grounded = true;
    } else {
      // Inverted gravity hitting floor
      if (player.mode === MODES.CUBE) {
        player.vy = Math.min(0, player.vy);
      } else {
        player.vy = 0;
      }
    }
  }
  if (player.y <= CEILING_Y) {
    player.y = CEILING_Y;
    if (player.gravityDir === -1) {
      player.vy = 0;
      player.grounded = true;
    } else {
      player.vy = Math.max(0, player.vy);
    }
  }

  // 4. Collide against nearby level objects
  const minX = player.x - 120;
  const maxX = player.x + player.w + 120;

  // First pass: solid blocks (resolve landing before hazard checks)
  for (let i = 0; i < levelObjects.length; i++) {
    const obj = levelObjects[i];
    if (obj.kind !== 'block') continue;
    if (obj.x + obj.w < minX || obj.x > maxX) continue;

    if (!rectOverlap(player.x, player.y, player.w, player.h, obj.x, obj.y, obj.w, obj.h)) {
      continue;
    }

    // Wave mode dies on any solid block collision
    if (player.mode === MODES.WAVE) {
      events.died = true;
      player.alive = false;
      return events;
    }

    const prevBottom = prevY + player.h;
    const prevTop = prevY;

    if (player.gravityDir === 1) {
      // Landing on top of block
      if (prevBottom <= obj.y + lipTolerance && player.vy >= 0) {
        player.y = obj.y - player.h;
        player.vy = 0;
        player.grounded = true;
      } else if (
        player.mode === MODES.SHIP &&
        prevTop >= obj.y + obj.h - lipTolerance &&
        player.vy < 0
      ) {
        // Ship can gently bonk underside of ceilings
        player.y = obj.y + obj.h;
        player.vy = 0;
      } else {
        // Hit the side or underside fatally
        events.died = true;
        player.alive = false;
        return events;
      }
    } else {
      // Inverted gravity: landing on underside of block
      if (prevTop >= obj.y + obj.h - lipTolerance && player.vy <= 0) {
        player.y = obj.y + obj.h;
        player.vy = 0;
        player.grounded = true;
      } else if (
        player.mode === MODES.SHIP &&
        prevBottom <= obj.y + lipTolerance &&
        player.vy > 0
      ) {
        player.y = obj.y - player.h;
        player.vy = 0;
      } else {
        events.died = true;
        player.alive = false;
        return events;
      }
    }
  }

  // Second pass: pads, portals, coins, and hazards (spikes, saws)
  for (let i = 0; i < levelObjects.length; i++) {
    const obj = levelObjects[i];
    if (obj.kind === 'block' || obj.kind === 'orb') continue;
    const objRight = obj.w ? obj.x + obj.w : obj.x + (obj.r || 28);
    const objLeft = obj.w ? obj.x : obj.x - (obj.r || 28);
    if (objRight < minX || objLeft > maxX) continue;

    if (obj.kind === 'pad') {
      if (
        !obj.triggered &&
        rectOverlap(player.x, player.y, player.w, player.h, obj.x, obj.y, obj.w, obj.h)
      ) {
        obj.triggered = true;
        const launch = obj.variant === 'pink' ? PAD_PINK_VEL : PAD_YELLOW_VEL;
        player.vy = -launch * player.gravityDir;
        player.grounded = false;
        player.coyoteTimer = 0;
        events.padHit = obj;
      }
    } else if (obj.kind === 'portal') {
      if (
        !obj.triggered &&
        rectOverlap(player.x, player.y, player.w, player.h, obj.x, obj.y, obj.w, obj.h)
      ) {
        obj.triggered = true;
        if (obj.portalType === 'mode') {
          player.mode = obj.value;
          player.vy *= 0.45;
        } else if (obj.portalType === 'gravity') {
          player.gravityDir = obj.value;
          player.vy *= 0.35;
        } else if (obj.portalType === 'speed') {
          player.speedMult = SPEED_MULTIPLIERS[obj.value] ?? 1.0;
          player.speedLabel =
            obj.value === 'slow'
              ? '0.8×'
              : obj.value === 'fast'
                ? '1.25×'
                : obj.value === 'hyper'
                  ? '1.5×'
                  : '1.0×';
        }
        events.portalHit = obj;
      }
    } else if (obj.kind === 'coin') {
      if (!obj.collected) {
        const cx = player.x + player.w * 0.5;
        const cy = player.y + player.h * 0.5;
        if (Math.hypot(cx - obj.x, cy - obj.y) <= obj.r + player.w * 0.48) {
          obj.collected = true;
          events.coinCollected = obj;
        }
      }
    } else if (obj.kind === 'spike') {
      // Forgiving inner triangle hitbox (classic Geometry Dash feel, calibrated by difficulty)
      const insetX = obj.w * spikeInsetXFrac;
      const insetTop = obj.inverted ? obj.h * spikeInsetBaseFrac : obj.h * spikeInsetTipFrac;
      const insetBot = obj.inverted ? obj.h * spikeInsetTipFrac : obj.h * spikeInsetBaseFrac;
      const hx = obj.x + insetX;
      const hy = obj.y + insetTop;
      const hw = obj.w - insetX * 2;
      const hh = obj.h - insetTop - insetBot;
      if (
        rectOverlap(
          player.x + playerHazardInset,
          player.y + playerHazardInset,
          player.w - playerHazardInset * 2,
          player.h - playerHazardInset * 2,
          hx,
          hy,
          hw,
          hh
        )
      ) {
        events.died = true;
        player.alive = false;
        return events;
      }
    } else if (obj.kind === 'saw') {
      const cx = player.x + player.w * 0.5;
      const cy = player.y + player.h * 0.5;
      if (Math.hypot(cx - obj.x, cy - obj.y) <= obj.r * sawHitboxScale + player.w * 0.38) {
        events.died = true;
        player.alive = false;
        return events;
      }
    }
  }

  // 5. Landing feedback & visual rotation
  if (!wasGrounded && player.grounded) {
    events.landed = true;
    player.squash = 1.0;
  }

  if (player.mode === MODES.CUBE) {
    if (player.grounded) {
      const snapped = Math.round(player.rotation / (Math.PI * 0.5)) * (Math.PI * 0.5);
      player.rotation += (snapped - player.rotation) * Math.min(1, dt * 22);
    } else {
      player.rotation += 6.8 * player.gravityDir * dt;
    }
  } else if (player.mode === MODES.SHIP) {
    const targetRot = Math.atan2(player.vy, speed) * 0.85;
    player.rotation += (targetRot - player.rotation) * Math.min(1, dt * 14);
  } else if (player.mode === MODES.BALL) {
    player.rotation += 8.2 * player.gravityDir * dt;
  } else if (player.mode === MODES.WAVE) {
    player.rotation = Math.atan2(player.vy, speed);
  }

  // Record ribbon trail point
  if (Math.abs(player.x - prevX) > 0.5) {
    player.trail.push({
      x: player.x + player.w * 0.5,
      y: player.y + player.h * 0.5,
      mode: player.mode,
    });
    if (player.trail.length > 48) {
      player.trail.shift();
    }
  }

  return events;
}
