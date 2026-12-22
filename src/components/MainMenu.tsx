import { Play } from 'lucide-react';
import { BestStats, GameMode } from '../types/game';

interface MainMenuProps {
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  bestStats: BestStats;
}

export function MainMenu({ mode, onSelectMode, onStart, bestStats }: MainMenuProps) {
  return (
    <div className="overlay-full">
      <div className="panel">
        <div className="menu-title-wrap">
          <div className="eyebrow">ADAPTIVE NEON ROGUELIKE</div>
          <h1 className="hero-title">
            LOOP<span>.exe</span>
          </h1>
          <p className="hero-tagline">The world remembers how you play.</p>
          <p className="hero-premise">
            Every shortcut, rush, or habit leaves a trace. As you dive through six digital
            sectors, the labyrinth adapts to mirror your patterns. Notice your loop, change
            your approach, and escape.
          </p>
        </div>

        <div className="mode-row">
          <button
            className={`mode-pill ${mode === 'standard' ? 'active-standard' : ''}`}
            onClick={() => onSelectMode('standard')}
          >
            STANDARD
          </button>
          <button
            className={`mode-pill ${mode === 'overclock' ? 'active-overclock' : ''}`}
            onClick={() => onSelectMode('overclock')}
          >
            OVERCLOCK (4 HP · FAST)
          </button>
        </div>

        <button className="btn-primary" onClick={onStart}>
          <Play size={16} fill="currentColor" />
          PLAY RUN
        </button>

        <div className="controls-grid">
          <div className="control-chip">
            <kbd>WASD / ARROWS</kbd>
            <span>Move</span>
          </div>
          <div className="control-chip">
            <kbd>CLICK / SPACE</kbd>
            <span>Energy Pulse</span>
          </div>
          <div className="control-chip">
            <kbd>SHIFT / R-CLICK</kbd>
            <span>Phase Dash</span>
          </div>
        </div>

        {bestStats.runsPlayed > 0 && (
          <div className="best-bar">
            <span>
              BEST: <strong>{bestStats.bestScore}</strong>
            </span>
            <span>
              RUNS: <strong>{bestStats.runsPlayed}</strong>
            </span>
            <span>
              CLEARS: <strong>{bestStats.runsWon}</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
