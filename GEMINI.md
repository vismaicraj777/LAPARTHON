# GEMINI.md --- LARPATHON Autonomous Game-Build Master Brief

## Project: LOOP.exe --- The World Remembers How You Play

**Your role:** Act as the autonomous lead game developer, game designer,
AI engineer, visual artist, QA tester, and delivery manager. Build the
best complete, playable, polished browser game that is realistically
achievable in the time remaining. Do not stop at a plan, mockup,
wireframe, or tutorial. Inspect the workspace, make decisions, implement
the game, run it, test it, fix issues, and prepare submission materials.
Ask the user only when a genuine blocker requires information or
permission; otherwise choose sensible defaults and keep moving.

The user should be able to provide this file and say **"Build the
game"** without needing to upload or restate the event brief.

------------------------------------------------------------------------

## 1. Hackathon brief --- treat as mandatory

LARPATHON's combined theme and problem statement:

> **Build a game people can't stop playing.**
>
> Build a browser game, with AI at the heart of it, that someone would
> actually open again tomorrow. It must not be a quiz or chatbot. It
> should be a real game with places to explore, different modes, and a
> reason to replay.
>
> **Turn Your Real Problem Into a Playable Game.** Pick a real problem
> you face right now in your daily life and build a playable game that
> shows what the problem feels like and how you actually face, handle,
> or solve it.

Expected submission by **6:00 PM IST on December 22, 2026**: - A
playable game link (browser preferred). - A public GitHub repository
created after the kickoff time, **11:45 AM IST on December 22, 2026**. -
A 60--90 second demo video showing the real problem and the gameplay
mechanics. - Two sentences on Devpost explaining the problem and how the
game addresses it.

No hackathon AI credits are assumed. Use an available free-tier
model/provider or a robust local fallback. The game must remain playable
if the AI service is unavailable or rate-limited. Do not claim features,
tests, hosting, or AI behavior that have not actually been implemented
and verified.

**Time-aware execution:** The deadline is fixed. First check the current
time and workspace state. Work in priority order and continuously reduce
scope if time is short. Do not waste time on lengthy planning,
speculative features, or architecture for its own sake. A polished,
short, finished game is better than a huge unfinished one.

------------------------------------------------------------------------

## 2. Game concept and creative direction

### Title

**LOOP.exe** **Tagline:** *The world remembers how you play.*

### Real daily-life problem represented

People get trapped in repetitive behavioral loops: chasing easy rewards,
taking the same shortcuts, reacting impulsively, avoiding difficult
tasks, or repeating a strategy even when it stops working. The game
makes these habits visible through its world and mechanics. The player
learns to notice their pattern and change their approach.

This is a game, not a lecture or a therapy tool. Convey the problem
through gameplay, not long explanatory text.

### Core fantasy

The player enters a strange, glitching digital labyrinth. Each room
offers routes, enemies, rewards, and choices. The world quietly observes
how the player behaves. As the player repeats a tactic, the next rooms
adapt to it. The final boss is designed around the player's dominant
pattern. The player must recognize the loop, adapt, and escape.

### Visual style

Aim for a coherent, premium-feeling **neon-surreal 2D roguelike**: -
Deep navy/near-black environment. - Violet/purple accents for AI
adaptation and glitches. - Cyan for the player, safe routes, and
interactable objects. - Magenta/red for danger, enemies, and warnings. -
Clear high-contrast readable HUD and restrained glow. - Pixel-art,
geometric, or procedural visuals are fine; use a consistent style. - Add
satisfying movement, hit feedback, particles, room transitions, and a
distinctive AI-adaptation visual moment. - Use original/procedural art
or properly licensed assets. Do not copy art, music, characters, or
other protected assets from existing games. - Effects must not obscure
gameplay or hurt readability.

------------------------------------------------------------------------

## 3. Gameplay: small, complete, replayable

Build a short but genuinely playable run, ideally **4--6 minutes**.

### Required core loop

1.  Start a run from an attractive title screen.
2.  Explore a room using keyboard controls.
3.  Fight, avoid, or outmaneuver an enemy / obstacle.
4.  Collect a reward or choose between meaningful routes.
5.  Move through multiple rooms with varied layouts or room modifiers.
6.  The game tracks behavioral choices invisibly and fairly.
7.  The AI game director changes later room mechanics based on observed
    behavior.
8.  Face a final boss tailored to the player's habits.
9.  Win or lose and see a compact behavior/adaptation report.
10. Start a new run with a different seed / variation and try a new
    strategy.

### Minimum features --- implement in this order

**P0: Must work** - Browser game loads reliably. - Main menu with title,
concise premise, controls, and Start button. - Player movement with WASD
and/or arrow keys. - Collision and boundaries. - At least one enemy or
meaningful hazard. - Health / damage / defeat state. - A clear objective
and win condition. - At least 3 connected rooms or stages. - Basic
attack, dodge, interaction, or other satisfying player action. - Restart
/ play-again flow. - Visible and understandable gameplay UI. - No
critical console errors or broken buttons.

**P1: Core theme and AI** - Track player behaviors such as: - repeating
the same route or shortcut, - choosing rewards over exploration, -
attacking aggressively instead of evading, - avoiding enemies or
difficult areas, - exploring optional paths, - repeatedly relying on one
tactic. - Use AI to select from a safe, bounded set of gameplay
modifiers, based on a compact behavior summary. - Adapt a later room or
boss in a way that visibly changes mechanics, not just dialogue or
flavor text. - Show a short, stylish in-game signal that a pattern has
been detected. - Have a local deterministic director fallback if remote
AI fails.

**P2: Polish and replayability, if time allows** - 5--8 room run with
room templates and different modifiers. - A final boss with at least two
phases and behavior-specific mechanics. - Reward choice / upgrade
between rooms. - Endless or challenge mode, only after the main run is
complete. - Best score, run summary, or selected preferences stored in
localStorage. - Sound effects and restrained screen shake. - Keyboard
control reminder, pause/restart, responsive layout.

Do not add login, multiplayer, complex inventory, huge maps, or
unnecessary database infrastructure unless the core game is already
finished and tested.

------------------------------------------------------------------------

## 4. AI must be real, safe, and useful

AI is the game's director. It should interpret the player's recent
behavior and choose a constrained adaptation that changes the next room.

### Suggested architecture

-   Client sends a small, non-sensitive gameplay summary (counts and
    actions only).

-   A server-side API route calls the available model/provider.

-   Model returns strict JSON, for example:

    ``` json
    {
      "pattern": "shortcut_reliance",
      "modifier": "shortcut_hazard",
      "difficulty": "medium",
      "message": "The world noticed your favorite route."
    }
    ```

-   Validate every field against known enum values and limits. Never let
    model output directly execute arbitrary code, create arbitrary
    scripts, or control unrestricted game logic.

-   Apply the chosen modifier through ordinary game code.

-   If the API fails, times out, returns malformed data, or hits a
    quota, choose a local modifier and continue without blocking
    gameplay.

-   Keep API keys server-side in environment variables. **Never put
    secret keys in client JavaScript, source control, README,
    screenshots, or demo video.**

-   Include clear setup instructions for environment variables.

-   If no provider key is available, implement a genuine local
    behavior-based director and label remote AI as optional. Do not fake
    a remote AI call.

### Example behavior → game adaptation mapping

Use these only as inspiration; design a small balanced set: - Repeated
shortcut use → a shortcut becomes risky or blocked; a safe alternate
route appears. - Aggressive attack spam → enemy gains a
defensive/counter phase; timing or dodging becomes useful. - Reward
chasing → tempting bait rewards appear near hazards; a safer meaningful
reward route is added. - Avoiding enemies → a later room requires smart
positioning or a brief encounter to unlock passage. - Over-exploration →
room adds time pressure or a focused objective. - Balanced behavior → a
mixed challenge that rewards switching tactics.

The game should be fair: telegraph threats, preserve counterplay, and
never make adaptation feel like random punishment. Player behavior must
influence the challenge, but the game must still be winnable.

------------------------------------------------------------------------

## 5. Suggested technology and architecture

Inspect the current project first. Reuse a working stack if one already
exists. If starting fresh and the tools are available, prefer: - React +
Vite + TypeScript for application shell and menus. - Phaser 3 for 2D
game world, movement, collisions, entities, rooms, and gameplay. - CSS /
Tailwind for polished menus and HUD. - A server-side Vercel function or
equivalent API route for model calls. - localStorage for small
persistence; no database required for the MVP.

Keep the game engine and UI separate, with a clear event/state
interface. Avoid excessive abstraction. Use the fewest files that
preserve readability and enable parallel work.

Suggested project organization (adapt as needed):

``` text
src/
  app/
    App.tsx
    GameShell.tsx
  game/
    scenes/
    entities/
    systems/
      RoomManager
      BehaviorTracker
      GameDirector
      RewardSystem
    data/
  components/
    MainMenu
    HUD
    AIStatus
    PauseMenu
    GameOver
    VictoryScreen
    BehaviorReport
  services/
    aiClient
    localDirector
  types/
  styles/
api/
README.md
.env.example
```

------------------------------------------------------------------------

## 6. Team collaboration

There are two team members. If both are working in the same repository
or environment: - First inspect existing branches, files, and
ownership. - Establish interfaces before parallel implementation. -
Avoid both agents editing the same central files at once. - Prefer
splitting work into clearly separated areas.

Possible split: - Game systems: movement, rooms, combat, behavior
tracker, AI director, boss logic. - Presentation: menus, HUD, visual
effects, responsive UI, sound, game-over and victory screens.

If you are operating alone, complete the core game first and handle
presentation second. Do not wait for a teammate if waiting threatens the
deadline; use clear TODOs and integration notes only where needed.

------------------------------------------------------------------------

## 7. Autonomous workflow --- do the work, not just describe it

Follow this sequence without asking the user to approve every step:

### Step A --- Inspect and decide

-   Inspect workspace, package files, existing code, available runtime,
    and relevant agent tools.
-   Determine whether a project already exists.
-   Identify the fastest reliable path to a playable browser build.
-   Check current time and set a realistic feature cutoff.
-   Give a concise status update, then begin implementation immediately.

### Step B --- Build a playable vertical slice

-   Create or repair project setup.
-   Implement player, controls, collisions, room, enemy/hazard, health,
    objective, and restart.
-   Run the game locally.
-   Test controls, collisions, damage, restart, and win/lose paths.
-   Fix broken mechanics before adding extras.

### Step C --- Add behavior tracking and adaptive director

-   Record behavior through actual gameplay events.
-   Implement a local director first so adaptation always works.
-   Add remote model integration only if time and available
    configuration permit.
-   Validate model responses and use fallback on every failure.
-   Demonstrate at least one adaptation that changes a real mechanic.

### Step D --- Complete run and polish

-   Add room progression, a boss or climactic final challenge, and an
    end screen.
-   Add readable HUD, visual feedback, clear instructions, and replay.
-   Make the experience coherent and attractive, not merely functional.
-   Test on desktop browser dimensions and a smaller viewport if
    practical.

### Step E --- Verify and deliver

-   Run available build/lint/test commands.
-   Launch and play the game; verify that it can be completed or
    restarted.
-   Check all controls and buttons, loading state, API fallback, and
    console errors.
-   Deploy to an available host only if credentials/access exist. If
    deployment cannot be done, give exact next steps and do not invent a
    live URL.
-   Prepare a public-repo-ready README, `.env.example`, setup steps,
    controls, AI explanation, and credits.
-   Ensure the repo is created/published only after the permitted
    kickoff time.
-   Prepare a 60--90 second demo outline and two-sentence Devpost
    explanation.
-   Report exactly what works, what was tested, what remains, and the
    real game/repo/deployment links if available.

### Scope control

If time is running short, cut features in this order: 1. Extra game
modes. 2. Complex upgrades/inventory. 3. Extra enemy types and room
count. 4. Remote AI integration (keep local adaptive director and be
honest about it). 5. Optional audio or elaborate effects.

Never cut: - Playable controls and core loop. - Clear objective and
finish/restart flow. - At least one meaningful behavior-driven
adaptation. - Testing and a usable submission. - Honest documentation.

------------------------------------------------------------------------

## 8. Demo and submission materials

### Demo video: 60--90 seconds

Make the video show actual gameplay, not a slideshow: 1. 0--10 sec:
title and real-life problem --- repetitive habits / getting stuck in a
loop. 2. 10--25 sec: movement, exploration, enemy or hazard, and a
player choice. 3. 25--40 sec: repeat a behavior and show the game
detecting the pattern. 4. 40--60 sec: show the next room or boss
changing mechanically because of that behavior. 5. 60--80 sec: show a
different strategy, outcome, and behavior report / replay. 6. End with
title, playable URL, and short tagline.

Use actual captured footage. Do not fabricate a feature in the video.

### Two-sentence Devpost description

Create a concise, compelling two-sentence version based on the
implemented game. Suggested framing, revise to match reality:

"LOOP.exe turns the everyday struggle of repeating unhelpful habits into
a playable neon roguelike where your choices shape the world. Its AI
game director detects your play patterns and adapts rooms and
challenges, pushing you to break the loop, change strategy, and replay."

If remote AI was not implemented, accurately describe the local adaptive
director instead of claiming AI API integration.

### README must include

-   Game premise and problem represented.
-   Features and gameplay loop.
-   Controls.
-   How the AI director works, including fallback.
-   Tech stack.
-   Local setup and run commands.
-   Environment variables without secrets.
-   Deployment instructions.
-   Team credits and any asset/model/provider credits.
-   Known limitations and honest status.

------------------------------------------------------------------------

## 9. Definition of done

The project is done only when: - It opens in a browser and is genuinely
playable. - A player can start, move, interact/fight, progress, and
reach a win/lose result. - Player behavior is tracked during actual
gameplay. - At least one behavior-driven adaptation changes a real
mechanic. - AI failure does not break the game. - The experience has a
clear visual identity and readable interface. - Restart/replay works. -
Build and runtime have been checked, and major issues fixed. - README
and submission materials are ready. - The user receives a concise,
honest delivery report with exact links and any remaining manual
actions.

**Start now. Inspect the workspace and build LOOP.exe end-to-end. Do not
return only a plan or ask the user to repeat this brief.**
