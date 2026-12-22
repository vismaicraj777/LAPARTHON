import {
  BehaviorPattern,
  BehaviorSummary,
  DifficultyTier,
  DirectorDecision,
  HabitScores,
  PATTERN_TO_MODIFIER,
  RoomModifier,
} from '../types/game';

const MESSAGES: Record<BehaviorPattern, string[]> = {
  shortcut_reliance: [
    'The world noticed your favorite shortcut.',
    'Easy lanes decay when walked twice.',
    'Path compromised. Look for the longer truth.',
  ],
  attack_spam: [
    'Blind fire meets a mirror shield.',
    'You rush the trigger. The room learned patience.',
    'Echo armor raised. Time your strikes.',
  ],
  reward_chasing: [
    'Every easy spark now hides a trap.',
    'Greed attracts distortion. Choose carefully.',
    'Bait deployed. Not every glow is safe.',
  ],
  enemy_avoidance: [
    'Unfinished threats follow you forward.',
    'Doors stay sealed until you face the room.',
    'No slip-through this sector. Stand and clear.',
  ],
  over_exploration: [
    'The labyrinth grows impatient with wandering.',
    'Signal decaying. Focus on the exit vector.',
    'Outer walls are closing. Move with intent.',
  ],
  balanced_play: [
    'You adapt quickly. The maze mixes its rules.',
    'No single rut detected. Entering Mirror Mix.',
    'Balanced signal. All systems escalating cleanly.',
  ],
};

function clamp01to100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function computeHabitScores(s: BehaviorSummary): HabitScores {
  const totalRoutes = Math.max(1, s.shortcutEntries + s.detourEntries);
  const shortcutRatio = s.shortcutEntries / totalRoutes;
  const shortcuts = clamp01to100(shortcutRatio * 85 + (s.shortcutEntries >= 2 ? 15 : 0));

  const accuracy = s.attacksFired > 0 ? s.attacksHit / s.attacksFired : 0.6;
  const aggression = clamp01to100(
    s.attacksFired * 2.2 + s.spamBursts * 18 + (1 - accuracy) * 28,
  );

  const greed = clamp01to100(s.rewardsGrabbed * 20 + s.baitGrabbed * 28);

  const totalEncounters = Math.max(1, s.enemiesKilled + s.enemiesBypassed);
  const bypassRatio = s.enemiesBypassed / totalEncounters;
  const avoidance = clamp01to100(
    bypassRatio * 75 + s.cornerTimeSec * 4.5 + (s.enemiesKilled === 0 && s.roomIndex > 0 ? 20 : 0),
  );

  const avgRoomTime = s.roomTimeSec / Math.max(1, s.roomIndex + 1);
  const exploration = clamp01to100(
    Math.max(0, avgRoomTime - 10) * 3.8 + s.detourEntries * 18,
  );

  return { shortcuts, aggression, greed, avoidance, exploration };
}

export function detectDominantPattern(summary: BehaviorSummary): {
  pattern: BehaviorPattern;
  scores: HabitScores;
} {
  const scores = computeHabitScores(summary);

  const candidates: Array<{ pattern: BehaviorPattern; score: number }> = [
    { pattern: 'shortcut_reliance', score: scores.shortcuts },
    { pattern: 'attack_spam', score: scores.aggression },
    { pattern: 'reward_chasing', score: scores.greed },
    { pattern: 'enemy_avoidance', score: scores.avoidance },
    { pattern: 'over_exploration', score: scores.exploration },
  ];

  candidates.sort((a, b) => b.score - a.score);

  const top = candidates[0];
  const second = candidates[1];

  // If no habit strongly dominates, reward balanced adaptive play
  if (top.score < 38 || (top.score - second.score < 7 && top.score < 58)) {
    return { pattern: 'balanced_play', scores };
  }

  return { pattern: top.pattern, scores };
}

export function getDifficultyForRoom(roomIndex: number): DifficultyTier {
  if (roomIndex <= 1) return 'low';
  if (roomIndex <= 3) return 'medium';
  return 'high';
}

export function runLocalDirector(summary: BehaviorSummary): DirectorDecision {
  const { pattern } = detectDominantPattern(summary);
  const modifier: RoomModifier = PATTERN_TO_MODIFIER[pattern];
  const difficulty = getDifficultyForRoom(summary.roomIndex);
  const pool = MESSAGES[pattern];
  const message = pool[(summary.roomIndex + summary.attacksFired + summary.rewardsGrabbed) % pool.length];

  return {
    pattern,
    modifier,
    difficulty,
    message,
    source: 'local',
    roomIndex: summary.roomIndex,
  };
}

export const ALLOWED_PATTERNS = new Set<BehaviorPattern>([
  'shortcut_reliance',
  'attack_spam',
  'reward_chasing',
  'enemy_avoidance',
  'over_exploration',
  'balanced_play',
]);

export const ALLOWED_MODIFIERS = new Set<RoomModifier>([
  'shortcut_hazard',
  'counter_stance',
  'bait_economy',
  'forced_engagement',
  'focus_pulse',
  'adaptive_mix',
]);

export const ALLOWED_DIFFICULTIES = new Set<DifficultyTier>(['low', 'medium', 'high']);

export function sanitizeDirectorDecision(
  raw: unknown,
  fallback: DirectorDecision,
): DirectorDecision {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const pattern = typeof obj.pattern === 'string' && ALLOWED_PATTERNS.has(obj.pattern as BehaviorPattern)
    ? (obj.pattern as BehaviorPattern)
    : fallback.pattern;

  const modifier = typeof obj.modifier === 'string' && ALLOWED_MODIFIERS.has(obj.modifier as RoomModifier)
    ? (obj.modifier as RoomModifier)
    : PATTERN_TO_MODIFIER[pattern];

  const difficulty = typeof obj.difficulty === 'string' && ALLOWED_DIFFICULTIES.has(obj.difficulty as DifficultyTier)
    ? (obj.difficulty as DifficultyTier)
    : fallback.difficulty;

  const rawMessage = typeof obj.message === 'string' ? obj.message.trim() : '';
  const message =
    rawMessage.length >= 6 && rawMessage.length <= 92
      ? rawMessage.replace(/[\r\n\t]+/g, ' ')
      : fallback.message;

  return {
    pattern,
    modifier,
    difficulty,
    message,
    source: 'remote',
    roomIndex: fallback.roomIndex,
  };
}
