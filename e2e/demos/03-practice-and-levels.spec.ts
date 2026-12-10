import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  demoPressKey,
  demoWait,
  setAutoPilot,
  showIntroSplash,
  showOutroSplash,
  waitForGameReady,
  warpPlayerToCol,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Chromatic Dash features six hand-crafted stages — from Easy Stereo Prism all the way to Demon-tier Spectrum Finale — each with its own biome palette and rhythm patterns.",
  selectLevel:
    "Pick any stage directly from the level selector, like Level Five, Polychrome Core, and click Practice in the top bar to drill tricky sections without restarting from zero percent.",
  checkpoints:
    "In Practice Mode, checkpoints drop automatically every few seconds, or you can press Z at any moment to place a glowing emerald checkpoint ring right where you stand.",
  respawnAtCheckpoint:
    "Now if you clip a hazard, you respawn straight back at your saved checkpoint with your progress preserved — and pressing X pops the last checkpoint if you ever want to back up.",
  levelClear:
    "Once you master the rhythm, turn Practice Off and cross the finish beam to trigger the Level Complete celebration, recording your official one-hundred-percent clear and Prism Coins.",
  closing:
    "Practice checkpoints and linkable URL settings make learning every stage effortless. Next, we will explore ThemeCAD perceptual palettes and the live Tartlet adaptive synth.",
} as const;

defineEpisode(
  test,
  {
    slug: "03-practice-and-levels",
    title: "Episode 3 — Practice Mode & Six Escalating Levels",
    testTitle:
      "Episode 3: 6-level selector, Practice Mode checkpoints (Z/X), checkpoint respawn, and Level Complete",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 3",
      title: "Practice Mode & Six Levels",
      subtitle:
        "Browse all six stages, drop manual checkpoints with Z and X, respawn mid-level, and clear the finish beam.",
      commands: ["6 Stages", "Practice Mode", "Z / X Checkpoints"],
    });

    await page.goto(appUrl);
    await waitForGameReady(page);

    await expect(page.locator("#level-picker .level-chip")).toHaveCount(6);
    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-six-levels",
      "Six escalating stages from Easy Stereo Prism to Demon Spectrum Finale in the title selector.",
    );

    // Select Level 5 (Polychrome Core) and enable Practice Mode
    await narrator.speakDuring(page, NARRATION.selectLevel, async () => {
      await demoClick(
        page,
        page.locator('.level-chip[data-level-id="5"]'),
        { paced },
      );
      await expect(page.locator("#btn-primary")).toHaveText("Play Level 5");
      await demoClick(page, page.locator("#btn-practice"), { paced });
      await expect(page.locator("#btn-practice")).toHaveText("Practice: On");
      await demoWait(page, paced, 800, 120);
    });

    // Verify linkable URL settings updated cleanly
    expect(page.url()).toContain("level=5");
    expect(page.url()).toContain("practice=1");
    await demo.capture(
      page,
      "02-practice-enabled",
      "Level 5 (Polychrome Core) selected with Practice Mode enabled and synced to the page URL.",
    );

    // Launch Level 5 in Practice Mode, run forward, and place a manual checkpoint with Z
    await narrator.speakDuring(page, NARRATION.checkpoints, async () => {
      await demoClick(page, page.locator("#btn-primary"), { paced });
      await expect(page.locator("#game-overlay")).toBeHidden();
      await setAutoPilot(page, true);
      await demoWait(page, paced, 1500, 260);
      await demoPressKey(page, "z", { paced });
      await demoWait(page, paced, 800, 140);
    });

    const cpCountAfterZ = await page.evaluate(() => {
      const api = (
        window as unknown as {
          __chromaticDash: { game: { checkpoints: unknown[] } };
        }
      ).__chromaticDash;
      return api.game.checkpoints.length;
    });
    expect(cpCountAfterZ).toBeGreaterThanOrEqual(1);
    await demo.capture(
      page,
      "03-checkpoint-placed",
      "Manual Practice Mode checkpoint placed mid-run in Polychrome Core with Z.",
    );

    // Crash into a spike and verify checkpoint respawn preserves progress, then pop with X
    await setAutoPilot(page, false);
    const attemptsBefore = await page.evaluate(() => {
      const g = (
        window as unknown as {
          __chromaticDash: { game: { attempts: number } };
        }
      ).__chromaticDash.game;
      return g.attempts;
    });
    await narrator.speakDuring(page, NARRATION.respawnAtCheckpoint, async () => {
      await page.evaluate(() => {
        const api = (
          window as unknown as {
            __chromaticDash: {
              game: {
                player: { x: number; y: number };
                objects: Array<{ kind: string; x: number; y: number }>;
              };
            };
          }
        ).__chromaticDash;
        const g = api.game;
        const spike = g.objects.find((o) => o.kind === "spike");
        if (spike) {
          g.player.x = spike.x + 8;
          g.player.y = spike.y + 10;
        }
      });

      await page.waitForFunction((prev) => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { attempts: number; phase: string } };
          }
        ).__chromaticDash.game;
        return g.attempts > prev && g.phase === "playing";
      }, attemptsBefore);
      await setAutoPilot(page, true);
      const attemptText = await page.locator("#hud-attempt").textContent();
      expect(Number.parseInt(attemptText || "0", 10)).toBeGreaterThan(attemptsBefore);
      await demoWait(page, paced, 1100, 160);
      await demoPressKey(page, "x", { paced });
    });

    await demo.capture(
      page,
      "04-checkpoint-respawn",
      "Respawned directly at the saved Practice checkpoint without resetting to 0%.",
    );

    // Turn Practice Off and cross the finish beam in Level 1 to show Level Complete
    await setAutoPilot(page, false);
    await narrator.speakDuring(page, NARRATION.levelClear, async () => {
      await demoClick(page, page.locator("#btn-practice"), { paced });
      await expect(page.locator("#btn-practice")).toHaveText("Practice: Off");
      await page.evaluate(() => {
        const api = (
          window as unknown as {
            __chromaticDash: {
              game: {
                startLevel: (id: number) => void;
                player: { x: number; y: number };
                endX: number;
                coinsCollected: number;
              };
            };
          }
        ).__chromaticDash;
        api.game.startLevel(1);
        api.game.coinsCollected = 2;
        api.game.player.x = api.game.endX - 180;
        api.game.player.y = 544;
      });
      await expect(page.locator("#overlay-title")).toHaveText("Level 1 Complete!");
      await demoWait(page, paced, 1500, 150);
    });

    await expect(page.locator("#btn-primary")).toHaveText("Next: Level 2");
    await demo.capture(
      page,
      "05-level-complete",
      "Level 1 Complete celebration overlay showing attempts, Prism Coins collected, and Next Level progression.",
    );

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
