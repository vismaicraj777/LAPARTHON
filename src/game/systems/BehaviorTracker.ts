import { BehaviorPattern, BehaviorSummary, HabitScores } from '../../types/game';
import { computeHabitScores, detectDominantPattern } from '../../services/localDirector';

export class BehaviorTracker {
  private shortcutEntries = 0;
  private detourEntries = 0;
  private attacksFired = 0;
  private attacksHit = 0;
  private spamBursts = 0;
  private dashesUsed = 0;
  private rewardsGrabbed = 0;
  private baitGrabbed = 0;
  private enemiesKilled = 0;
  private enemiesBypassed = 0;
  private cornerTimeSec = 0;
  private damageTaken = 0;
  private totalTimeSec = 0;
  private currentRoomTimeSec = 0;
  private recentShotTimes: number[] = [];
  private lastSpamTrigger = -10;
  private previousPattern: BehaviorPattern | null = null;

  public reset(): void {
    this.shortcutEntries = 0;
    this.detourEntries = 0;
    this.attacksFired = 0;
    this.attacksHit = 0;
    this.spamBursts = 0;
    this.dashesUsed = 0;
    this.rewardsGrabbed = 0;
    this.baitGrabbed = 0;
    this.enemiesKilled = 0;
    this.enemiesBypassed = 0;
    this.cornerTimeSec = 0;
    this.damageTaken = 0;
    this.totalTimeSec = 0;
    this.currentRoomTimeSec = 0;
    this.recentShotTimes = [];
    this.lastSpamTrigger = -10;
    this.previousPattern = null;
  }

  public onNewRoom(): void {
    this.currentRoomTimeSec = 0;
  }

  public tick(dt: number, isNearWallOrCorner: boolean): void {
    this.totalTimeSec += dt;
    this.currentRoomTimeSec += dt;
    if (isNearWallOrCorner) {
      this.cornerTimeSec += dt;
    }
  }

  public recordShot(nowSec: number): void {
    this.attacksFired += 1;
    this.recentShotTimes.push(nowSec);
    // keep shots in the last 1.3 seconds
    this.recentShotTimes = this.recentShotTimes.filter((t) => nowSec - t <= 1.3);
    if (this.recentShotTimes.length >= 6 && nowSec - this.lastSpamTrigger > 2.2) {
      this.spamBursts += 1;
      this.lastSpamTrigger = nowSec;
    }
  }

  public recordHit(): void {
    this.attacksHit += 1;
  }

  public recordDash(): void {
    this.dashesUsed += 1;
  }

  public recordDamage(amount = 1): void {
    this.damageTaken += amount;
  }

  public recordReward(isBait: boolean): void {
    this.rewardsGrabbed += 1;
    if (isBait) {
      this.baitGrabbed += 1;
    }
  }

  public recordEnemyKill(): void {
    this.enemiesKilled += 1;
  }

  public recordPortalExit(kind: 'shortcut' | 'detour', livingEnemiesLeft: number): void {
    if (kind === 'shortcut') {
      this.shortcutEntries += 1;
    } else {
      this.detourEntries += 1;
    }
    if (livingEnemiesLeft > 0) {
      this.enemiesBypassed += livingEnemiesLeft;
    }
  }

  public setPreviousPattern(pattern: BehaviorPattern): void {
    this.previousPattern = pattern;
  }

  public getSummary(roomIndex: number): BehaviorSummary {
    return {
      roomIndex,
      shortcutEntries: this.shortcutEntries,
      detourEntries: this.detourEntries,
      attacksFired: this.attacksFired,
      attacksHit: this.attacksHit,
      spamBursts: this.spamBursts,
      dashesUsed: this.dashesUsed,
      rewardsGrabbed: this.rewardsGrabbed,
      baitGrabbed: this.baitGrabbed,
      enemiesKilled: this.enemiesKilled,
      enemiesBypassed: this.enemiesBypassed,
      totalTimeSec: Math.round(this.totalTimeSec),
      roomTimeSec: Math.round(this.currentRoomTimeSec),
      cornerTimeSec: Math.round(this.cornerTimeSec * 10) / 10,
      damageTaken: this.damageTaken,
      previousPattern: this.previousPattern,
    };
  }

  public getFinalHabits(roomIndex: number): {
    dominantPattern: BehaviorPattern;
    habits: HabitScores;
  } {
    const summary = this.getSummary(roomIndex);
    const { pattern } = detectDominantPattern(summary);
    return {
      dominantPattern: pattern,
      habits: computeHabitScores(summary),
    };
  }
}
