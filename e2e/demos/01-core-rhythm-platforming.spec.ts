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
    "Welcome to Chromatic Dash — a one-button rhythm platformer where color and music react live to every portal you cross.",
  launch:
    "Hit Play Level One to launch Stereo Prism. Your Cube races forward automatically — tap or hold Space, Up, W, or Click to leap cleanly over spikes and onto beveled platforms.",
  padAndCoins:
    "Yellow jump pads launch your icon across wide spike pits onto elevated decks, while the top bar tracks live progress, best run, attempts, and collectible Prism Coins.",
  crashRespawn:
    "Clip a single spike and your Cube shatters in a brief crimson flash, then snaps straight back into the beat for the next attempt with zero downtime.",
  pause:
    "Press P or Escape at any time to pause your run, check your current percentage and active vehicle mode, or jump back to the level selector.",
  closing:
    "That is the core one-button loop of Chromatic Dash. Next, we will cross portals to transform into Ship, Ball, and Wave vehicles.",
} as const;

defineEpisode(
  test,
  {
    slug: "01-core-rhythm-platforming",
    title: "Episode 1 — One-Button Rhythm Platforming",
    testTitle: "Episode 1: Core one-button Cube jumps, pads, attempts, and pause",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 1",
      title: "One-Button Rhythm Platforming",
      subtitle:
        "Launch Stereo Prism, time Cube jumps over spikes and platforms, ride jump pads, and track attempts.",
      commands: ["Space / Click", "Jump Pads", "P Pause"],
    });

    await page.goto(appUrl);
    await waitForGameReady(page);

    await expect(page.locator("#overlay-title")).toHaveText("Chromatic Dash");
    await expect(page.locator("#level-picker .level-chip")).toHaveCount(6);

    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-title-screen",
      "Chromatic Dash title overlay showing the 6-level selector, HUD stats, and live canvas backdrop.",
    );

    // Launch Level 1 and let autopilot demonstrate clean opening Cube jumps
    await narrator.speakDuring(page, NARRATION.launch, async () => {
      await demoClick(page, page.locator("#btn-primary"), { paced });
      await expect(page.locator("#game-overlay")).toBeHidden();
      await setAutoPilot(page, true);
      await demoWait(page, paced, 3200, 350);
    });

    await expect(page.locator("#pill-mode")).toHaveText("CUBE");
    await demo.capture(
      page,
      "02-cube-jumps",
      "Cube mode racing through Stereo Prism, leaping over spikes onto beveled platforms.",
    );

    // Showcase the Yellow Jump Pad launch at col 60 in Level 1
    await narrator.speakDuring(page, NARRATION.padAndCoins, async () => {
      await warpPlayerToCol(page, { col: 56, mode: "cube" });
      await demoWait(page, paced, 2600, 300);
    });

    const progressText = await page.locator("#hud-progress").textContent();
    expect(Number.parseInt(progressText || "0", 10)).toBeGreaterThan(0);
    await demo.capture(
      page,
      "03-jump-pad-boost",
      "Yellow jump pad vaulting the Cube over a three-spike pit with live progress and best-run tracking.",
    );

    // Trigger a real spike collision and watch the instant snap-back to the next attempt
    await setAutoPilot(page, false);
    const attemptsBefore = await page.evaluate(() => {
      const g = (
        window as unknown as {
          __chromaticDash: { game: { attempts: number } };
        }
      ).__chromaticDash.game;
      return g.attempts;
    });
    await narrator.speakDuring(page, NARRATION.crashRespawn, async () => {
      await warpPlayerToCol(page, { col: 12, mode: "cube" });
      await page.waitForFunction((prev) => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { attempts: number; phase: string } };
          }
        ).__chromaticDash.game;
        return g.attempts > prev && g.phase === "playing";
      }, attemptsBefore);
      await setAutoPilot(page, true);
      await expect
        .poll(async () => {
          const text = await page.locator("#hud-attempt").textContent();
          return Number.parseInt(text || "0", 10);
        })
        .toBeGreaterThan(attemptsBefore);
      await demoWait(page, paced, 1200, 150);
    });

    await demo.capture(
      page,
      "04-crash-and-respawn",
      "Instant respawn after a spike collision, incrementing the Attempt counter.",
    );

    // Pause and resume with P
    await narrator.speakDuring(page, NARRATION.pause, async () => {
      await demoPressKey(page, "p", { paced });
      await expect(page.locator("#overlay-title")).toHaveText("Paused");
      await demoWait(page, paced, 1400, 150);
    });

    await demo.capture(
      page,
      "05-pause-overlay",
      "Pause overlay displaying current level progress, attempt count, active mode, and resume controls.",
    );

    await demoClick(page, page.locator("#btn-primary"), { paced });
    await expect(page.locator("#game-overlay")).toBeHidden();

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
