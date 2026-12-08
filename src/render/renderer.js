import {
  CEILING_Y,
  GROUND_Y,
  MODES,
  TILE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/entities.js';

/**
 * Canvas 2D renderer for Chromatic Dash.
 * Consumes live OKLab colors exclusively from ChromaticGraph (zero hardcoded color literals).
 */

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = WORLD_WIDTH * dpr;
    this.canvas.height = WORLD_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(frameDt, game, colorGraph) {
    const ctx = this.ctx;
    const camX = game.cameraX;
    const beatPulse = Math.pow(1 - game._beatPhase, 3); // Sharp 128 BPM pulse 1 -> 0

    ctx.save();

    // Screen shake on crash / portal
    if (game.effects.shake > 0.2) {
      const s = game.effects.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // 1. Background canvas & parallax geometric architecture
    this._drawBackground(ctx, camX, game.time, beatPulse, colorGraph);

    // 2. Floor & Ceiling bands
    this._drawBounds(ctx, camX, beatPulse, colorGraph);

    // 3. World-space objects
    ctx.save();
    ctx.translate(-camX, 0);

    // Finish beam
    this._drawFinishLine(ctx, game.endX, game.time, colorGraph);

    // Practice checkpoints
    for (const cp of game.checkpoints) {
      this._drawCheckpoint(ctx, cp, game.time, colorGraph);
    }

    // Visible level objects
    const viewMin = camX - 120;
    const viewMax = camX + WORLD_WIDTH + 120;
    for (let i = 0; i < game.objects.length; i++) {
      const obj = game.objects[i];
      const ox = obj.x;
      const ow = obj.w || (obj.r ? obj.r * 2 : TILE);
      if (ox + ow < viewMin || ox - ow > viewMax) continue;

      switch (obj.kind) {
        case 'block':
          this._drawBlock(ctx, obj, colorGraph);
          break;
        case 'spike':
          this._drawSpike(ctx, obj, colorGraph);
          break;
        case 'saw':
          this._drawSaw(ctx, obj, game.time, colorGraph);
          break;
        case 'pad':
          this._drawPad(ctx, obj, beatPulse, colorGraph);
          break;
        case 'orb':
          this._drawOrb(ctx, obj, game.time, beatPulse, colorGraph);
          break;
        case 'portal':
          this._drawPortal(ctx, obj, game.time, colorGraph);
          break;
        case 'coin':
          if (!obj.collected) this._drawCoin(ctx, obj, game.time, colorGraph);
          break;
      }
    }

    // Attempt label in world space near start
    if (camX < 700) {
      ctx.save();
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colorGraph.get('text', 0.28);
      ctx.textAlign = 'left';
      ctx.fillText(`ATTEMPT ${game.attempts}`, 220, GROUND_Y - 190);
      ctx.restore();
    }

    // Player trail & player icon
    if (game.player.alive) {
      this._drawTrail(ctx, game.player, colorGraph);
      this._drawPlayer(ctx, game.player, game.input.holding, colorGraph);
    }

    // World-space particles & shockwave rings
    this._drawEffects(ctx, game.effects, colorGraph);

    ctx.restore();

    // 4. In-canvas top progress bar
    this._drawProgressBar(ctx, game, colorGraph);

    ctx.restore();
  }

  _drawBackground(ctx, camX, time, beatPulse, cg) {
    // Base fill
    ctx.fillStyle = cg.get('canvas');
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle vertical gradient vignette
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    grad.addColorStop(0, cg.get('surface1', 0.35));
    grad.addColorStop(0.55, cg.get('canvas', 0));
    grad.addColorStop(1, cg.get('surface2', 0.45));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Slow parallax monolith silhouettes
    const para1 = -(camX * 0.14) % 320;
    ctx.fillStyle = cg.get('surface1', 0.42 + beatPulse * 0.08);
    for (let x = para1 - 320; x < WORLD_WIDTH + 320; x += 320) {
      const h1 = 190 + Math.sin(x * 0.01) * 40;
      ctx.fillRect(x + 24, GROUND_Y - h1, 96, h1);
      ctx.fillRect(x + 150, GROUND_Y - h1 * 0.65, 118, h1 * 0.65);
    }

    // Medium parallax scrolling square grid
    const gridSize = 112;
    const offsetX = -(camX * 0.28) % gridSize;
    ctx.strokeStyle = cg.get('border', 0.14 + beatPulse * 0.07);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x < WORLD_WIDTH; x += gridSize) {
      ctx.moveTo(x, CEILING_Y);
      ctx.lineTo(x, GROUND_Y);
    }
    for (let y = CEILING_Y; y <= GROUND_Y; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();

    // Beat-pulsing floating diamonds in background
    const para2 = -(camX * 0.22) % 260;
    ctx.strokeStyle = cg.get('accent', 0.16 + beatPulse * 0.12);
    ctx.lineWidth = 2;
    for (let x = para2 - 260; x < WORLD_WIDTH + 260; x += 260) {
      const cy = 220 + Math.sin(time * 1.4 + x * 0.02) * 28;
      const r = 18 + beatPulse * 6;
      ctx.beginPath();
      ctx.moveTo(x + 130, cy - r);
      ctx.lineTo(x + 130 + r, cy);
      ctx.lineTo(x + 130, cy + r);
      ctx.lineTo(x + 130 - r, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }

  _drawBounds(ctx, camX, beatPulse, cg) {
    // Ceiling bar
    ctx.fillStyle = cg.get('surface1');
    ctx.fillRect(0, 0, WORLD_WIDTH, CEILING_Y);
    ctx.fillStyle = cg.get('border', 0.7 + beatPulse * 0.25);
    ctx.fillRect(0, CEILING_Y - 3, WORLD_WIDTH, 3);

    // Ground area
    ctx.fillStyle = cg.get('surface1');
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);

    // Scrolling geometric floor tiles
    const tileW = TILE * 1.5;
    const offset = -(camX % tileW);
    ctx.strokeStyle = cg.get('border', 0.26);
    ctx.lineWidth = 1.5;
    for (let x = offset - tileW; x < WORLD_WIDTH + tileW; x += tileW) {
      ctx.strokeRect(x + 4, GROUND_Y + 10, tileW - 8, 52);
      ctx.fillStyle = cg.get('surface2', 0.45);
      ctx.fillRect(x + 12, GROUND_Y + 18, tileW - 24, 36);
    }

    // Glowing horizon ground beam
    ctx.fillStyle = cg.get('brand', 0.85 + beatPulse * 0.15);
    ctx.fillRect(0, GROUND_Y - 2, WORLD_WIDTH, 4);
  }

  _drawBlock(ctx, obj, cg) {
    const accent = cg.getBlockColor(obj.slot);
    ctx.fillStyle = cg.get('surface2');
    ctx.fillRect(obj.x, obj.y, obj.w, obj.h);

    // Inner beveled squares per tile
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(obj.x + 1.5, obj.y + 1.5, obj.w - 3, obj.h - 3);

    ctx.fillStyle = cg.getBlockColor(obj.slot, 0.22);
    ctx.fillRect(obj.x + 6, obj.y + 6, obj.w - 12, obj.h - 12);

    // Bright top highlight lip (helps player read safe landing surfaces)
    ctx.fillStyle = accent;
    ctx.fillRect(obj.x + 2, obj.y + 2, obj.w - 4, 4);
  }

  _drawSpike(ctx, obj, cg) {
    const { x, y, w, h, inverted } = obj;
    ctx.beginPath();
    if (inverted) {
      ctx.moveTo(x + 3, y);
      ctx.lineTo(x + w - 3, y);
      ctx.lineTo(x + w * 0.5, y + h - 2);
    } else {
      ctx.moveTo(x + 3, y + h);
      ctx.lineTo(x + w - 3, y + h);
      ctx.lineTo(x + w * 0.5, y + 2);
    }
    ctx.closePath();

    ctx.fillStyle = cg.get('canvas');
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = cg.get('danger');
    ctx.stroke();

    // Inner glowing danger core
    ctx.beginPath();
    if (inverted) {
      ctx.moveTo(x + w * 0.3, y + 4);
      ctx.lineTo(x + w * 0.7, y + 4);
      ctx.lineTo(x + w * 0.5, y + h * 0.65);
    } else {
      ctx.moveTo(x + w * 0.3, y + h - 4);
      ctx.lineTo(x + w * 0.7, y + h - 4);
      ctx.lineTo(x + w * 0.5, y + h * 0.35);
    }
    ctx.closePath();
    ctx.fillStyle = cg.get('danger', 0.55);
    ctx.fill();
  }

  _drawSaw(ctx, obj, time, cg) {
    const { x, y, r } = obj;
    const teeth = 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 5.2);

    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i * Math.PI) / teeth;
      const rad = i % 2 === 0 ? r : r * 0.72;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = cg.get('surface1');
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = cg.get('danger');
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = cg.get('danger');
    ctx.fill();
    ctx.restore();
  }

  _drawPad(ctx, obj, beatPulse, cg) {
    const color = obj.variant === 'pink' ? cg.get('brand') : cg.get('pad');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      obj.x + obj.w * 0.5,
      obj.y + obj.h,
      obj.w * 0.5,
      obj.h * (0.9 + beatPulse * 0.25),
      0,
      Math.PI,
      Math.PI * 2
    );
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = cg.get('text', 0.75);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawOrb(ctx, obj, time, beatPulse, cg) {
    const token = obj.variant === 'blue' ? 'portal' : obj.variant === 'pink' ? 'brand' : 'pad';
    const color = cg.get(token);
    const pulseR = obj.r + beatPulse * 4;

    ctx.save();
    ctx.translate(obj.x, obj.y);

    // Outer glowing ring
    ctx.beginPath();
    ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Inner rotating diamond
    ctx.rotate(time * 3.5);
    const ir = obj.r * 0.52;
    ctx.beginPath();
    ctx.moveTo(0, -ir);
    ctx.lineTo(ir, 0);
    ctx.lineTo(0, ir);
    ctx.lineTo(-ir, 0);
    ctx.closePath();
    ctx.fillStyle = obj.triggered ? cg.get(token, 0.25) : color;
    ctx.fill();
    ctx.restore();
  }

  _drawPortal(ctx, obj, time, cg) {
    const token =
      obj.portalType === 'speed' ? 'pad' : obj.portalType === 'gravity' ? 'accent' : 'portal';
    const color = cg.get(token);
    const cx = obj.x + obj.w * 0.5;
    const cy = obj.y + obj.h * 0.5;

    ctx.save();
    // Translucent energy curtain
    ctx.fillStyle = cg.get(token, 0.16);
    ctx.beginPath();
    ctx.ellipse(cx, cy, obj.w * 0.55, obj.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing outer frame
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, obj.w * 0.5, obj.h * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner animated shimmer ring
    const shim = 0.8 + Math.sin(time * 8) * 0.1;
    ctx.strokeStyle = cg.get('text', 0.6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, obj.w * 0.28 * shim, obj.h * 0.36 * shim, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Mode / portal badge label
    const label =
      obj.portalType === 'mode'
        ? String(obj.value).toUpperCase()
        : obj.portalType === 'gravity'
          ? obj.value < 0
            ? '▲ G'
            : '▼ G'
          : obj.value === 'hyper'
            ? '1.5×'
            : obj.value === 'fast'
              ? '1.25×'
              : '1.0×';
    ctx.font = '800 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = cg.get('text');
    ctx.fillText(label, cx, obj.y - 8);
    ctx.restore();
  }

  _drawCoin(ctx, obj, time, cg) {
    const r = obj.r;
    const bob = Math.sin(time * 4.5 + obj.x * 0.01) * 5;
    ctx.save();
    ctx.translate(obj.x, obj.y + bob);
    ctx.rotate(time * 2.2);

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.48;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = cg.get('success');
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = cg.get('text');
    ctx.stroke();
    ctx.restore();
  }

  _drawCheckpoint(ctx, cp, time, cg) {
    const cx = cp.x + 22;
    const cy = cp.y + 22;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(time * 3) * 0.15);
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fillStyle = cg.get('success', 0.75);
    ctx.fill();
    ctx.strokeStyle = cg.get('text');
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawFinishLine(ctx, endX, time, cg) {
    const grad = ctx.createLinearGradient(endX - 24, 0, endX + 48, 0);
    grad.addColorStop(0, cg.get('success', 0));
    grad.addColorStop(0.5, cg.get('success', 0.55));
    grad.addColorStop(1, cg.get('accent', 0.85));
    ctx.fillStyle = grad;
    ctx.fillRect(endX - 24, CEILING_Y, 72, GROUND_Y - CEILING_Y);

    ctx.strokeStyle = cg.get('text', 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(endX, CEILING_Y);
    ctx.lineTo(endX, GROUND_Y);
    ctx.stroke();

    ctx.font = '800 14px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = cg.get('text');
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', endX + 12, CEILING_Y + 26 + Math.sin(time * 4) * 3);
  }

  _drawTrail(ctx, player, cg) {
    const pts = player.trail;
    if (pts.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (player.mode === MODES.WAVE) {
      // Crisp bright zig-zag laser ribbon for Wave mode
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.strokeStyle = cg.get('trail', 0.88);
      ctx.lineWidth = 9;
      ctx.stroke();

      ctx.strokeStyle = cg.get('player', 0.95);
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else {
      // Tapered glowing ribbon for Cube / Ship / Ball
      for (let i = 1; i < pts.length; i++) {
        const alpha = (i / pts.length) * 0.52;
        ctx.strokeStyle = cg.get('trail', alpha);
        ctx.lineWidth = (i / pts.length) * 14;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawPlayer(ctx, player, holding, cg) {
    const cx = player.x + player.w * 0.5;
    const cy = player.y + player.h * 0.5;
    const half = player.w * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(player.rotation);

    if (player.mode === MODES.CUBE) {
      const sx = 1 + player.squash * 0.14;
      const sy = 1 - player.squash * 0.14;
      ctx.scale(sx, sy);

      // Outer body
      ctx.fillStyle = cg.get('player');
      ctx.strokeStyle = cg.get('canvas');
      ctx.lineWidth = 3;
      ctx.fillRect(-half, -half, player.w, player.h);
      ctx.strokeRect(-half, -half, player.w, player.h);

      // Inner accent trim
      ctx.strokeStyle = cg.get('accent');
      ctx.lineWidth = 3;
      ctx.strokeRect(-half + 5, -half + 5, player.w - 10, player.h - 10);

      // Geometric eyes & visor
      ctx.fillStyle = cg.get('canvas');
      ctx.fillRect(-10, -9, 7, 7);
      ctx.fillRect(4, -9, 7, 7);
      ctx.fillRect(-9, 4, 19, 5);
    } else if (player.mode === MODES.SHIP) {
      // Thrust flame when holding
      if (holding) {
        ctx.beginPath();
        ctx.moveTo(-half - 14, 0);
        ctx.lineTo(-half + 2, -8);
        ctx.lineTo(-half + 2, 8);
        ctx.closePath();
        ctx.fillStyle = cg.get('pad');
        ctx.fill();
      }

      // Sleek rocket fuselage
      ctx.beginPath();
      ctx.moveTo(half + 6, 0);
      ctx.lineTo(-half + 4, -half * 0.78);
      ctx.lineTo(-half - 2, -half * 0.35);
      ctx.lineTo(-half - 2, half * 0.35);
      ctx.lineTo(-half + 4, half * 0.78);
      ctx.closePath();
      ctx.fillStyle = cg.get('player');
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = cg.get('accent');
      ctx.stroke();

      // Cockpit canopy
      ctx.fillStyle = cg.get('canvas');
      ctx.fillRect(-6, -7, 13, 13);
    } else if (player.mode === MODES.BALL) {
      // Toothed geometric ball
      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? half + 1 : half * 0.76;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = cg.get('player');
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = cg.get('accent');
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, half * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = cg.get('canvas');
      ctx.fill();
    } else if (player.mode === MODES.WAVE) {
      // Razor geometric Wave dart
      ctx.beginPath();
      ctx.moveTo(half + 4, 0);
      ctx.lineTo(-half, -half * 0.72);
      ctx.lineTo(-half * 0.4, 0);
      ctx.lineTo(-half, half * 0.72);
      ctx.closePath();
      ctx.fillStyle = cg.get('player');
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = cg.get('trail');
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawEffects(ctx, effects, cg) {
    for (const r of effects.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = cg.get(r.token, alpha * 0.85);
      ctx.lineWidth = 3 * alpha + 1;
      ctx.stroke();
    }

    for (const p of effects.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = cg.get(p.token, alpha);
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
  }

  _drawProgressBar(ctx, game, cg) {
    const barW = 460;
    const barH = 12;
    const x = (WORLD_WIDTH - barW) * 0.5;
    const y = 22;

    ctx.fillStyle = cg.get('surface2');
    ctx.fillRect(x, y, barW, barH);

    ctx.fillStyle = game.practiceMode ? cg.get('success') : cg.get('brand');
    ctx.fillRect(x, y, barW * game.progress, barH);

    ctx.strokeStyle = cg.get('border');
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, barW, barH);

    // Percentage label
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = cg.get('text');
    ctx.textAlign = 'left';
    ctx.fillText(`${game.getProgressPercent()}%`, x + barW + 10, y + 10);
  }
}
