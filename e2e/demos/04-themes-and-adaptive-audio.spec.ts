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
    "High-speed rhythm platformers depend on instant visual and musical clarity. Chromatic Dash pairs eleven ThemeCAD perceptual palettes with a live Tartlet adaptive soundtrack.",
  spectrumPicker:
    "Open the Spectrum menu in the top bar to browse all eleven OKLab themes. Enable Lock Theme for a steady palette — switching from dark Main Menu to warm light Quest Log or deep emerald Jungle Biome while keeping crisp hazard contrast.",
  liveDrift:
    "Uncheck Lock Theme and launch a run to watch the Chromatic Graph glide smoothly between biome hues whenever you cross a portal — never sacrificing readability between platforms, spikes, and your icon.",
  synthDrawer:
    "Click Synth to open the live Tartlet Adaptive Soundtrack drawer. As you shift between Cube, Ship, and Wave modes, the procedural synth crossfades lead timbres and opens its filters in real time.",
  muteControl:
    "You can mute or unmute the soundtrack and sound effects at any time using the Sound toggle in the top bar or by pressing M, synced across the entire site.",
  closing:
    "Perceptual color, live procedural synth, and crisp one-button rhythm gameplay — jump into Chromatic Dash and chase a one-hundred-percent run across all six stages.",
} as const;

defineEpisode(
  test,
  {
    slug: "04-themes-and-adaptive-audio",
    title: "Episode 4 — Perceptual Themes & Adaptive Synth",
    testTitle:
      "Episode 4: ThemeCAD Spectrum picker, Lock Theme vs live drift, Tartlet Synth drawer, and Sound controls",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 4",
      title: "Perceptual Themes & Adaptive Synth",
      subtitle:
        "Switch eleven ThemeCAD OKLab themes, toggle Lock Theme, and inspect the live Tartlet procedural soundtrack.",
      commands: ["Spectrum Menu", "Lock Theme", "Tartlet Synth", "M Mute"],
    });

    await page.goto(appUrl);
    await waitForGameReady(page);

    await narrator.say(page, NARRATION.intro);

    // Open Spectrum dropdown, check Lock Theme, and switch across contrasting themes
    await narrator.speakDuring(page, NARRATION.spectrumPicker, async () => {
      await demoClick(page, page.locator(".theme-dropdown summary"), { paced });
      await expect(page.locator("#theme-list .theme-option")).toHaveCount(11);

      await demoClick(page, page.locator("#toggle-lock-theme"), { paced });
      await expect(page.locator("#toggle-lock-theme")).toBeChecked();

      await demoClick(
        page,
        page.locator('.theme-option[data-theme-id="questLog"]'),
        { paced },
      );
      await demoWait(page, paced, 1200, 160);
    });

    await expect(page.locator("#pill-spectrum")).toContainText("Quest Log");
    await demo.capture(
      page,
      "01-theme-quest-log",
      "ThemeCAD light palette (Quest Log) with Lock Theme enabled and the Spectrum picker open.",
    );

    // Switch to Jungle Biome (dark emerald) for high-contrast comparison
    await demoClick(
      page,
      page.locator('.theme-option[data-theme-id="jungleBiome"]'),
      { paced },
    );
    await expect(page.locator("#pill-spectrum")).toContainText("Jungle Biome");
    await demoWait(page, paced, 900, 140);
    await demo.capture(
      page,
      "02-theme-jungle-biome",
      "Switching to Jungle Biome dark palette with WCAG-verified contrast across UI and canvas.",
    );

    // Unlock theme drift, close menu, and launch gameplay so ChromaticGraph glides live
    await narrator.speakDuring(page, NARRATION.liveDrift, async () => {
      await demoClick(page, page.locator("#toggle-lock-theme"), { paced });
      await expect(page.locator("#toggle-lock-theme")).not.toBeChecked();
      await demoClick(page, page.locator(".theme-dropdown summary"), { paced });

      await demoClick(page, page.locator("#btn-primary"), { paced });
      await expect(page.locator("#game-overlay")).toBeHidden();
      await setAutoPilot(page, true);
      await warpPlayerToCol(page, { col: 88, mode: "cube" });
      await page.waitForFunction(() => {
        const g = (
          window as unknown as {
            __chromaticDash: { game: { player: { mode: string } } };
          }
        ).__chromaticDash.game;
        return g.player.mode === "ship";
      });
      await demoWait(page, paced, 2000, 300);
    });

    await demo.capture(
      page,
      "03-live-chromatic-drift",
      "Live OKLab chromatic drift morphing the arena palette smoothly after crossing the Ship portal.",
    );

    // Open the Tartlet Adaptive Soundtrack Synth drawer
    await narrator.speakDuring(page, NARRATION.synthDrawer, async () => {
      await demoClick(page, page.locator("#btn-audio-drawer"), { paced });
      await expect(page.locator("#audio-drawer")).toBeVisible();
      await expect(page.locator("#soundtrack-player")).toBeVisible();
      await page.waitForFunction(() => {
        const p = document.getElementById("soundtrack-player") as
          | (HTMLElement & { source?: string })
          | null;
        return Boolean(p && p.source && p.source.includes("lead:"));
      });
      await demoWait(page, paced, 2400, 260);
    });

    await demo.capture(
      page,
      "04-tartlet-synth-drawer",
      "Tartlet Adaptive Soundtrack drawer open beneath the playfield, morphing live with vehicle mode and speed.",
    );

    // Demonstrate Sound On / Off toggle
    await narrator.speakDuring(page, NARRATION.muteControl, async () => {
      await demoClick(page, page.locator("#btn-mute"), { paced });
      await expect(page.locator("#btn-mute")).toHaveText("Sound: Off");
      await demoWait(page, paced, 900, 120);
      await demoClick(page, page.locator("#btn-mute"), { paced });
      await expect(page.locator("#btn-mute")).toHaveText("Sound: On");
      await demoWait(page, paced, 600, 100);
    });

    await demo.capture(
      page,
      "05-audio-controls",
      "Sound toggle restored to Sound: On with the Tartlet Synth drawer active.",
    );

    await setAutoPilot(page, false);
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
