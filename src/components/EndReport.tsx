import { Home, RotateCcw, Trophy } from 'lucide-react';
import { MODIFIER_LABELS, PATTERN_LABELS, RunSummary } from '../types/game';

interface EndReportProps {
  summary: RunSummary;
  onReplay: () => void;
  onMenu: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function EndReport({ summary, onReplay, onMenu }: EndReportProps) {
  const habits = [
    { label: 'Shortcuts', value: summary.habits.shortcuts },
    { label: 'Aggression', value: summary.habits.aggression },
    { label: 'Greed', value: summary.habits.greed },
    { label: 'Avoidance', value: summary.habits.avoidance },
    { label: 'Exploration', value: summary.habits.exploration },
  ];

  return (
    <div className="overlay-full">
      <div className="panel panel-wide">
        <div style={{ textAlign: 'center' }}>
          <div className="eyebrow">
            {summary.victory ? 'CORE BREACHED · LOOP BROKEN' : 'SIGNAL LOST · LOOP RECURSED'}
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 32,
              color: summary.victory ? '#22d3ee' : '#fb7185',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            {summary.victory && <Trophy size={28} />}
            {summary.victory ? 'ESCAPED' : 'TERMINATED'}
          </h2>
          {summary.isNewBest && (
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                color: '#fcd34d',
                marginTop: 4,
              }}
            >
              ★ NEW BEST SCORE
            </div>
          )}
        </div>

        <div className="stat-row">
          <div className="stat-tile">
            <div className="k">Score</div>
            <div className="v">{summary.score}</div>
          </div>
          <div className="stat-tile">
            <div className="k">Time</div>
            <div className="v">{formatTime(summary.elapsedSec)}</div>
          </div>
          <div className="stat-tile">
            <div className="k">Sectors</div>
            <div className="v">
              {summary.roomsCleared}/{summary.totalRooms}
            </div>
          </div>
          <div className="stat-tile">
            <div className="k">Eliminated</div>
            <div className="v">{summary.enemiesKilled}</div>
          </div>
        </div>

        <div
          style={{
            background: 'rgba(88, 28, 135, 0.25)',
            border: '1px solid rgba(192, 132, 252, 0.42)',
            borderRadius: 10,
            padding: '9px 14px',
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            color: '#f0abfc',
            marginBottom: 12,
            textAlign: 'center',
          }}
        >
          DOMINANT PATTERN: <strong>{PATTERN_LABELS[summary.dominantPattern]}</strong>
        </div>

        <div className="habit-bars">
          {habits.map((h) => (
            <div key={h.label} className="habit-item">
              <span style={{ color: '#cbd5e1' }}>{h.label}</span>
              <div className="habit-track">
                <div className="habit-fill" style={{ width: `${h.value}%` }} />
              </div>
              <span style={{ color: '#94a3b8', textAlign: 'right' }}>{h.value}%</span>
            </div>
          ))}
        </div>

        {summary.adaptationLog.length > 0 && (
          <div className="log-list">
            {summary.adaptationLog.map((entry, idx) => (
              <div key={idx} className="log-item">
                <strong>S{entry.roomNumber} [{MODIFIER_LABELS[entry.modifier]}]</strong>{' '}
                {entry.message}
              </div>
            ))}
          </div>
        )}

        <div className="btn-row">
          <button className="btn-primary" onClick={onReplay} style={{ flex: 2 }}>
            <RotateCcw size={15} />
            PLAY AGAIN (NEW SEED)
          </button>
          <button className="btn-secondary" onClick={onMenu} style={{ flex: 1 }}>
            <Home size={15} />
            TITLE
          </button>
        </div>
      </div>
    </div>
  );
}
