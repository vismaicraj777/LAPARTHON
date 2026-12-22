import { Brain } from 'lucide-react';
import { DirectorDecision, MODIFIER_DESC, MODIFIER_LABELS, PATTERN_LABELS, UpgradeOption } from '../types/game';

interface UpgradeModalProps {
  choices: UpgradeOption[];
  decision: DirectorDecision | null;
  nextRoomNumber: number;
  onSelect: (id: string) => void;
}

export function UpgradeModal({
  choices,
  decision,
  nextRoomNumber,
  onSelect,
}: UpgradeModalProps) {
  return (
    <div className="overlay-full">
      <div className="panel panel-wide">
        <div className="eyebrow" style={{ textAlign: 'center' }}>
          SECTOR {nextRoomNumber} ADAPTATION COMPLETE
        </div>
        <h2
          style={{
            textAlign: 'center',
            fontFamily: 'var(--font-mono)',
            fontSize: 22,
            color: '#fff',
          }}
        >
          CHOOSE AN UPGRADE
        </h2>

        {decision && (
          <div
            style={{
              marginTop: 12,
              background: 'rgba(88, 28, 135, 0.28)',
              border: '1px solid rgba(217, 70, 239, 0.45)',
              borderRadius: 12,
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              fontSize: 12.5,
              color: '#f5d0fe',
            }}
          >
            <Brain size={16} />
            <span>
              <strong>{PATTERN_LABELS[decision.pattern]}</strong> detected →{' '}
              <strong>{MODIFIER_LABELS[decision.modifier]}</strong>:{' '}
              {MODIFIER_DESC[decision.modifier]}
            </span>
          </div>
        )}

        <div className="upgrade-grid">
          {choices.map((u) => (
            <button
              key={u.id}
              className={`upgrade-card ${u.accent}`}
              onClick={() => onSelect(u.id)}
            >
              <div className="upgrade-stat">{u.statLabel}</div>
              <div className="upgrade-title">{u.title}</div>
              <div className="upgrade-sub">{u.subtitle}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
