import { Brain, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { HUDSnapshot, MODIFIER_LABELS } from '../types/game';

interface HUDProps {
  hud: HUDSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function HUD({ hud, onPause, onToggleMute }: HUDProps) {
  return (
    <div className="hud-layer">
      <div className="hud-top">
        {/* Left: Hull + Dash */}
        <div className="hud-box">
          <div>
            <div className="hud-label">HULL</div>
            <div className="hp-pips" style={{ marginTop: 3 }}>
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <div key={i} className={`hp-pip ${i < hud.hp ? 'filled' : ''}`} />
              ))}
            </div>
          </div>
          <div>
            <div className="hud-label">DASH</div>
            <div className="dash-meter" style={{ marginTop: 5 }}>
              <div
                className="dash-fill"
                style={{ width: `${Math.round(hud.dashCharge * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center: Room + Active AI Modifier */}
        <div className="hud-center">
          <div className="room-badge">
            {hud.roomIndex + 1}/{hud.totalRooms} · {hud.roomLabel}
          </div>
          {hud.activeDecision && (
            <div className="modifier-chip">
              <Brain size={12} />
              <span>{MODIFIER_LABELS[hud.activeDecision.modifier]}</span>
              {hud.focusTimerSec !== null && <span>· {hud.focusTimerSec}s</span>}
            </div>
          )}
        </div>

        {/* Right: Score + Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="hud-box" style={{ gap: 16 }}>
            <div>
              <div className="hud-label">SCORE</div>
              <div className="hud-value">{hud.score}</div>
            </div>
            <div>
              <div className="hud-label">TIME</div>
              <div className="hud-value">{formatTime(hud.elapsedSec)}</div>
            </div>
          </div>
          <div className="hud-actions">
            <button
              className="icon-btn"
              onClick={onToggleMute}
              title="Mute / Unmute (M)"
              aria-label="Toggle Audio"
            >
              {hud.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              className="icon-btn"
              onClick={onPause}
              title="Pause (P / Esc)"
              aria-label="Pause Game"
            >
              {hud.phase === 'paused' ? <Play size={16} /> : <Pause size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* Adaptation Glitch Toast */}
      {hud.adaptationFlash && (
        <div className="adaptation-toast">
          <div className="toast-title">
            {hud.adaptationFlash.title}
          </div>
          <div className="toast-sub">{hud.adaptationFlash.subtitle}</div>
        </div>
      )}

      {/* Boss HP Bar */}
      {hud.bossMaxHp > 0 && (
        <div className="boss-bar-wrap">
          <div className="boss-bar-head">
            <span className="boss-name">
              {hud.bossName} · PHASE {hud.bossPhase}
            </span>
            <span style={{ color: '#cbd5e1' }}>
              ADAPTED TO: {hud.bossPatternTag.toUpperCase()}
            </span>
          </div>
          <div className="boss-track">
            <div
              className="boss-fill"
              style={{ width: `${Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="hud-bottom">
        <div>
          {hud.hintText && <div className="hint-pill">{hud.hintText}</div>}
        </div>
        <div className="key-reminder">
          WASD/ARROWS Move · CLICK/SPACE Pulse · SHIFT Dash · P Pause
        </div>
      </div>
    </div>
  );
}
