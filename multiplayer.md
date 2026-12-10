# Chromatic Dash — Multiplayer Design

> **Pattern:** 4. Seeded Race (Parallel Event-Driven)  
> **Players:** 2–8 (server cap 16)  
> **Server Primitives Used:** Monotonic `seq`, Ring Buffer (`?since=seq`), Atomic `claimKey` (`turnMode: false`)  
> **Hosting / Origin:** `https://games.cognotik.com/games/chromatic-dash/` (same-origin `/api/mp/*` & `/ws/mp/*`)

---

## 1. Concept & Player Experience

Friends join a shared link and race head-to-head on the exact same rhythm obstacle course—either in **Signature** (Cube, Ship, Ball, Wave, gravity flips) or **Classic** (pure Cube) ruleset. After a synchronized 3-2-1 countdown, everyone dashes simultaneously at full local 120 Hz responsiveness with instant 0.62s crash respawns and zero input lag.

Along the top in-canvas progress bar (`CEILING_Y = 56px`), each rival appears as a color-coded marker gliding toward 100% in real time, flashing briefly when someone shatters on a spike or snags a Prism Coin. You feel the tension of seeing a friend's marker stall at 78% while you surge past them into the finish beam.

**Explicitly NOT synced:**

- 60 Hz / 120 Hz player `(x, y, vy, rotation)` physics states or jump/hold inputs.
- Particles, screen shake (`EffectsManager`), Tartlet Web Audio synthesis, or local `lockTheme` / Spectrum palette preferences.
- Practice Mode checkpoints (disabled in multiplayer rooms to keep runs fair).

---

## 2. Codebase Readiness Audit

| Area                    | Current Implementation (`games/chromatic-dash/`)                                                                                                                                                    | Readiness & Gaps                                                                                                                                                                                                          |
| :---------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Core Loop & Physics** | `src/engine/loop.js` (`GameLoop`, fixed `1/120s`), `src/engine/physics.js` (`stepPhysics`), `src/game/state.js` (`GameState`)                                                                       | **Ready.** `stepPhysics` is pure and deterministic, emitting discrete `events` (`portalHit`, `coinCollected`, `died`).                                                                                                    |
| **Levels & Modes**      | `src/game/levels.js` (`LEVELS[0..5]`, `instantiateLevel(levelId, { classic })`, `adaptObjectsForClassic`)                                                                                           | **Ready.** 6 hand-crafted courses + Signature/Classic toggle. Zero procedural layout variance.                                                                                                                            |
| **URL Settings**        | `src/urlSettings.js` (`createUrlSettings`), `src/main.js:52-86` (`level`, `classic`, `practice`, `lockTheme`, `?mode=classic`)                                                                      | **1 small bug:** `shouldAutostart()` (`src/main.js:85`) returns `true` when `params.has('room')`, which would start Level 1 immediately before `applyRoomConfig()` arrives. Must be gated when multiplayer SDK is active. |
| **RNG / Seeding**       | Zero `Math.random()` in `levels.js`, `physics.js`, or `state.js`. Only cosmetic calls in `renderer.js:39` (shake), `effects.js:42-66` (particles), and `chromaticGraph.js:238` (`_pickNextVertex`). | **Gameplay is already 100% deterministic.** Optional: seed `ChromaticGraph._pickNextVertex` with `room.seed` for matching portal color drifts.                                                                            |
| **Local 2P / AI**       | None. Single `this.player` in `GameState`.                                                                                                                                                          | **Clean slate.** Rival progress needs only a lightweight `Map<uid, RivalState>` in the MP adapter.                                                                                                                        |
| **CSP & Game Bar**      | `index.html:6-9` enforces `connect-src 'self'`; `<script src="/js/game-bar.js" defer>` already wired; `style.css` uses `--cognotik-safe-left` and `--cognotik-bar-height`.                          | **Zero CSP changes needed.** Same-origin `/api/mp/*` and `/ws/mp/*` pass `connect-src 'self'` directly.                                                                                                                   |

---

## 3. Multiplayer Modes & Rules

| Mode ID    | Label              | Players | Rules & Win Condition                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :--------- | :----------------- | :------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `race`     | **Sprint to 100%** | 2–8     | Host picks `level` (1–6) and `classic` (`false`/`true`), then clicks **Start Race**. After a 3s countdown (`race:start`), players race with unlimited instant respawns (`practiceMode` forced `false`). First player to cross `endX` (`phase === 'levelClear'`) claims 1st place; remaining players have a 45s grace window to finish. Rankings sort by server `seq` of `player:finish` (tiebreak: `elapsedMs`, then `coins`, then fewer `attempts`). |
| `gauntlet` | **Timed Gauntlet** | 2–8     | Built for Hard–Demon stages (Levels 3–6) where 100% clears are tough. Fixed timer (`durationSec`: 90 / 120 / 180s) starts on `race:start`. Players make repeated attempts; each player's score is their **peak progress %** reached before time expires (or `100%` + fastest `elapsedMs` if cleared early), tiebroken by max `coins` on that peak run and fewest `attempts`.                                                                          |

**Host Controls:** Only the room host (`hostId`) can change `level`, `classic`, or `durationSec` in the pre-race overlay and emit `race:start` / `race:rematch`. Pausing (`P`/`Esc`) or tab-hiding (`visibilitychange`) locally pauses only that player's canvas without freezing rivals.

---

## 4. Room Settings, Determinism & URL Format

### `getSettings()` Schema

```js
{
  level: 1,          // int 1..6 (LEVELS index)
  classic: false,    // boolean (Signature vs Classic Cube ruleset)
  durationSec: 120,  // int 60..300 (used only when mode === 'gauntlet')
}
```

### How `seed` Ensures Fairness

- **Course geometry & physics:** Every client calls `instantiateLevel(settings.level, { classic: settings.classic })` and runs identical `1/120s` fixed-timestep physics (`BASE_SPEED = 410`, `TILE = 56`, identical spike/saw/orb hitboxes).
- **Seed usage:** `room.seed` (server-generated `u64`) is passed into a tiny Mulberry32 PRNG to deterministically assign each player's rival marker color slot and (optionally) seed `ChromaticGraph._pickNextVertex()` so non-locked players experience the same palette progression on portal hits.
- **Practice & Best isolation:** In multiplayer rooms, `game.setPracticeMode(false)` is locked and `#btn-practice` is disabled. Local `localStorage` best percentages (`chromatic-dash-best-v1`) may still update on legitimate runs.

### Example Share URL

```text
https://games.cognotik.com/games/chromatic-dash/?level=4&classic=0&room=k4x9m2-7p2q8r
```

`src/urlSettings.js` already preserves unknown query params (`?room=`, `?theme=`, `?mute=`) via `URLSearchParams` without clobbering them on `write()`.

---

## 5. Event Bus Protocol

All events travel inside the standard server envelope `{ seq, ts, senderId, type, targetId, claimKey, payload }`. `turnMode` is `false`.

| Event `type`    | Direction     | `claimKey`             | Payload JSON                                                                            | Rate / Trigger                                                |
| :-------------- | :------------ | :--------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| `race:config`   | Host → Room   | —                      | `{ "level": 4, "classic": false, "durationSec": 120 }`                                  | On host setting change in lobby                               |
| `race:start`    | Host → Room   | `start:<round>`        | `{ "round": 1, "countdownMs": 3000, "level": 4, "classic": false, "durationSec": 120 }` | Once per round (dedupes double-click)                         |
| `progress:pct`  | Player → Room | —                      | `{ "round": 1, "pct": 42, "bestPct": 67, "attempts": 3, "coins": 1, "mode": "ship" }`   | **1 Hz** throttled while `playing`, plus on attempt start     |
| `player:crash`  | Player → Room | —                      | `{ "round": 1, "pct": 54, "attempts": 4 }`                                              | Discrete on `events.died` (≤ 1.6 Hz due to 0.62s death timer) |
| `player:coin`   | Player → Room | —                      | `{ "round": 1, "coins": 2, "pct": 61 }`                                                 | Max 3 per attempt                                             |
| `player:finish` | Player → Room | `finish:<round>:<uid>` | `{ "round": 1, "elapsedMs": 48210, "attempts": 2, "coins": 3 }`                         | Once per player per round (atomic dedupe)                     |
| `race:rematch`  | Host → Room   | `rematch:<round>`      | `{ "round": 2 }`                                                                        | Once when host returns room to lobby/next round               |

**Rate Budget:** Worst-case per player is ~2.5 events/sec (`1 Hz` progress + occasional crash/coin), well below the server's 10 events/sec sustained / 25 burst limit. Payloads are < 120 bytes (cap: 4 KB).

**Reconnect & `?since=seq` Replay:**

- The shared SDK reconnects with `/ws/mp/rooms/:roomId?since=<lastSeq>` and replays missed events from the server's 500-event ring buffer.
- On replay, the adapter reduces `race:config`, latest `race:start`, latest `progress:pct` per `senderId`, and all `player:finish` events to reconstruct the exact leaderboard and active `round`.
- If a player reloads mid-race, they resume at 0% on the active `round` with their prior `bestPct` restored from replayed events; if the round already finished, they land directly on the podium overlay.

---

## 6. Client Integration Plan

### Files to Add / Modify

1. **Add `games/chromatic-dash/src/multiplayerAdapter.js`** (~110 lines): Registers with `window.CognotikMultiplayer`, manages `rivals` map, round countdown, 1 Hz `progress:pct` throttle, and finish/gauntlet timer.
2. **Modify `games/chromatic-dash/src/main.js`**:
   - Update `shouldAutostart()` to NOT autostart when `params.has('room')` (let `applyRoomConfig` hold the game in lobby until `race:start`).
   - Instantiate `createMultiplayerAdapter({ game, renderer, urlSettings, syncOverlay })` when `window.CognotikMultiplayer` is present (or on `cognotik:mp-ready`).
   - Emit `progress:pct` from the existing `updateHud` / `GameLoop` cadence and hook `game.onStateChange` for `dying` / `levelClear`.
3. **Modify `games/chromatic-dash/src/render/renderer.js`**:
   - Extend `_drawProgressBar(ctx, game, cg, rivals)` to draw 8px rival diamonds/markers along the existing 460px progress bar (with initials tooltip on the leader) using `cg.getSlotColor(rival.slotIndex)` so contrast stays WCAG-safe across all 11 ThemeCAD themes.
4. **Modify `games/chromatic-dash/style.css` & `index.html`**:
   - Add a compact `.mp-standings` list inside `#game-overlay` (lobby + podium) and a slim `.mp-hud-strip` inside `.rule-strip` (showing countdown / Gauntlet clock and live rank, e.g. `#2 / 4`). Uses existing `--color-surface-1`, `--color-border`, `--color-brand`, and `--color-text` tokens; stays clear of `<cognotik-game-bar>` top-left safe area.

### Registration Sketch (`src/multiplayerAdapter.js`)

```js
export function initMultiplayer({ game, renderer, onLobbyChange }) {
  if (!window.CognotikMultiplayer) return null;

  const mp = {
    active: false,
    mode: 'race',
    round: 0,
    hostId: null,
    rivals: new Map(),
    lastSend: 0,
  };

  window.CognotikMultiplayer.registerGame({
    gameId: 'chromatic-dash',
    modes: [
      { id: 'race', label: 'Sprint to 100%', minPlayers: 2, maxPlayers: 8 },
      { id: 'gauntlet', label: 'Timed Gauntlet', minPlayers: 2, maxPlayers: 8 },
    ],
    getSettings: () => ({
      level: game.levelId,
      classic: game.classicMode,
      durationSec: mp.durationSec ?? 120,
    }),
    applyRoomConfig: ({ settings, seed, mode, hostId }) => {
      mp.active = true;
      mp.mode = mode;
      mp.hostId = hostId;
      mp.durationSec = settings.durationSec ?? 120;
      game.setPracticeMode(false);
      game.setClassicMode(Boolean(settings.classic), { nextPhase: 'title' });
      game.loadLevel(settings.level || 1, 'title');
      onLobbyChange(mp);
    },
    onPresence: (players, { hostId }) => {
      mp.hostId = hostId;
      for (const p of players) {
        if (!mp.rivals.has(p.uid)) {
          mp.rivals.set(p.uid, {
            name: p.name,
            pct: 0,
            bestPct: 0,
            attempts: 1,
            coins: 0,
            finishedAt: null,
            slot: mp.rivals.size,
          });
        }
      }
      renderer.setRivals(mp.rivals);
      onLobbyChange(mp);
    },
    onEvent: (ev) => {
      if (ev.type === 'race:config') {
        game.setClassicMode(Boolean(ev.payload.classic), { nextPhase: 'title' });
        game.loadLevel(ev.payload.level, 'title');
      } else if (ev.type === 'race:start') {
        mp.round = ev.payload.round;
        startCountdownAndLaunch(game, ev.payload);
      } else if (ev.type === 'progress:pct' && ev.payload.round === mp.round) {
        Object.assign(mp.rivals.get(ev.senderId) || {}, ev.payload);
      } else if (ev.type === 'player:finish' && ev.payload.round === mp.round) {
        const r = mp.rivals.get(ev.senderId);
        if (r) Object.assign(r, { pct: 100, bestPct: 100, finishedSeq: ev.seq, ...ev.payload });
        onLobbyChange(mp);
      }
    },
  });

  return mp;
}
```

---

## 7. Edge Cases & Verification

- **Mid-race disconnects:** Rival stays on the standings list marked offline (`dimmed` marker at their last `bestPct`) so their score isn't lost; reconnecting tab replays `?since=seq` and resumes live updates.
- **Simultaneous finishes:** Server stamps monotonic `seq` on every `player:finish` and enforces `claimKey: "finish:<round>:<uid>"`, preventing duplicate finish events from a reconnecting client and guaranteeing deterministic podium ordering.
- **Host leaves:** If `<cognotik-game-bar>` / server promotes a new `hostId` via `onPresence`, lobby controls unlock for the new host; if the room expires after 900s idle, the client shows a non-destructive "Room Closed — Continue Solo" button.
- **Practice / Pause abuse:** `practiceMode` is forced `false` and `Z`/`X` checkpoints are no-ops while `mp.active` is `true`. Local `pause()` freezes only the local runner, never the Gauntlet clock or rivals.
- **Single-player offline isolation:** Without `?room=` (and without opening the Multiplayer menu), `js/multiplayer.js` is never loaded; `initMultiplayer` is a no-op and Chromatic Dash runs 100% offline with zero network requests.

### 2-Player Playwright E2E Test Plan (`tests/multiplayer.spec.js`)

1. **Setup:** Launch two isolated browser contexts (`hostPage`, `guestPage`) against local static server + local Rust relay (or mock WS relay route on `/ws/mp/*`).
2. **Room Join & Sync:** Host opens `/?level=2&classic=1`, creates room via SDK, and Guest navigates to the generated `?level=2&classic=1&room=<tag>-<code>` URL. Assert Guest does **not** autostart (`#game-overlay` visible), `game.levelId === 2`, `game.classicMode === true`, and `game.practiceMode === false`.
3. **Synchronized Start & Progress:** Host emits `race:start` (`countdownMs: 200`). Advance Host via `window.__chromaticDash.game` to ~50% progress; assert Guest's `renderer` rival map receives `progress:pct` with `pct >= 45` within 1.5s.
4. **Finish & Atomic Dedupe:** Teleport Host past `game.endX`, then Guest past `game.endX`. Assert both clients display identical podium order (`Host #1`, `Guest #2`) and that a duplicate `player:finish` with the same `claimKey` is ignored.
5. **Reconnect Replay:** Reload `guestPage` with the same `?room=` URL; assert `?since=seq` replay restores the podium state with zero console/page/CSP errors.
