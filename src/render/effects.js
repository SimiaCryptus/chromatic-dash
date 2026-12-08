/**
 * Visual effects manager for Chromatic Dash:
 *  - Shatter death particles, landing dust, orb/pad rings, portal shockwaves, coin bursts
 *  - Beat-synced pulse & screen shake (respects prefers-reduced-motion)
 */

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.shake = 0;
    this.reducedMotion = false;
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.shake = 0;
  }

  addShake(amount) {
    if (this.reducedMotion) return;
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  spawnRing(x, y, token = 'accent', maxRadius = 64, life = 0.34) {
    this.rings.push({
      x,
      y,
      token,
      radius: 10,
      maxRadius,
      life,
      maxLife: life,
    });
  }

  spawnDust(x, y, token = 'trail', count = 6, gravityDir = 1) {
    const n = this.reducedMotion ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: -80 - Math.random() * 140,
        vy: (-30 - Math.random() * 90) * gravityDir,
        size: 3 + Math.random() * 4,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        token,
        square: true,
      });
    }
  }

  spawnBurst(x, y, token = 'accent', count = 16, speed = 260) {
    const n = this.reducedMotion ? Math.ceil(count * 0.35) : count;
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.3;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4 + Math.random() * 6,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        token,
        square: true,
      });
    }
  }

  spawnCrash(x, y) {
    this.addShake(14);
    this.spawnRing(x, y, 'danger', 110, 0.45);
    this.spawnBurst(x, y, 'player', 20, 340);
    this.spawnBurst(x, y, 'danger', 14, 240);
  }

  update(dt) {
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 38);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.radius = 10 + (r.maxRadius - 10) * (1 - (1 - prog) * (1 - prog));
    }
  }
}
