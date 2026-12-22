import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export function PauseMenu({ onResume, onRestart, onMenu }: PauseMenuProps) {
  return (
    <div className="overlay-full">
      <div className="panel" style={{ maxWidth: 380, textAlign: 'center' }}>
        <div className="eyebrow">SIMULATION HALTED</div>
        <h2
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 28,
            color: '#fff',
            marginBottom: 20,
          }}
        >
          PAUSED
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary" onClick={onResume}>
            <Play size={15} fill="currentColor" />
            RESUME
          </button>
          <button className="btn-secondary" onClick={onRestart}>
            <RotateCcw size={15} />
            RESTART RUN
          </button>
          <button className="btn-secondary" onClick={onMenu}>
            <Home size={15} />
            TITLE SCREEN
          </button>
        </div>
      </div>
    </div>
  );
}
