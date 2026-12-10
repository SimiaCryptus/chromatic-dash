import path from "node:path";
import type { Page } from "@playwright/test";
import {
  createDemoHarness,
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

export const harness = createDemoHarness({
  projectName: "Chromatic Dash",
  brandLabel: "Chromatic Dash",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/chromatic-dash/",
  installCmd: "python3 -m http.server 8766",
  tokensCssPath: path.join(REPO_ROOT, "tokens.css"),
  defaultTheme: "mainMenu",
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

// --- Chromatic Dash deterministic demo helpers ---

export async function waitForGameReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const c = document.getElementById("game-canvas") as HTMLCanvasElement | null;
    const api = (window as unknown as { __chromaticDash?: { game?: unknown } })
      .__chromaticDash;
    return Boolean(c && c.width > 0 && c.height > 0 && api?.game);
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Enables a lightweight in-page autopilot that reads upcoming obstacles from
 * `window.__chromaticDash.game` and pulses real jump/fly/flip inputs so live
 * gameplay footage looks smooth and never dies unexpectedly during narration.
 */
export async function setAutoPilot(page: Page, enabled: boolean): Promise<void> {
  await page.evaluate((shouldEnable) => {
    interface DashObj {
      kind: string;
      x: number;
      y: number;
      w?: number;
      h?: number;
      r?: number;
      inverted?: boolean;
      triggered?: boolean;
    }
    interface DashPlayer {
      x: number;
      y: number;
      w: number;
      h: number;
      vy: number;
      mode: string;
      gravityDir: number;
      grounded: boolean;
      speedMult: number;
      alive: boolean;
    }
    interface DashGame {
      phase: string;
      player: DashPlayer;
      objects: DashObj[];
      pressJump: () => void;
      releaseJump: () => void;
    }
    const win = window as unknown as {
      __chromaticDash?: { game: DashGame };
      __demoAutoPilotRaf?: number;
      __demoAutoPilotActive?: boolean;
    };

    win.__demoAutoPilotActive = shouldEnable;
    if (!shouldEnable) {
      if (win.__demoAutoPilotRaf) {
        cancelAnimationFrame(win.__demoAutoPilotRaf);
        win.__demoAutoPilotRaf = undefined;
      }
      win.__chromaticDash?.game?.releaseJump();
      return;
    }

    if (win.__demoAutoPilotRaf) return;

    const tick = () => {
      if (!win.__demoAutoPilotActive) {
        win.__demoAutoPilotRaf = undefined;
        return;
      }
      const g = win.__chromaticDash?.game;
      if (g && g.phase === "playing" && g.player.alive) {
        const p = g.player;
        const lookAhead = 145 * p.speedMult;
        let shouldHold = false;

        if (p.mode === "cube") {
          // Activate nearby mid-air orb if overlapping
          const nearOrb = g.objects.find(
            (o) =>
              o.kind === "orb" &&
              !o.triggered &&
              Math.hypot(o.x - (p.x + p.w * 0.5), o.y - (p.y + p.h * 0.5)) < 68,
          );
          if (nearOrb) {
            shouldHold = true;
          } else if (p.grounded) {
            // Jump ahead of upcoming floor/ceiling spikes or low wall edges
            const hazardAhead = g.objects.some((o) => {
              const dx = o.x - (p.x + p.w);
              if (dx < -10 || dx > lookAhead) return false;
              if (o.kind === "spike") {
                const sameSide =
                  p.gravityDir === 1 ? !o.inverted : Boolean(o.inverted);
                if (!sameSide) return false;
                return Math.abs(o.y - p.y) < 88;
              }
              if (o.kind === "block") {
                // Jump if block front face is right in front of the player at same height
                const bh = o.h || 56;
                return p.y + p.h > o.y + 10 && p.y < o.y + bh - 10;
              }
              return false;
            });
            shouldHold = hazardAhead;
          }
        } else if (p.mode === "ship" || p.mode === "wave") {
          // Steer smoothly toward the vertical gap center ahead
          let targetY = 320;
          const upcoming = g.objects.filter((o) => {
            const dx = o.x - p.x;
            return dx > -40 && dx < 280 && (o.kind === "block" || o.kind === "saw");
          });
          let minSafeY = 125;
          let maxSafeY = 515;
          for (const o of upcoming) {
            if (o.kind === "block") {
              const oh = o.h || 56;
              if (o.y < 140) {
                minSafeY = Math.max(minSafeY, o.y + oh + 54);
              } else {
                maxSafeY = Math.min(maxSafeY, o.y - 54);
              }
            } else if (o.kind === "saw") {
              if (o.y < 320) {
                minSafeY = Math.max(minSafeY, o.y + (o.r || 40) + 52);
              } else {
                maxSafeY = Math.min(maxSafeY, o.y - (o.r || 40) - 52);
              }
            }
          }
          if (minSafeY < maxSafeY) {
            targetY = (minSafeY + maxSafeY) * 0.5;
          }
          const playerCenterY = p.y + p.h * 0.5;
          // With normal gravity (+1), holding rises (decreases Y). Inverted (-1) reverses thrust.
          const needUp = playerCenterY > targetY + (p.mode === "wave" ? 8 : 14);
          shouldHold = p.gravityDir === 1 ? needUp : !needUp;
        } else if (p.mode === "ball") {
          if (p.grounded) {
            const spikeAhead = g.objects.some((o) => {
              if (o.kind !== "spike") return false;
              const dx = o.x - (p.x + p.w);
              if (dx < 0 || dx > lookAhead * 0.95) return false;
              return p.gravityDir === 1 ? !o.inverted : Boolean(o.inverted);
            });
            shouldHold = spikeAhead;
          }
        }

        if (shouldHold) {
          g.pressJump();
        } else {
          g.releaseJump();
        }
      }
      win.__demoAutoPilotRaf = requestAnimationFrame(tick);
    };
    win.__demoAutoPilotRaf = requestAnimationFrame(tick);
  }, enabled);
}

/**
 * Positions the player safely at a given grid column (with optional Y, mode,
 * gravityDir) in the currently active level so demos can showcase any portal
 * or obstacle stretch deterministically.
 */
export async function warpPlayerToCol(
  page: Page,
  opts: {
    col: number;
    y?: number;
    mode?: "cube" | "ship" | "ball" | "wave";
    gravityDir?: 1 | -1;
    speedMult?: number;
    speedLabel?: string;
  },
): Promise<void> {
  await page.evaluate((o) => {
    const api = (
      window as unknown as {
        __chromaticDash: {
          game: {
            player: {
              x: number;
              y: number;
              vy: number;
              mode: string;
              gravityDir: number;
              grounded: boolean;
              speedMult: number;
              speedLabel: string;
              trail: unknown[];
            };
            cameraX: number;
            objects: Array<{ x: number; triggered?: boolean }>;
            update: (dt: number) => void;
          };
        };
      }
    ).__chromaticDash;
    const g = api.game;
    const TILE = 56;
    const PLAYER_SCREEN_X = 290;
    const GROUND_Y = 588;
    const PLAYER_SIZE = 44;

    g.player.x = o.col * TILE;
    g.player.y = o.y ?? GROUND_Y - PLAYER_SIZE;
    g.player.vy = 0;
    if (o.mode) g.player.mode = o.mode;
    if (o.gravityDir) g.player.gravityDir = o.gravityDir;
    if (o.speedMult) g.player.speedMult = o.speedMult;
    if (o.speedLabel) g.player.speedLabel = o.speedLabel;
    g.player.grounded = o.y === undefined;
    g.player.trail = [];
    g.cameraX = g.player.x - PLAYER_SCREEN_X;

    // Ensure portals/pads ahead of the warped position are un-triggered
    for (const obj of g.objects) {
      if (obj.x >= g.player.x - 16 && obj.triggered) {
        obj.triggered = false;
      }
    }
    g.update(1 / 120);
  }, opts);
}

/**
 * Wait helper that respects `paced` (recorded vs fast CI mode).
 */
export async function demoWait(
  page: Page,
  paced: boolean,
  pacedMs: number,
  fastMs = 140,
): Promise<void> {
  await page.waitForTimeout(paced ? pacedMs : fastMs);
}
