export type GamePhase =
  | 'menu'
  | 'playing'
  | 'upgrade'
  | 'paused'
  | 'victory'
  | 'gameover';

export type GameMode = 'standard' | 'overclock';

export type BehaviorPattern =
  | 'shortcut_reliance'
  | 'attack_spam'
  | 'reward_chasing'
  | 'enemy_avoidance'
  | 'over_exploration'
  | 'balanced_play';

export type RoomModifier =
  | 'shortcut_hazard'
  | 'counter_stance'
  | 'bait_economy'
  | 'forced_engagement'
  | 'focus_pulse'
  | 'adaptive_mix';

export type DifficultyTier = 'low' | 'medium' | 'high';

export interface DirectorDecision {
  pattern: BehaviorPattern;
  modifier: RoomModifier;
  difficulty: DifficultyTier;
  message: string;
  source: 'local' | 'remote';
  roomIndex: number;
}

export interface BehaviorSummary {
  roomIndex: number;
  shortcutEntries: number;
  detourEntries: number;
  attacksFired: number;
  attacksHit: number;
  spamBursts: number;
  dashesUsed: number;
  rewardsGrabbed: number;
  baitGrabbed: number;
  enemiesKilled: number;
  enemiesBypassed: number;
  totalTimeSec: number;
  roomTimeSec: number;
  cornerTimeSec: number;
  damageTaken: number;
  previousPattern: BehaviorPattern | null;
}

export interface HabitScores {
  shortcuts: number;
  aggression: number;
  greed: number;
  avoidance: number;
  exploration: number;
}

export interface UpgradeOption {
  id: string;
  title: string;
  subtitle: string;
  statLabel: string;
  accent: 'cyan' | 'violet' | 'magenta' | 'amber';
}

export interface AdaptationLogEntry {
  roomNumber: number;
  pattern: BehaviorPattern;
  modifier: RoomModifier;
  message: string;
  source: 'local' | 'remote';
}

export interface HUDSnapshot {
  phase: GamePhase;
  mode: GameMode;
  roomIndex: number;
  totalRooms: number;
  roomLabel: string;
  hp: number;
  maxHp: number;
  dashCharge: number; // 0..1
  score: number;
  shards: number;
  enemiesAlive: number;
  enemiesTotal: number;
  portalsUnlocked: boolean;
  elapsedSec: number;
  activeDecision: DirectorDecision | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  bossName: string;
  bossPatternTag: string;
  upgradeChoices: UpgradeOption[];
  adaptationFlash: {
    title: string;
    subtitle: string;
    modifier: RoomModifier;
    source: 'local' | 'remote';
  } | null;
  muted: boolean;
  seed: number;
  runSummary: RunSummary | null;
  bestStats: BestStats;
  hintText: string | null;
  focusTimerSec: number | null;
}

export interface RunSummary {
  victory: boolean;
  mode: GameMode;
  score: number;
  shards: number;
  elapsedSec: number;
  roomsCleared: number;
  totalRooms: number;
  enemiesKilled: number;
  damageTaken: number;
  dominantPattern: BehaviorPattern;
  habits: HabitScores;
  adaptationLog: AdaptationLogEntry[];
  seed: number;
  isNewBest: boolean;
}

export interface BestStats {
  bestScore: number;
  fastestClearSec: number | null;
  runsPlayed: number;
  runsWon: number;
  patternsSeen: BehaviorPattern[];
}

export const PATTERN_LABELS: Record<BehaviorPattern, string> = {
  shortcut_reliance: 'Shortcut Reliance',
  attack_spam: 'Impulse Firing',
  reward_chasing: 'Reward Chasing',
  enemy_avoidance: 'Conflict Avoidance',
  over_exploration: 'Drift / Over-Looting',
  balanced_play: 'Adaptive Balance',
};

export const MODIFIER_LABELS: Record<RoomModifier, string> = {
  shortcut_hazard: 'HAZARD LANE',
  counter_stance: 'COUNTER SHELLS',
  bait_economy: 'BAIT ECONOMY',
  forced_engagement: 'LOCKDOWN',
  focus_pulse: 'DECAY RING',
  adaptive_mix: 'MIRROR MIX',
};

export const MODIFIER_DESC: Record<RoomModifier, string> = {
  shortcut_hazard: 'Shortcut lane electrified — take the cyan detour.',
  counter_stance: 'Violet shields reflect fire — wait or dash behind.',
  bait_economy: 'Tempting orbs trigger shockwaves — seek the safe relic.',
  forced_engagement: 'Exit portals stay locked until hostiles fall.',
  focus_pulse: 'Glitch boundary closes in — stay focused on the core.',
  adaptive_mix: 'Dynamic labyrinth blending hazards, shields & bonus shards.',
};

export const PATTERN_TO_MODIFIER: Record<BehaviorPattern, RoomModifier> = {
  shortcut_reliance: 'shortcut_hazard',
  attack_spam: 'counter_stance',
  reward_chasing: 'bait_economy',
  enemy_avoidance: 'forced_engagement',
  over_exploration: 'focus_pulse',
  balanced_play: 'adaptive_mix',
};
