import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  demoWait,
  setAutoPilot,
  showIntroSplash,
  showOutroSplash,
  waitForGameReady,
  warpPlayerToCol,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Chromatic Dash keeps every move on a single button, yet portals transform how your icon moves through space — switching seamlessly between Cube, Ship, Ball, and Wave.",
  orbAndShip:
    "In Stereo Prism, tap mid-air inside a glowing Yellow Jump Orb to clear wide hazards, then pass through the Ship portal to glide smoothly between floor and ceiling pillars.",
  ballGravity:
    "Jump into Level Three, Gravity Flux, and enter the Ball portal. Each tap snaps gravity between normal and inverted, letting you weave past alternating floor and ceiling spikes.",
  waveTunnel:
    "Level Four, Hyper Wave, introduces the Wave portal. Hold to climb and release to dive along razor-sharp forty-five-degree diagonals through staggered corridors.",
  hyperSpeed:
    "Crossing speed portals kicks the run into Fast or one-point-five-times Hyper velocity, pushing both the speed indicator and the live perceptual palette into high gear.",
  closing:
    "Four distinct vehicles, gravity flips, orbs, and speed portals — all controlled with one button. Next, we will explore Practice Mode and all six stages.",
} as const;

defineEpisode(
  test,
  {
    slug: "02-portals-and-vehicles",
    title: "Episode 2 — Portals, Vehicles & Gravity Flips",
    testTitle:
      "Episode 2: Jump orbs, Ship flight, Ball gravity flips, Wave corridors, and Hyper speed",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 2",
      title: "Portals, Vehicles & Gravity Flips",
      subtitle:
        "Master mid-air Jump Orbs, Ship flight, Ball gravity flips, Wave diagonals, and Hyper speed portals.",
      commands: ["Ship Portal", "Ball Gravity", "Wave Tunnel", "1.5× Hyper"],
    });

    await page.goto(appUrl);
    await waitForGameReady(page);

    await demoClick(page, page.locator("#btn-primary"), { paced });
    await expect(page.locator("#game-overlay")).toBeHidden();
    await setAutoPilot(page, true);

    await narrator.say(page, NARRATION.intro);

    // 1. Mid-air Yellow Orb + Ship Portal in Level 1 (orb at col 79, Ship portal at col 92)
    await narrator.speakDuring(page, NARRATION.orbAndShip, async () => {
      await warpPlayerToCol(page, { col: 88, mode: "cube" });
      await page.waitForFunction(() => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { player: { mode: string } } };
          }
        ).__chromaticDash.game;
        return g.player.mode === "ship";
      });
      await expect(page.locator("#pill-mode")).toHaveText("SHIP");
      await demoWait(page, paced, 1200, 350);
    });

    await demo.capture(
      page,
      "01-ship-flight",
      "Ship mode gliding through Stereo Prism's floor-and-ceiling pillar corridor after crossing the Ship portal.",
    );

    // 2. Ball Mode + Gravity Flips in Level 3 (Ball portal at col 36)
    await narrator.speakDuring(page, NARRATION.ballGravity, async () => {
      await page.evaluate(() => {
        const api = (
          window as unknown as {
            __chromaticDash: { game: { startLevel: (id: number) => void } };
          }
        ).__chromaticDash;
        api.game.startLevel(3);
      });
      await warpPlayerToCol(page, { col: 34, mode: "cube" });
      await page.waitForFunction(() => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { player: { mode: string } } };
          }
        ).__chromaticDash.game;
        return g.player.mode === "ball";
      });
      await expect(page.locator("#pill-mode")).toHaveText("BALL");
      // Wait for at least one gravity flip (or trigger a crisp flip right before the spikes)
      await demoWait(page, paced, 1400, 500);
    });

    await demo.capture(
      page,
      "02-ball-gravity-flip",
      "Ball mode in Level 3 (Gravity Flux), snapping gravity between floor and ceiling to dodge spikes.",
    );

    // 3. Wave Mode diagonal tunnel in Level 4 (Wave portal at col 44)
    await narrator.speakDuring(page, NARRATION.waveTunnel, async () => {
      await page.evaluate(() => {
        const api = (
          window as unknown as {
            __chromaticDash: { game: { startLevel: (id: number) => void } };
          }
        ).__chromaticDash;
        api.game.startLevel(4);
      });
      await warpPlayerToCol(page, { col: 42, mode: "cube" });
      await page.waitForFunction(() => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { player: { mode: string } } };
          }
        ).__chromaticDash.game;
        return g.player.mode === "wave";
      });
      await expect(page.locator("#pill-mode")).toHaveText("WAVE");
      await demoWait(page, paced, 1400, 400);
    });

    await demo.capture(
      page,
      "03-wave-corridor",
      "Wave mode carving 45-degree diagonal trails through Level 4's staggered corridor.",
    );

    // 4. Hyper Speed portal in Level 4 (col 122)
    await narrator.speakDuring(page, NARRATION.hyperSpeed, async () => {
      await warpPlayerToCol(page, { col: 118, mode: "cube" });
      await page.waitForFunction(() => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { player: { speedMult: number } } };
          }
        ).__chromaticDash.game;
        return g.player.speedMult >= 1.4;
      });
      await expect(page.locator("#pill-speed")).toContainText("1.5×");
      await demoWait(page, paced, 1200, 300);
    });

    await demo.capture(
      page,
      "04-hyper-speed-portal",
      "1.5× Hyper speed sprint in Level 4 with shifted OKLab palette and high-intensity trail.",
    );

    await setAutoPilot(page, false);
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
