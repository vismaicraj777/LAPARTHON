import { BehaviorPattern, BestStats } from '../../types/game';

const STATS_KEY = 'loop_exe_best_stats_v1';
const MUTE_KEY = 'loop_exe_muted_v1';

const DEFAULT_STATS: BestStats = {
  bestScore: 0,
  fastestClearSec: null,
  runsPlayed: 0,
  runsWon: 0,
  patternsSeen: [],
};

export function loadBestStats(): BestStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, patternsSeen: [] };
    const parsed = JSON.parse(raw) as Partial<BestStats>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      fastestClearSec: typeof parsed.fastestClearSec === 'number' ? parsed.fastestClearSec : null,
      runsPlayed: typeof parsed.runsPlayed === 'number' ? parsed.runsPlayed : 0,
      runsWon: typeof parsed.runsWon === 'number' ? parsed.runsWon : 0,
      patternsSeen: Array.isArray(parsed.patternsSeen)
        ? (parsed.patternsSeen.filter((p) => typeof p === 'string') as BehaviorPattern[])
        : [],
    };
  } catch {
    return { ...DEFAULT_STATS, patternsSeen: [] };
  }
}

export function saveRunResult(
  score: number,
  victory: boolean,
  elapsedSec: number,
  patterns: BehaviorPattern[],
): { stats: BestStats; isNewBest: boolean } {
  const prev = loadBestStats();
  const isNewBest = score > prev.bestScore;
  const mergedPatterns = Array.from(new Set([...prev.patternsSeen, ...patterns]));

  const next: BestStats = {
    bestScore: Math.max(prev.bestScore, score),
    fastestClearSec:
      victory
        ? prev.fastestClearSec === null
          ? Math.round(elapsedSec)
          : Math.min(prev.fastestClearSec, Math.round(elapsedSec))
        : prev.fastestClearSec,
    runsPlayed: prev.runsPlayed + 1,
    runsWon: prev.runsWon + (victory ? 1 : 0),
    patternsSeen: mergedPatterns,
  };

  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }

  return { stats: next, isNewBest };
}

export function loadMutedPref(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPref(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}
