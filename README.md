# LOOP.exe

**The world remembers how you play.**

A neon-surreal 2D adaptive roguelike built for **LARPATHON** where the digital labyrinth observes your habits and reshapes upcoming sectors — and the final boss — around them.

---

## The Problem It Represents

In everyday life, it is easy to get stuck in repetitive loops: taking the same shortcuts, chasing easy rewards, rushing ahead impulsively, or avoiding friction even when a habit stops working. **LOOP.exe** turns that feeling into playable mechanics. Every choice leaves a signal, the world adapts to counter your dominant pattern, and escaping requires recognizing your habit and changing strategy.

## Gameplay & Features

- **6-Sector Run (`~4–5 minutes`)**: Progress through five procedural neon-surreal sectors into **CORE // MIRROR.exe**.
- **Two Modes**: `STANDARD` (5 HP) and `OVERCLOCK` (4 HP, faster enemies, higher tension).
- **Meaningful Gate Choices**: Every non-boss sector presents two routes — a faster **SHORTCUT** (top) and a safer **DETOUR** (bottom) with a bonus relic.
- **Real Mechanical Adaptations**:
  - **Shortcut Reliance → `HAZARD LANE`**: Electrified pulsing fields and barriers block the shortcut; take the cyan detour.
  - **Impulse Firing → `COUNTER SHELLS`**: Enemies raise violet reflective shields that bounce blind fire back at you.
  - **Reward Chasing → `BAIT ECONOMY`**: Tempting glowing `BONUS?` orbs trigger radial shockwaves around hazard rings.
  - **Conflict Avoidance → `LOCKDOWN`**: Exit portals seal shut until all hostiles in the sector are defeated.
  - **Over-Exploration → `DECAY RING`**: A shrinking violet boundary pulls focus back toward the center.
  - **Adaptive Balance → `MIRROR MIX`**: Dynamic mix of hazards, shields, and bonus shards for flexible play.
- **Two-Phase Adaptive Boss (`MIRROR.exe`)**: Shifts into Phase 2 at 50% HP and weaves your run's dominant pattern into the finale.
- **Upgrades Between Sectors**: Choose from 3 randomized neon upgrades (`OVERLOAD PULSE`, `PHASE CAPACITOR`, `SPLIT VECTOR`, `LIGHT CHASSIS`, `REINFORCED HULL`, `NANO REPAIR`).
- **Behavior & Adaptation Report**: End-of-run breakdown showing your dominant pattern, habit bars (Shortcuts, Aggression, Greed, Avoidance, Exploration), and room-by-room adaptation log.
- **Procedural Audio & Local Persistence**: Synthesized Web Audio SFX (mutable via `M`) and `localStorage` best score/run tracking.

## Controls

| Action | Keys / Input |
| --- | --- |
| Move | `WASD` or `Arrow Keys` |
| Aim & Fire Energy Pulse | `Mouse Aim` + `Left Click` (or `Space` / `J`) |
| Phase Dash (brief i-frames) | `Shift`, `Right Click`, or `K` |
| Pause / Resume | `P` or `Esc` |
| Mute / Unmute Audio | `M` |

## How the Adaptive Director Works

After each sector, `BehaviorTracker` packages a small numeric summary of your gameplay actions (no personal data): shortcut vs. detour entries, shots fired/hit, spam bursts, dashes, rewards vs. bait orbs, enemies defeated/bypassed, corner time, and damage taken.

- **Local Adaptive Director (Default, Always Available)**: Runs deterministically in `src/services/localDirector.ts`. Computes habit scores, detects your dominant pattern, and applies a bounded mechanical modifier to the next room with zero network dependency.
- **Optional Remote AI Director (`api/director.ts`)**: When `VITE_ENABLE_REMOTE_AI=true` and `GEMINI_API_KEY` is configured server-side (for example on Vercel), `src/services/aiClient.ts` sends the compact numeric summary to `/api/director`. Every response field is strictly validated against allowed enums and length limits in both the serverless handler and client sanitizer. If the API is unconfigured, times out (`1.8s`), or returns malformed output, the game falls back instantly to the local director without interrupting play.

> **Honest status:** By default in local dev/static builds, the game runs the genuine local behavior-based adaptive director. Remote Gemini API integration is implemented as an optional serverless route (`api/director.ts`) and requires your own server-side `GEMINI_API_KEY`.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Game Engine**: Custom HTML5 Canvas 2D engine with delta-time loop, circle-rect collision sliding, particles, hitstop, screen shake, and procedural neon-surreal visuals
- **Audio**: Procedural Web Audio synthesizer (`SoundEngine.ts`)
- **AI Route (Optional)**: Vercel/Node serverless handler (`api/director.ts`) using Gemini REST API
- **Persistence**: Browser `localStorage`

## Local Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Typecheck and build for production
npm run build

# 4. Preview production build
npm run preview
```

### Environment Variables (Optional)

Copy `.env.example` to `.env.local` if you want to enable the optional remote AI director on a serverless host (e.g., Vercel):

```env
GEMINI_API_KEY=your_server_side_key_here
GEMINI_MODEL=gemini-2.0-flash
VITE_ENABLE_REMOTE_AI=false
```

Never commit real API keys to source control.

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Framework preset: **Vite** (Build: `npm run build`, Output: `dist`).
4. Optionally add `GEMINI_API_KEY` and `VITE_ENABLE_REMOTE_AI=true` in Vercel Project Environment Variables.
5. Deploy! The `api/director.ts` route is automatically exposed at `/api/director`.

## Devpost Two-Sentence Pitch

> **LOOP.exe** turns the everyday struggle of repeating unhelpful habits into a playable neon roguelike where your choices shape the labyrinth. Its adaptive game director tracks your play patterns and reshapes upcoming rooms and the final boss, pushing you to break the loop, switch strategies, and replay.

## 60–90 Second Demo Video Outline

1. **0–10s**: Title screen (`LOOP.exe` — *The world remembers how you play*) + quick premise of repetitive habits.
2. **10–25s**: Start run, move/dash/shoot in Sector 01, choose the `SHORTCUT` or `DETOUR` gate.
3. **25–40s**: Repeat a habit (e.g., spam fire or take shortcuts) and trigger the glitch adaptation banner.
4. **40–60s**: Show the next sector mechanically changing (counter-shields reflecting shots or electrified hazard lanes).
5. **60–80s**: Highlight `MIRROR.exe` boss fight, adapt strategy, and show the end-of-run Behavior Report + Replay button.
6. **80–90s**: Title card, tagline, and playable link.

## Credits

- Built autonomously with React, TypeScript, Vite, Lucide Icons, and procedural Canvas 2D/Web Audio assets (no copyrighted third-party art or audio).
