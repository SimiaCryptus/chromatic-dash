import { test, expect } from '@playwright/test';

function attachErrorTrackers(page) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedResponses = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      consoleErrors.push(text);
    } else if (msg.type() === 'warning' && text.includes('Tartlet worker unavailable')) {
      consoleErrors.push(text);
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, consoleErrors, failedResponses };
}

test.describe('Chromatic Dash E2E Suite', () => {
  test('boots cleanly with zero uncaught errors and renders canvas + HUD + 6 levels', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors, failedResponses } = attachErrorTrackers(page);
    await page.goto('/');

    await expect(page.locator('#overlay-title')).toHaveText('Chromatic Dash');
    await expect(page.locator('#btn-primary')).toBeVisible();
    await expect(page.locator('#game-canvas')).toBeVisible();
    await expect(page.locator('#level-picker .level-chip')).toHaveCount(6);

    const canvasColor = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()
    );
    expect(canvasColor.length).toBeGreaterThan(0);

    const hasPixels = await page.evaluate(() => {
      const c = document.getElementById('game-canvas');
      const ctx = c.getContext('2d');
      const data = ctx.getImageData(0, 0, 120, 120).data;
      return data.some((v, idx) => idx % 4 !== 3 && v > 0);
    });
    expect(hasPixels).toBe(true);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });

  test('Spectrum theme picker lists all 11 ThemeCAD themes and supports Lock Theme', async ({
    page,
  }) => {
    const { pageErrors } = attachErrorTrackers(page);
    await page.goto('/');

    await page.locator('.theme-dropdown summary').click();
    const options = page.locator('#theme-list .theme-option');
    await expect(options).toHaveCount(11);

    await page.locator('#toggle-lock-theme').check();
    await page.locator('.theme-option[data-theme-id="questLog"]').click();

    const statusLabel = await page.evaluate(() =>
      window.__chromaticDash.colorGraph.getStatusLabel()
    );
    expect(statusLabel).toContain('Quest Log');
    expect(statusLabel).toContain('Locked');

    await page.locator('#toggle-lock-theme').uncheck();
    const unlockedLabel = await page.evaluate(() =>
      window.__chromaticDash.colorGraph.getStatusLabel()
    );
    expect(unlockedLabel).not.toContain('Locked');

    expect(pageErrors).toEqual([]);
  });

  test('Tartlet soundtrack loads cleanly, switches voices per vehicle mode, and Synth/Mute work', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors, failedResponses } = attachErrorTrackers(page);
    await page.goto('/');

    await page.locator('#btn-primary').click();
    await expect(page.locator('#game-overlay')).toBeHidden();

    // Open Synth drawer
    await page.locator('#btn-audio-drawer').click();
    await expect(page.locator('#audio-drawer')).toBeVisible();
    await expect(page.locator('#soundtrack-player')).toBeVisible();

    await page.waitForFunction(() => {
      const p = document.getElementById('soundtrack-player');
      return (
        p && p.playing && p.source && p.source.includes('lead:') && p.source.includes('hyper:')
      );
    });

    const diagErrors = await page.evaluate(() => {
      const p = document.getElementById('soundtrack-player');
      return (p.diagnostics || []).filter((d) => d.severity === 'error');
    });
    expect(diagErrors).toEqual([]);

    // Verify voice crossfade across Cube -> Ship -> Wave and steady-state batching
    const audioReport = await page.evaluate(() => {
      const { audio } = window.__chromaticDash;
      const step = (mode, speedMult = 1.0, n = 10) => {
        for (let i = 0; i < n; i++) {
          audio.update(0.08, {
            mode,
            speedMult,
            gravityDir: 1,
            progress: 0.4,
            yNorm: 0.5,
            playing: true,
          });
        }
        return audio.getLastParams();
      };

      const cubeParams = step('cube', 1.0, 10);
      const flushesBeforeSteady = audio.paramFlushCount;
      for (let i = 0; i < 10; i++) {
        audio.update(0.016, {
          mode: 'cube',
          speedMult: 1.0,
          gravityDir: 1,
          progress: 0.4,
          yNorm: 0.5,
          playing: true,
        });
      }
      const steadyFlushes = audio.paramFlushCount - flushesBeforeSteady;

      const shipParams = step('ship', 1.0, 12);
      const waveParams = step('wave', 1.46, 12);
      return { cubeParams, shipParams, waveParams, steadyFlushes };
    });

    expect(audioReport.steadyFlushes).toBeLessThanOrEqual(2);
    expect(audioReport.cubeParams.leadV0).toBeGreaterThan(0.2);
    expect(audioReport.shipParams.leadV1).toBeGreaterThan(0.2);
    expect(audioReport.shipParams.leadVib).toBeGreaterThan(1);
    expect(audioReport.waveParams.leadV3).toBeGreaterThan(0.2);
    expect(audioReport.waveParams.hyperGain).toBeGreaterThan(0.1);
    expect(audioReport.waveParams.leadShape).toBeGreaterThan(0.1);

    // Mute toggle
    await page.locator('#btn-mute').click();
    await expect(page.locator('#btn-mute')).toHaveText('Sound: Off');
    await page.locator('#btn-mute').click();
    await expect(page.locator('#btn-mute')).toHaveText('Sound: On');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });

  test('core gameplay: Cube jump, spike crash & respawn, pads, orbs, portals (Ship/Ball/Wave), coins, practice checkpoints, and level complete', async ({
    page,
  }) => {
    const { pageErrors } = attachErrorTrackers(page);
    await page.goto('/');

    await page.locator('#btn-primary').click();
    await expect(page.locator('#game-overlay')).toBeHidden();

    // Pause and resume
    await page.keyboard.press('p');
    await expect(page.locator('#overlay-title')).toHaveText('Paused');
    await page.keyboard.press('p');
    await expect(page.locator('#game-overlay')).toBeHidden();

    const report = await page.evaluate(() => {
      const { game } = window.__chromaticDash;
      game.startLevel(1);

      // 1. Cube jump lifts off ground
      const startY = game.player.y;
      game.pressJump();
      for (let i = 0; i < 15; i++) game.update(1 / 120);
      const jumpedY = game.player.y;
      game.releaseJump();

      // 2. Pad hit launches player upward
      const pad = game.objects.find((o) => o.kind === 'pad');
      game.player.x = pad.x - 4;
      game.player.y = pad.y - game.player.h + 4;
      game.player.vy = 0;
      game.update(1 / 120);
      const padLaunchedVy = game.player.vy;

      // 3. Orb hit activates mid-air jump
      const orb = game.objects.find((o) => o.kind === 'orb');
      game.player.x = orb.x - game.player.w * 0.5;
      game.player.y = orb.y - game.player.h * 0.5;
      game.player.vy = 200;
      game.player.orbCooldown = 0;
      game.pressJump();
      game.update(1 / 120);
      const orbLaunchedVy = game.player.vy;
      game.releaseJump();

      // 4. Mode portal switches Cube -> Ship
      const shipPortal = game.objects.find((o) => o.kind === 'portal' && o.value === 'ship');
      game.player.x = shipPortal.x;
      game.player.y = shipPortal.y + 40;
      game.update(1 / 120);
      const modeAfterShipPortal = game.player.mode;

      // 5. Coin collection increments coinsCollected
      const coin = game.objects.find((o) => o.kind === 'coin');
      game.player.x = coin.x - game.player.w * 0.5;
      game.player.y = coin.y - game.player.h * 0.5;
      game.update(1 / 120);
      const coinsAfter = game.coinsCollected;

      // 6. Ball mode gravity flip & Wave mode diagonal motion
      game.player.mode = 'ball';
      game.player.gravityDir = 1;
      game.player.grounded = true;
      game.player.coyoteTimer = 0.05;
      game.pressJump();
      game.update(1 / 120);
      const gravityAfterBallFlip = game.player.gravityDir;
      game.releaseJump();

      game.player.mode = 'wave';
      game.player.gravityDir = 1;
      game.player.y = 300;
      game.pressJump();
      game.update(1 / 120);
      const waveUpVy = game.player.vy;
      game.releaseJump();
      game.update(1 / 120);
      const waveDownVy = game.player.vy;

      // 7. Practice checkpoint + spike death -> respawns at checkpoint with incremented attempt
      game.setPracticeMode(true);
      game.player.mode = 'cube';
      game.player.gravityDir = 1;
      game.player.x = 500;
      game.player.y = 544;
      game.placeCheckpoint();
      const cpCount = game.checkpoints.length;

      const spike = game.objects.find((o) => o.kind === 'spike');
      game.player.x = spike.x + 8;
      game.player.y = spike.y + 10;
      game.update(1 / 120);
      const phaseAfterSpike = game.phase;

      // Advance past 0.62s death timer to trigger auto-respawn
      for (let i = 0; i < 80; i++) game.update(0.01);
      const afterRespawnPhase = game.phase;
      const attemptsAfterRespawn = game.attempts;
      const respawnedX = game.player.x;

      // 8. Reaching endX triggers levelClear
      game.player.x = game.endX + 10;
      game.player.y = 300;
      game.update(1 / 120);
      const finalPhase = game.phase;

      return {
        startY,
        jumpedY,
        padLaunchedVy,
        orbLaunchedVy,
        modeAfterShipPortal,
        coinsAfter,
        gravityAfterBallFlip,
        waveUpVy,
        waveDownVy,
        cpCount,
        phaseAfterSpike,
        afterRespawnPhase,
        attemptsAfterRespawn,
        respawnedX,
        finalPhase,
      };
    });

    expect(report.jumpedY).toBeLessThan(report.startY - 30);
    expect(report.padLaunchedVy).toBeLessThan(-900);
    expect(report.orbLaunchedVy).toBeLessThan(-700);
    expect(report.modeAfterShipPortal).toBe('ship');
    expect(report.coinsAfter).toBe(1);
    expect(report.gravityAfterBallFlip).toBe(-1);
    expect(report.waveUpVy).toBeLessThan(-200);
    expect(report.waveDownVy).toBeGreaterThan(200);
    expect(report.cpCount).toBe(1);
    expect(report.phaseAfterSpike).toBe('dying');
    expect(report.afterRespawnPhase).toBe('playing');
    expect(report.attemptsAfterRespawn).toBe(2);
    expect(report.respawnedX).toBeGreaterThanOrEqual(495);
    expect(report.finalPhase).toBe('levelClear');
    await expect(page.locator('#overlay-title')).toHaveText('Level 1 Complete!');

    expect(pageErrors).toEqual([]);
  });

  test('theme transitions maintain WCAG contrast, high chroma, and smooth continuity', async ({
    page,
  }) => {
    const { pageErrors } = attachErrorTrackers(page);
    await page.goto('/');

    const report = await page.evaluate(() => {
      function oklabToLin(c) {
        const l_ = c.L + 0.3963377774 * c.a + 0.2158037573 * c.b;
        const m_ = c.L - 0.1055613458 * c.a - 0.0638541728 * c.b;
        const s_ = c.L - 0.0894841775 * c.a - 1.291485548 * c.b;
        const l = l_ * l_ * l_;
        const m = m_ * m_ * m_;
        const s = s_ * s_ * s_;
        return [
          +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
          -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
          -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
        ];
      }
      function lum(c) {
        const [r, g, b] = oklabToLin(c);
        const cl = (v) => Math.max(0, Math.min(1, v));
        return 0.2126 * cl(r) + 0.7152 * cl(g) + 0.0722 * cl(b);
      }
      function contrast(a, b) {
        const la = lum(a);
        const lb = lum(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
      }
      function oklabDist(a, b) {
        return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
      }

      const cg = window.__chromaticDash.colorGraph;
      const g = window.__chromaticDash.game;
      let minTextCanvas = Infinity;
      let minPlayerCanvas = Infinity;
      let minBlockCanvas = Infinity;
      let maxCanvasStep = 0;

      for (let lvl = 1; lvl <= 6; lvl++) {
        g.loadLevel(lvl, 'playing');
        cg.setLocked(false);
        let prevCanvas = null;
        for (let step = 0; step <= 40; step++) {
          cg.edgeProgress = step / 40;
          cg.update(0.0001, { intensity: 0.6, danger: 0.3 });
          const c = cg.current;
          minTextCanvas = Math.min(minTextCanvas, contrast(c.text, c.canvas));
          minPlayerCanvas = Math.min(minPlayerCanvas, contrast(c.player, c.canvas));
          minBlockCanvas = Math.min(
            minBlockCanvas,
            contrast(c.block1, c.canvas),
            contrast(c.block2, c.canvas),
            contrast(c.block3, c.canvas),
            contrast(c.block4, c.canvas),
            contrast(c.block5, c.canvas),
            contrast(c.block6, c.canvas)
          );
          if (prevCanvas) {
            maxCanvasStep = Math.max(maxCanvasStep, oklabDist(prevCanvas, c.canvas));
          }
          prevCanvas = { ...c.canvas };
        }
      }

      // Portal shift glides smoothly with zero single-frame jump
      g.loadLevel(1, 'playing');
      cg.edgeProgress = 0.4;
      cg.update(0.0001, { intensity: 0.3, danger: 0 });
      const beforePortal = { ...cg.current.canvas };
      cg.triggerPortalShift();
      cg.update(0.0001, { intensity: 0.3, danger: 0 });
      const portalJump = oklabDist(beforePortal, cg.current.canvas);

      return { minTextCanvas, minPlayerCanvas, minBlockCanvas, maxCanvasStep, portalJump };
    });

    expect(report.minTextCanvas).toBeGreaterThanOrEqual(7.0);
    expect(report.minPlayerCanvas).toBeGreaterThanOrEqual(7.0);
    expect(report.minBlockCanvas).toBeGreaterThanOrEqual(4.5);
    expect(report.maxCanvasStep).toBeLessThan(0.04);
    expect(report.portalJump).toBeLessThan(0.01);
    expect(pageErrors).toEqual([]);
  });

  test('11-level difficulty sync works via selector, ?difficulty= URL, and cognotik:difficultychange', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors, failedResponses } = attachErrorTrackers(page);

    // 1. Clean boot defaults to grade-10 (Normal)
    await page.goto('/');
    await expect(page.locator('#difficulty-select')).toHaveValue('grade-10');
    await expect(page.locator('#difficulty-select option')).toHaveCount(11);
    await expect(page.locator('#pill-difficulty')).toHaveText('Normal');

    // 2. Selecting Very Hard in-game persists cognotik:difficulty and updates URL
    await page.locator('#difficulty-select').selectOption('very-hard');
    await expect(page.locator('#pill-difficulty')).toHaveText('V. Hard');
    const storedAfterSelect = await page.evaluate(() =>
      localStorage.getItem('cognotik:difficulty')
    );
    expect(storedAfterSelect).toBe('very-hard');
    expect(page.url()).toContain('difficulty=very-hard');

    // 3. External cognotik:difficultychange (from game-bar) updates selector, HUD, and GameState
    await page.evaluate(() => {
      document.dispatchEvent(
        new CustomEvent('cognotik:difficultychange', {
          detail: { id: 'grade-4', source: 'bar' },
        })
      );
    });
    await expect(page.locator('#difficulty-select')).toHaveValue('grade-4');
    await expect(page.locator('#pill-difficulty')).toHaveText('G4');
    const gameTimeScale = await page.evaluate(
      () => window.__chromaticDash.game.difficultyConfig.timeScale
    );
    expect(gameTimeScale).toBeLessThan(0.8);

    // 4. Direct ?difficulty=grade-3 URL boots into Grade 3
    await page.goto('/?difficulty=grade-3');
    await expect(page.locator('#difficulty-select')).toHaveValue('grade-3');
    await expect(page.locator('#pill-difficulty')).toHaveText('G3');

    // 5. Returning to grade-10 omits ?difficulty= from URL
    await page.locator('#difficulty-select').selectOption('grade-10');
    expect(page.url()).not.toContain('difficulty=');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
  });
});
