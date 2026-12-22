import {
  AdaptationLogEntry,
  BehaviorPattern,
  BestStats,
  DirectorDecision,
  GameMode,
  GamePhase,
  HUDSnapshot,
  MODIFIER_LABELS,
  PATTERN_LABELS,
  RunSummary,
  UpgradeOption,
} from '../types/game';
import { requestAdaptation } from '../services/aiClient';
import { BehaviorTracker } from './systems/BehaviorTracker';
import { SoundEngine } from './systems/SoundEngine';
import {
  ARENA_H,
  ARENA_W,
  BossEntity,
  buildRoom,
  Enemy,
  HazardZone,
  Pickup,
  Portal,
  Rect,
  RoomBlueprint,
  TOTAL_ROOMS,
  WALL_PAD,
} from './systems/RoomBuilder';
import { loadBestStats, loadMutedPref, saveMutedPref, saveRunResult } from './systems/Storage';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  fromPlayer: boolean;
  reflected: boolean;
  life: number;
  pierce: number;
  hitIds: Set<number>;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Ghost {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const UPGRADE_POOL: UpgradeOption[] = [
  {
    id: 'pulse_dmg',
    title: 'OVERLOAD PULSE',
    subtitle: 'Amplify energy bolts for faster clears.',
    statLabel: '+28% DAMAGE',
    accent: 'cyan',
  },
  {
    id: 'quick_dash',
    title: 'PHASE CAPACITOR',
    subtitle: 'Recover dash charge faster and slip traps.',
    statLabel: '-24% DASH CD',
    accent: 'violet',
  },
  {
    id: 'pierce_shot',
    title: 'SPLIT VECTOR',
    subtitle: 'Bolts pierce through an extra target.',
    statLabel: '+1 PIERCE',
    accent: 'amber',
  },
  {
    id: 'swift_core',
    title: 'LIGHT CHASSIS',
    subtitle: 'Tighter movement speed for kiting threats.',
    statLabel: '+14% SPEED',
    accent: 'cyan',
  },
  {
    id: 'hull_plus',
    title: 'REINFORCED HULL',
    subtitle: 'Increase max integrity and restore 1 HP.',
    statLabel: '+1 MAX HP',
    accent: 'magenta',
  },
  {
    id: 'nano_repair',
    title: 'NANO REPAIR',
    subtitle: 'Immediate patch to recover damaged armor.',
    statLabel: 'RESTORE 2 HP',
    accent: 'amber',
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function resolveCircleRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect,
): { x: number; y: number } {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const dSq = dx * dx + dy * dy;

  if (dSq >= r * r) {
    return { x: cx, y: cy };
  }

  if (dSq < 0.0001) {
    // inside rect — push to closest edge
    const left = Math.abs(cx - rect.x);
    const right = Math.abs(rect.x + rect.w - cx);
    const top = Math.abs(cy - rect.y);
    const bottom = Math.abs(rect.y + rect.h - cy);
    const min = Math.min(left, right, top, bottom);
    if (min === left) return { x: rect.x - r, y: cy };
    if (min === right) return { x: rect.x + rect.w + r, y: cy };
    if (min === top) return { x: cx, y: rect.y - r };
    return { x: cx, y: rect.y + rect.h + r };
  }

  const d = Math.sqrt(dSq);
  const push = r - d;
  return {
    x: cx + (dx / d) * push,
    y: cy + (dy / d) * push,
  };
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHUD: (snapshot: HUDSnapshot) => void;
  private sound: SoundEngine;
  private tracker = new BehaviorTracker();

  private rafId: number | null = null;
  private lastTs = 0;
  private hudTimer = 0;
  private time = 0;
  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeMag = 0;

  // Viewport transform cache
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  // Game meta state
  private phase: GamePhase = 'menu';
  private mode: GameMode = 'standard';
  private seed = 1001;
  private bestStats: BestStats;
  private runSummary: RunSummary | null = null;
  private adaptationLog: AdaptationLogEntry[] = [];
  private activeDecision: DirectorDecision | null = null;
  private adaptationFlash: HUDSnapshot['adaptationFlash'] = null;
  private adaptationFlashTimer = 0;
  private pendingUpgradeChoices: UpgradeOption[] = [];
  private hintText: string | null = null;
  private hintTimer = 0;

  // Player state
  private player = {
    x: 150,
    y: ARENA_H / 2,
    r: 15,
    aimX: 1,
    aimY: 0,
    speed: 285,
    hp: 5,
    maxHp: 5,
    damage: 18,
    pierce: 0,
    dashCooldownMax: 1.05,
    dashCooldown: 0,
    dashTime: 0,
    dashDirX: 1,
    dashDirY: 0,
    fireCooldown: 0,
    invulnTimer: 0,
    hitFlash: 0,
  };

  private score = 0;
  private shards = 0;
  private totalKilled = 0;
  private totalDamageTaken = 0;
  private runElapsedSec = 0;

  // Room & entities
  private room: RoomBlueprint;
  private roomIndex = 0;
  private transitioningRoom = false;
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private ghosts: Ghost[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientDots: Array<{ x: number; y: number; r: number; s: number; a: number }> = [];

  // Input state
  private keys = new Set<string>();
  private pointerDown = false;
  private pointerWorldX = ARENA_W * 0.65;
  private pointerWorldY = ARENA_H * 0.5;
  private pointerMoved = false;

  constructor(canvas: HTMLCanvasElement, onHUD: (snapshot: HUDSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context.');
    }
    this.ctx = context;
    this.onHUD = onHUD;
    this.bestStats = loadBestStats();
    this.sound = new SoundEngine(loadMutedPref());

    // Build floating ambient dust
    for (let i = 0; i < 42; i++) {
      this.ambientDots.push({
        x: Math.random() * ARENA_W,
        y: Math.random() * ARENA_H,
        r: 1 + Math.random() * 2.2,
        s: 8 + Math.random() * 22,
        a: 0.12 + Math.random() * 0.35,
      });
    }

    // Attract-mode background room
    this.room = buildRoom(0, this.seed, 'standard', null, 'balanced_play');

    this.bindEvents();
    this.handleResize();
    this.emitHUD();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = 0;
    this.scale = Math.min((w - pad) / ARENA_W, (h - pad) / ARENA_H);
    this.offsetX = (w - ARENA_W * this.scale) / 2;
    this.offsetY = (h - ARENA_H * this.scale) / 2;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();
    const code = e.code;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'playing' && (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK')) {
      this.tryDash();
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    this.pointerWorldX = (mx - this.offsetX) / this.scale;
    this.pointerWorldY = (my - this.offsetY) / this.scale;
    this.pointerMoved = true;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (e.button === 2) {
      this.tryDash();
      return;
    }
    if (e.button === 0) {
      this.pointerDown = true;
      this.handleMouseMove(e);
      this.tryShoot();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.pointerDown = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  // --- Public UI Controls ---

  public startRun(mode: GameMode = this.mode): void {
    this.sound.unlock();
    this.mode = mode;
    this.seed = Math.floor(Math.random() * 90000) + 1000;
    this.tracker.reset();
    this.score = 0;
    this.shards = 0;
    this.totalKilled = 0;
    this.totalDamageTaken = 0;
    this.runElapsedSec = 0;
    this.roomIndex = 0;
    this.transitioningRoom = false;
    this.adaptationLog = [];
    this.activeDecision = null;
    this.runSummary = null;
    this.bullets = [];
    this.particles = [];
    this.ghosts = [];
    this.floatingTexts = [];
    this.keys.clear();
    this.pointerDown = false;

    const startHp = mode === 'overclock' ? 4 : 5;
    this.player = {
      x: 150,
      y: ARENA_H / 2,
      r: 15,
      aimX: 1,
      aimY: 0,
      speed: mode === 'overclock' ? 300 : 285,
      hp: startHp,
      maxHp: startHp,
      damage: 18,
      pierce: 0,
      dashCooldownMax: 1.05,
      dashCooldown: 0,
      dashTime: 0,
      dashDirX: 1,
      dashDirY: 0,
      fireCooldown: 0,
      invulnTimer: 0.6,
      hitFlash: 0,
    };

    this.room = buildRoom(0, this.seed, this.mode, null, 'balanced_play');
    this.player.x = this.room.spawnX;
    this.player.y = this.room.spawnY;
    this.phase = 'playing';
    this.showHint('Clear hostiles or pick a gate: SHORTCUT (top) vs DETOUR (bottom)');
    this.sound.playPortal();
    this.emitHUD();
  }

  public chooseUpgrade(upgradeId: string): void {
    if (this.phase !== 'upgrade') return;
    this.sound.unlock();
    switch (upgradeId) {
      case 'pulse_dmg':
        this.player.damage = Math.round(this.player.damage * 1.28);
        break;
      case 'quick_dash':
        this.player.dashCooldownMax = Math.max(0.45, this.player.dashCooldownMax * 0.76);
        break;
      case 'pierce_shot':
        this.player.pierce += 1;
        break;
      case 'swift_core':
        this.player.speed = Math.round(this.player.speed * 1.14);
        break;
      case 'hull_plus':
        this.player.maxHp += 1;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        break;
      case 'nano_repair':
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
        break;
    }

    this.sound.playPickup();
    this.phase = 'playing';
    this.player.invulnTimer = 0.8;
    this.keys.clear();
    this.pointerDown = false;
    this.emitHUD();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.pointerDown = false;
      this.emitHUD();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTs = performance.now();
      this.emitHUD();
    }
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.pointerDown = false;
    this.keys.clear();
    this.bullets = [];
    this.particles = [];
    this.ghosts = [];
    this.floatingTexts = [];
    this.adaptationFlash = null;
    this.room = buildRoom(0, this.seed, 'standard', null, 'balanced_play');
    this.emitHUD();
  }

  public toggleMute(): void {
    const next = this.sound.toggleMute();
    saveMutedPref(next);
    this.emitHUD();
  }

  private showHint(text: string, duration = 4.2): void {
    this.hintText = text;
    this.hintTimer = duration;
  }

  private addShake(mag: number, duration = 0.14): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed = 170): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      const life = 0.22 + Math.random() * 0.38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.2,
        life,
        maxLife: life,
        color,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  // --- Combat Actions ---

  private getMoveInput(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private tryDash(): void {
    if (this.player.dashCooldown > 0 || this.player.dashTime > 0) return;
    const move = this.getMoveInput();
    const dx = move.x !== 0 || move.y !== 0 ? move.x : this.player.aimX;
    const dy = move.x !== 0 || move.y !== 0 ? move.y : this.player.aimY;
    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.dashTime = 0.16;
    this.player.dashCooldown = this.player.dashCooldownMax;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.24);
    this.tracker.recordDash();
    this.sound.playDash();
    this.spawnParticles(this.player.x, this.player.y, '#22d3ee', 10, 140);
  }

  private tryShoot(): void {
    if (this.player.fireCooldown > 0) return;
    const speed = 710;
    this.bullets.push({
      x: this.player.x + this.player.aimX * (this.player.r + 8),
      y: this.player.y + this.player.aimY * (this.player.r + 8),
      vx: this.player.aimX * speed,
      vy: this.player.aimY * speed,
      r: 5.5,
      damage: this.player.damage,
      fromPlayer: true,
      reflected: false,
      life: 1.5,
      pierce: this.player.pierce,
      hitIds: new Set<number>(),
      color: '#22d3ee',
    });
    this.player.fireCooldown = 0.16;
    this.tracker.recordShot(this.runElapsedSec);
    this.sound.playShoot();
    this.spawnParticles(
      this.player.x + this.player.aimX * (this.player.r + 6),
      this.player.y + this.player.aimY * (this.player.r + 6),
      '#67e8f9',
      4,
      90,
    );
  }

  private damagePlayer(amount: number, sourceX: number, sourceY: number): void {
    if (this.player.invulnTimer > 0 || this.phase !== 'playing') return;
    this.player.hp = Math.max(0, this.player.hp - amount);
    this.totalDamageTaken += amount;
    this.tracker.recordDamage(amount);
    this.player.invulnTimer = 0.95;
    this.player.hitFlash = 0.25;
    this.hitstopTimer = 0.045;
    this.addShake(9, 0.22);
    this.sound.playPlayerHit();
    this.spawnParticles(this.player.x, this.player.y, '#f43f5e', 18, 230);
    this.spawnText(this.player.x, this.player.y - 22, `-${amount} HP`, '#fb7185');

    // slight knockback away from danger
    const dx = this.player.x - sourceX;
    const dy = this.player.y - sourceY;
    const d = Math.hypot(dx, dy) || 1;
    this.player.x += (dx / d) * 18;
    this.player.y += (dy / d) * 18;

    if (this.player.hp <= 0) {
      this.finishRun(false);
    }
  }

  // --- Room Transitions & AI Adaptation ---

  private async enterPortal(portal: Portal): Promise<void> {
    if (this.transitioningRoom || !portal.unlocked) return;
    this.transitioningRoom = true;
    this.sound.playPortal();

    const livingEnemies = this.room.enemies.length;
    this.tracker.recordPortalExit(portal.kind, livingEnemies);

    // Bonus for cleanly clearing room
    if (livingEnemies === 0) {
      this.score += 180;
    }

    const nextIndex = this.roomIndex + 1;
    if (nextIndex >= TOTAL_ROOMS) {
      this.finishRun(true);
      return;
    }

    // Ask AI / Local Director for adaptation based on real observed behavior
    const summary = this.tracker.getSummary(this.roomIndex);
    const decision = await requestAdaptation(summary);
    this.tracker.setPreviousPattern(decision.pattern);
    this.activeDecision = decision;
    this.adaptationLog.push({
      roomNumber: nextIndex + 1,
      pattern: decision.pattern,
      modifier: decision.modifier,
      message: decision.message,
      source: decision.source,
    });

    this.roomIndex = nextIndex;
    this.tracker.onNewRoom();
    this.room = buildRoom(
      this.roomIndex,
      this.seed,
      this.mode,
      decision.modifier,
      decision.pattern,
    );
    this.player.x = this.room.spawnX;
    this.player.y = this.room.spawnY;
    this.player.invulnTimer = 0.85;
    this.bullets = [];
    this.ghosts = [];
    this.particles = [];
    this.floatingTexts = [];

    this.adaptationFlash = {
      title: `PATTERN: ${PATTERN_LABELS[decision.pattern].toUpperCase()}`,
      subtitle: `${MODIFIER_LABELS[decision.modifier]} — ${decision.message}`,
      modifier: decision.modifier,
      source: decision.source,
    };
    this.adaptationFlashTimer = 2.9;
    this.sound.playAdaptation();
    this.addShake(6, 0.25);

    if (this.room.isBoss) {
      this.showHint(
        `MIRROR.exe adapted to your habit: ${PATTERN_LABELS[decision.pattern]}`,
        4.6,
      );
      this.transitioningRoom = false;
      this.emitHUD();
      return;
    }

    // Show quick upgrade selection between rooms (Rooms 2..5)
    const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5);
    this.pendingUpgradeChoices = shuffled.slice(0, 3);
    this.phase = 'upgrade';
    this.transitioningRoom = false;
    this.emitHUD();
  }

  private finishRun(victory: boolean): void {
    const { dominantPattern, habits } = this.tracker.getFinalHabits(this.roomIndex);
    if (victory) {
      this.score += 1000 + this.player.hp * 150;
      this.sound.playVictory();
    } else {
      this.sound.playGameOver();
    }

    const patternsSeen = Array.from(
      new Set([...this.adaptationLog.map((e) => e.pattern), dominantPattern]),
    );
    const saved = saveRunResult(this.score, victory, this.runElapsedSec, patternsSeen);
    this.bestStats = saved.stats;

    this.runSummary = {
      victory,
      mode: this.mode,
      score: this.score,
      shards: this.shards,
      elapsedSec: Math.round(this.runElapsedSec),
      roomsCleared: victory ? TOTAL_ROOMS : this.roomIndex,
      totalRooms: TOTAL_ROOMS,
      enemiesKilled: this.totalKilled,
      damageTaken: this.totalDamageTaken,
      dominantPattern,
      habits,
      adaptationLog: [...this.adaptationLog],
      seed: this.seed,
      isNewBest: saved.isNewBest,
    };

    this.phase = victory ? 'victory' : 'gameover';
    this.pointerDown = false;
    this.keys.clear();
    this.emitHUD();
  }

  // --- Main Loop ---

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(rawDt, 0.05);

    this.time += dt;
    this.updateAmbient(dt);

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
    } else if (this.phase === 'menu') {
      this.updateAttractMode(dt);
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    this.render();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.066) {
      this.hudTimer = 0;
      this.emitHUD();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateAmbient(dt: number): void {
    for (const d of this.ambientDots) {
      d.y -= d.s * dt;
      if (d.y < -10) {
        d.y = ARENA_H + 10;
        d.x = Math.random() * ARENA_W;
      }
    }
  }

  private updateAttractMode(dt: number): void {
    for (const e of this.room.enemies) {
      e.x += Math.cos(this.time * 0.7 + e.seedOffset) * 28 * dt;
      e.y += Math.sin(this.time * 0.9 + e.seedOffset) * 28 * dt;
      e.x = clamp(e.x, WALL_PAD + 80, ARENA_W - WALL_PAD - 80);
      e.y = clamp(e.y, WALL_PAD + 80, ARENA_H - WALL_PAD - 80);
    }
  }

  private updatePlaying(dt: number): void {
    this.runElapsedSec += dt;

    if (this.adaptationFlashTimer > 0) {
      this.adaptationFlashTimer -= dt;
      if (this.adaptationFlashTimer <= 0) {
        this.adaptationFlash = null;
      }
    }

    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) {
        this.hintText = null;
      }
    }

    // Track passive corner time
    const nearEdge =
      this.player.x < WALL_PAD + 95 ||
      this.player.x > ARENA_W - WALL_PAD - 95 ||
      this.player.y < WALL_PAD + 95 ||
      this.player.y > ARENA_H - WALL_PAD - 95;
    this.tracker.tick(dt, nearEdge && this.room.enemies.length > 0);

    // Update focus decay ring if active
    if (this.room.focusRadius !== null) {
      this.room.focusRadius = Math.max(210, this.room.focusRadius - dt * 11.5);
      if (this.room.focusTimerSec !== null) {
        this.room.focusTimerSec = Math.max(0, this.room.focusTimerSec - dt);
      }
      const dCenter = dist(this.player.x, this.player.y, ARENA_W / 2, ARENA_H / 2);
      if (dCenter > this.room.focusRadius) {
        this.damagePlayer(1, ARENA_W / 2, ARENA_H / 2);
      }
    }

    this.updatePlayer(dt);
    this.updateHazards(dt);
    this.updatePickups();
    this.updateEnemies(dt);
    if (this.room.boss && this.room.boss.active) {
      this.updateBoss(this.room.boss, dt);
    }
    this.updateBullets(dt);
    this.updateParticles(dt);

    // Portal unlock check for forced_engagement
    if (this.room.requireClearToUnlock && this.room.enemies.length === 0) {
      let justUnlocked = false;
      for (const p of this.room.portals) {
        if (!p.unlocked) {
          p.unlocked = true;
          p.lockedByModifier = false;
          justUnlocked = true;
        }
      }
      if (justUnlocked) {
        this.spawnText(ARENA_W - 140, ARENA_H / 2, 'GATES UNLOCKED', '#22d3ee');
        this.sound.playPickup();
      }
    }

    // Check portal entry
    for (const p of this.room.portals) {
      if (p.unlocked && dist(this.player.x, this.player.y, p.x, p.y) < p.r + this.player.r - 4) {
        void this.enterPortal(p);
        break;
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);

    const move = this.getMoveInput();

    if (p.dashTime > 0) {
      p.dashTime -= dt;
      const dashSpeed = 840;
      p.x += p.dashDirX * dashSpeed * dt;
      p.y += p.dashDirY * dashSpeed * dt;
      this.ghosts.push({
        x: p.x,
        y: p.y,
        r: p.r,
        life: 0.22,
        maxLife: 0.22,
        color: '#22d3ee',
      });
    } else {
      p.x += move.x * p.speed * dt;
      p.y += move.y * p.speed * dt;
    }

    // Outer boundary clamp
    p.x = clamp(p.x, WALL_PAD + p.r, ARENA_W - WALL_PAD - p.r);
    p.y = clamp(p.y, WALL_PAD + p.r, ARENA_H - WALL_PAD - p.r);

    // Wall sliding
    for (const wall of this.room.walls) {
      const resolved = resolveCircleRect(p.x, p.y, p.r, wall);
      p.x = resolved.x;
      p.y = resolved.y;
    }

    // Aiming: mouse cursor if moved, else movement direction
    if (this.pointerMoved) {
      const dx = this.pointerWorldX - p.x;
      const dy = this.pointerWorldY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        p.aimX = dx / d;
        p.aimY = dy / d;
      }
    } else if (move.x !== 0 || move.y !== 0) {
      p.aimX = move.x;
      p.aimY = move.y;
    }

    // Firing
    if (this.pointerDown || this.keys.has('Space') || this.keys.has('KeyJ')) {
      this.tryShoot();
    }
  }

  private isHazardActive(h: HazardZone): boolean {
    const cycle = ((this.time + h.phase) % h.period) / h.period;
    return cycle < h.activeRatio;
  }

  private updateHazards(_dt: number): void {
    for (const h of this.room.hazards) {
      if (this.isHazardActive(h)) {
        const d = dist(this.player.x, this.player.y, h.x, h.y);
        if (d < h.r + this.player.r - 10) {
          this.damagePlayer(1, h.x, h.y);
        }
      }
    }
  }

  private updatePickups(): void {
    for (const item of this.room.pickups) {
      if (item.collected) continue;
      if (dist(this.player.x, this.player.y, item.x, item.y) < this.player.r + item.r + 6) {
        item.collected = true;
        if (item.kind === 'med') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.value);
          this.score += 75;
          this.spawnText(item.x, item.y - 10, '+1 HP', '#34d399');
          this.spawnParticles(item.x, item.y, '#34d399', 12, 140);
          this.sound.playPickup();
        } else if (item.kind === 'bait') {
          this.shards += 2;
          this.score += item.value;
          this.tracker.recordReward(true);
          this.spawnText(item.x, item.y - 12, 'BAIT TRAP!', '#fb7185');
          this.spawnParticles(item.x, item.y, '#f59e0b', 22, 240);
          this.sound.playBaitTrap();
          this.addShake(7, 0.18);
          // Fire radial shockwave of slow warning bullets so player can dodge out
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            this.bullets.push({
              x: item.x,
              y: item.y,
              vx: Math.cos(a) * 240,
              vy: Math.sin(a) * 240,
              r: 6,
              damage: 1,
              fromPlayer: false,
              reflected: false,
              life: 1.4,
              pierce: 0,
              hitIds: new Set(),
              color: '#f43f5e',
            });
          }
        } else {
          const isRelic = item.kind === 'relic';
          this.shards += isRelic ? 2 : 1;
          this.score += item.value;
          this.tracker.recordReward(false);
          this.spawnText(item.x, item.y - 10, `+${item.value}`, isRelic ? '#38bdf8' : '#a78bfa');
          this.spawnParticles(item.x, item.y, isRelic ? '#22d3ee' : '#c084fc', 12, 150);
          this.sound.playPickup();
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const alive: Enemy[] = [];
    for (const e of this.room.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      // Shield cycling for counter_stance / counter enemies
      if (e.canShield) {
        e.shieldTimer -= dt;
        if (e.shieldTimer <= 0) {
          e.shieldActive = !e.shieldActive;
          e.shieldTimer = e.shieldActive ? 1.55 : 2.15;
        }
      }

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;

      if (e.type === 'sweeper') {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            e.stateTimer = 0.36; // dash duration
          }
        } else if (e.stateTimer > 0) {
          e.stateTimer -= dt;
          e.x += e.dashDirX * 420 * dt;
          e.y += e.dashDirY * 420 * dt;
        } else {
          e.x += nx * e.speed * dt;
          e.y += ny * e.speed * dt;
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0 && d < 460) {
            e.telegraphTimer = 0.62;
            e.dashDirX = nx;
            e.dashDirY = ny;
            e.attackCooldown = 2.6;
          }
        }
      } else if (e.type === 'sentry') {
        // Maintain mid-range distance & fire aimed pulse
        const desired = 280;
        const moveSign = d < desired - 40 ? -0.6 : d > desired + 60 ? 0.9 : 0.0;
        e.x += nx * e.speed * moveSign * dt + -ny * e.speed * 0.45 * dt;
        e.y += ny * e.speed * moveSign * dt + nx * e.speed * 0.45 * dt;
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = this.mode === 'overclock' ? 1.8 : 2.3;
          this.bullets.push({
            x: e.x + nx * (e.r + 6),
            y: e.y + ny * (e.r + 6),
            vx: nx * 275,
            vy: ny * 275,
            r: 6.5,
            damage: 1,
            fromPlayer: false,
            reflected: false,
            life: 3.1,
            pierce: 0,
            hitIds: new Set(),
            color: '#f43f5e',
          });
        }
      } else {
        // Drifter & Counter pursue steadily
        e.x += nx * e.speed * dt;
        e.y += ny * e.speed * dt;
      }

      // Clamp and slide against walls
      e.x = clamp(e.x, WALL_PAD + e.r, ARENA_W - WALL_PAD - e.r);
      e.y = clamp(e.y, WALL_PAD + e.r, ARENA_H - WALL_PAD - e.r);
      for (const wall of this.room.walls) {
        const res = resolveCircleRect(e.x, e.y, e.r, wall);
        e.x = res.x;
        e.y = res.y;
      }

      // Player contact damage
      if (dist(this.player.x, this.player.y, e.x, e.y) < this.player.r + e.r - 4) {
        this.damagePlayer(1, e.x, e.y);
      }

      if (e.hp > 0) {
        alive.push(e);
      }
    }
    this.room.enemies = alive;
  }

  private updateBoss(boss: BossEntity, dt: number): void {
    boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    boss.orbitAngle += dt * (boss.phase === 2 ? 2.8 : 1.7);

    // Phase 2 trigger at 50% HP
    if (boss.phase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.phase = 2;
      this.sound.playBossPhase();
      this.addShake(11, 0.35);
      this.spawnParticles(boss.x, boss.y, '#c084fc', 36, 300);
      this.spawnText(boss.x, boss.y - 54, 'PHASE 2 // MIRROR OVERCLOCK', '#e879f9');
    }

    const dx = this.player.x - boss.x;
    const dy = this.player.y - boss.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;

    // Counter shield if player had attack_spam or balanced in phase 2
    if (boss.adaptedPattern === 'attack_spam' || (boss.phase === 2 && boss.adaptedPattern === 'balanced_play')) {
      boss.shieldTimer -= dt;
      if (boss.shieldTimer <= 0) {
        boss.shieldActive = !boss.shieldActive;
        boss.shieldTimer = boss.shieldActive ? 1.5 : 2.9;
      }
    }

    // Movement & dashes
    if (boss.dashTimer > 0) {
      boss.dashTimer -= dt;
      boss.x += boss.dashDirX * (boss.phase === 2 ? 470 : 390) * dt;
      boss.y += boss.dashDirY * (boss.phase === 2 ? 470 : 390) * dt;
      this.ghosts.push({
        x: boss.x,
        y: boss.y,
        r: boss.r,
        life: 0.2,
        maxLife: 0.2,
        color: '#c084fc',
      });
    } else {
      const spd = boss.phase === 2 ? 122 : 86;
      boss.x += nx * spd * 0.65 * dt + -ny * spd * 0.7 * dt;
      boss.y += ny * spd * 0.65 * dt + nx * spd * 0.7 * dt;
    }

    boss.x = clamp(boss.x, WALL_PAD + boss.r + 12, ARENA_W - WALL_PAD - boss.r - 12);
    boss.y = clamp(boss.y, WALL_PAD + boss.r + 12, ARENA_H - WALL_PAD - boss.r - 12);

    // Contact check
    if (dist(this.player.x, this.player.y, boss.x, boss.y) < this.player.r + boss.r - 4) {
      this.damagePlayer(1, boss.x, boss.y);
    }

    // Attack timer
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      const rate = boss.phase === 2 ? 1.15 : 1.6;
      boss.attackTimer = rate;
      const roll = Math.random();

      if (roll < 0.42) {
        // Radial pulse ring
        const count = boss.phase === 2 ? 12 : 8;
        const speed = boss.phase === 2 ? 255 : 215;
        for (let i = 0; i < count; i++) {
          const a = boss.orbitAngle + (i / count) * Math.PI * 2;
          this.bullets.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            r: 7,
            damage: 1,
            fromPlayer: false,
            reflected: false,
            life: 3.4,
            pierce: 0,
            hitIds: new Set(),
            color: i % 2 === 0 ? '#f43f5e' : '#c084fc',
          });
        }
      } else if (roll < 0.76) {
        // Aimed 3-way spread
        const base = Math.atan2(dy, dx);
        const spread = boss.phase === 2 ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.22, 0, 0.22];
        for (const offset of spread) {
          const a = base + offset;
          this.bullets.push({
            x: boss.x + Math.cos(a) * boss.r,
            y: boss.y + Math.sin(a) * boss.r,
            vx: Math.cos(a) * 320,
            vy: Math.sin(a) * 320,
            r: 6.5,
            damage: 1,
            fromPlayer: false,
            reflected: false,
            life: 3.0,
            pierce: 0,
            hitIds: new Set(),
            color: '#fb7185',
          });
        }
      } else {
        // Dash sweep
        boss.dashDirX = nx;
        boss.dashDirY = ny;
        boss.dashTimer = 0.42;
      }
    }
  }

  private updateBullets(dt: number): void {
    const kept: Bullet[] = [];
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (
        b.life <= 0 ||
        b.x < WALL_PAD ||
        b.x > ARENA_W - WALL_PAD ||
        b.y < WALL_PAD ||
        b.y > ARENA_H - WALL_PAD
      ) {
        continue;
      }

      // Wall hit
      let hitWall = false;
      for (const w of this.room.walls) {
        if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) {
          this.spawnParticles(b.x, b.y, b.color, 4, 80);
          hitWall = true;
          break;
        }
      }
      if (hitWall) continue;

      if (b.fromPlayer) {
        let consumed = false;

        // Check enemies
        for (const e of this.room.enemies) {
          if (b.hitIds.has(e.id)) continue;
          if (dist(b.x, b.y, e.x, e.y) < e.r + b.r + (e.shieldActive ? 9 : 0)) {
            if (e.shieldActive) {
              // Reflect bullet back at player!
              this.sound.playReflect();
              this.spawnParticles(b.x, b.y, '#c084fc', 10, 180);
              this.spawnText(e.x, e.y - 24, 'COUNTER!', '#c084fc');
              const dx = this.player.x - e.x;
              const dy = this.player.y - e.y;
              const d = Math.hypot(dx, dy) || 1;
              kept.push({
                x: b.x,
                y: b.y,
                vx: (dx / d) * 340,
                vy: (dy / d) * 340,
                r: 7,
                damage: 1,
                fromPlayer: false,
                reflected: true,
                life: 2.2,
                pierce: 0,
                hitIds: new Set(),
                color: '#d946ef',
              });
              consumed = true;
              break;
            }

            b.hitIds.add(e.id);
            e.hp -= b.damage;
            e.hitFlash = 0.14;
            this.tracker.recordHit();
            this.sound.playEnemyHit();
            this.spawnParticles(b.x, b.y, '#f43f5e', 6, 130);

            if (e.hp <= 0) {
              this.totalKilled += 1;
              this.tracker.recordEnemyKill();
              this.score += e.type === 'counter' ? 140 : 95;
              this.sound.playEnemyKill();
              this.hitstopTimer = 0.02;
              this.addShake(4, 0.1);
              this.spawnParticles(e.x, e.y, '#fb7185', 16, 220);
              this.spawnText(e.x, e.y - 12, `+${e.type === 'counter' ? 140 : 95}`, '#67e8f9');
            }

            if (b.pierce > 0) {
              b.pierce -= 1;
            } else {
              consumed = true;
              break;
            }
          }
        }

        // Check Boss
        const boss = this.room.boss;
        if (!consumed && boss && boss.active && dist(b.x, b.y, boss.x, boss.y) < boss.r + b.r + (boss.shieldActive ? 10 : 0)) {
          if (boss.shieldActive) {
            this.sound.playReflect();
            this.spawnText(boss.x, boss.y - 46, 'REFLECTED!', '#d946ef');
            const dx = this.player.x - boss.x;
            const dy = this.player.y - boss.y;
            const d = Math.hypot(dx, dy) || 1;
            kept.push({
              x: b.x,
              y: b.y,
              vx: (dx / d) * 350,
              vy: (dy / d) * 350,
              r: 7.5,
              damage: 1,
              fromPlayer: false,
              reflected: true,
              life: 2.3,
              pierce: 0,
              hitIds: new Set(),
              color: '#e879f9',
            });
            consumed = true;
          } else {
            boss.hp = Math.max(0, boss.hp - b.damage);
            boss.hitFlash = 0.12;
            this.tracker.recordHit();
            this.sound.playEnemyHit();
            this.spawnParticles(b.x, b.y, '#e879f9', 6, 150);
            consumed = true;

            if (boss.hp <= 0) {
              boss.active = false;
              this.totalKilled += 1;
              this.tracker.recordEnemyKill();
              this.spawnParticles(boss.x, boss.y, '#22d3ee', 48, 320);
              this.addShake(14, 0.45);
              this.finishRun(true);
              return;
            }
          }
        }

        if (!consumed) {
          kept.push(b);
        }
      } else {
        // Enemy bullet hits player
        if (dist(b.x, b.y, this.player.x, this.player.y) < this.player.r + b.r - 2) {
          this.damagePlayer(1, b.x, b.y);
          continue;
        }
        kept.push(b);
      }
    }
    this.bullets = kept;
  }

  private updateParticles(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      return p.life > 0;
    });
    this.ghosts = this.ghosts.filter((g) => {
      g.life -= dt;
      return g.life > 0;
    });
    this.floatingTexts = this.floatingTexts.filter((t) => {
      t.y -= 36 * dt;
      t.life -= dt;
      return t.life > 0;
    });
  }

  // --- Rendering ---

  private render(): void {
    const ctx = this.ctx;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Deep navy void background
    ctx.fillStyle = '#040611';
    ctx.fillRect(0, 0, vw, vh);

    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // Arena floor base
    const grad = ctx.createRadialGradient(
      ARENA_W / 2,
      ARENA_H / 2,
      60,
      ARENA_W / 2,
      ARENA_H / 2,
      ARENA_W * 0.65,
    );
    grad.addColorStop(0, '#0d1228');
    grad.addColorStop(1, '#060916');
    ctx.fillStyle = grad;
    ctx.fillRect(WALL_PAD, WALL_PAD, ARENA_W - WALL_PAD * 2, ARENA_H - WALL_PAD * 2);

    // Subtle animated grid
    ctx.strokeStyle = this.room.isBoss ? 'rgba(168, 85, 247, 0.11)' : 'rgba(34, 211, 238, 0.08)';
    ctx.lineWidth = 1;
    const grid = 60;
    ctx.beginPath();
    for (let x = WALL_PAD; x <= ARENA_W - WALL_PAD; x += grid) {
      ctx.moveTo(x, WALL_PAD);
      ctx.lineTo(x, ARENA_H - WALL_PAD);
    }
    for (let y = WALL_PAD; y <= ARENA_H - WALL_PAD; y += grid) {
      ctx.moveTo(WALL_PAD, y);
      ctx.lineTo(ARENA_W - WALL_PAD, y);
    }
    ctx.stroke();

    // Floating dust
    for (const d of this.ambientDots) {
      ctx.fillStyle = `rgba(148, 163, 255, ${d.a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Focus pulse shrinking boundary ring
    if (this.room.focusRadius !== null) {
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.78)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(ARENA_W / 2, ARENA_H / 2, this.room.focusRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Outer arena neon frame
    ctx.strokeStyle =
      this.adaptationFlashTimer > 2.2
        ? '#e879f9'
        : this.room.isBoss
          ? 'rgba(192, 132, 252, 0.75)'
          : 'rgba(34, 211, 238, 0.48)';
    ctx.lineWidth = 3;
    ctx.strokeRect(WALL_PAD, WALL_PAD, ARENA_W - WALL_PAD * 2, ARENA_H - WALL_PAD * 2);

    // Hazard zones
    for (const h of this.room.hazards) {
      this.drawHazard(ctx, h);
    }

    // Portals
    for (const p of this.room.portals) {
      this.drawPortal(ctx, p);
    }

    // Architectural walls
    for (const w of this.room.walls) {
      this.drawWall(ctx, w);
    }

    // Pickups
    for (const item of this.room.pickups) {
      if (!item.collected) this.drawPickup(ctx, item);
    }

    // Ghosts
    for (const g of this.ghosts) {
      const alpha = (g.life / g.maxLife) * 0.45;
      ctx.fillStyle = g.color === '#22d3ee' ? `rgba(34,211,238,${alpha})` : `rgba(192,132,252,${alpha})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r * (g.life / g.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const e of this.room.enemies) {
      this.drawEnemy(ctx, e);
    }

    // Boss
    if (this.room.boss && this.room.boss.active) {
      this.drawBoss(ctx, this.room.boss);
    }

    // Player (hide on menu attract screen)
    if (this.phase !== 'menu') {
      this.drawPlayer(ctx);
    }

    // Bullets
    for (const b of this.bullets) {
      ctx.save();
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating combat callouts
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const t of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    // Subtle crisp aim reticle during active play
    if (this.phase === 'playing' && this.pointerMoved) {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(this.pointerWorldX, this.pointerWorldY, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(this.pointerWorldX, this.pointerWorldY, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Brief AI adaptation glitch scanlines
    if (this.adaptationFlashTimer > 2.25) {
      ctx.fillStyle = `rgba(192, 132, 252, ${0.12 + Math.random() * 0.09})`;
      for (let y = WALL_PAD; y < ARENA_H - WALL_PAD; y += 22) {
        if (Math.random() > 0.5) {
          ctx.fillRect(WALL_PAD, y, ARENA_W - WALL_PAD * 2, 3);
        }
      }
    }

    ctx.restore();
  }

  private drawWall(ctx: CanvasRenderingContext2D, w: Rect): void {
    const isShortcutBarrier = w.kind === 'shortcut_wall';
    ctx.fillStyle = isShortcutBarrier ? '#2b123f' : '#111834';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = isShortcutBarrier ? '#f43f5e' : 'rgba(99, 102, 241, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
    // inner highlight
    ctx.fillStyle = isShortcutBarrier ? 'rgba(244,63,94,0.18)' : 'rgba(34,211,238,0.06)';
    ctx.fillRect(w.x + 5, w.y + 5, Math.max(0, w.w - 10), Math.max(0, w.h - 10));
  }

  private drawHazard(ctx: CanvasRenderingContext2D, h: HazardZone): void {
    const active = this.isHazardActive(h);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 8 + h.phase);
    ctx.save();
    if (active) {
      ctx.fillStyle =
        h.kind === 'shortcut_field'
          ? `rgba(244, 63, 94, ${0.26 + pulse * 0.14})`
          : `rgba(217, 70, 239, ${0.24 + pulse * 0.14})`;
      ctx.strokeStyle = h.kind === 'shortcut_field' ? '#fb7185' : '#e879f9';
      ctx.lineWidth = 3;
    } else {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.06)';
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
    }
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawPortal(ctx: CanvasRenderingContext2D, p: Portal): void {
    const isShortcut = p.kind === 'shortcut';
    const baseColor = !p.unlocked
      ? '#f43f5e'
      : isShortcut
        ? '#f59e0b'
        : '#22d3ee';
    const pulse = 1 + Math.sin(this.time * 4.5 + (isShortcut ? 0 : 1.8)) * 0.07;

    ctx.save();
    ctx.shadowColor = baseColor;
    ctx.shadowBlur = p.unlocked ? 22 : 10;
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = !p.unlocked
      ? 'rgba(244,63,94,0.14)'
      : isShortcut
        ? 'rgba(245,158,11,0.18)'
        : 'rgba(34,211,238,0.18)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Inner rotating diamond
    ctx.translate(p.x, p.y);
    ctx.rotate(this.time * (isShortcut ? 1.8 : -1.2));
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();

    // Crisp label
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.unlocked ? baseColor : '#fb7185';
    ctx.fillText(p.unlocked ? p.label : 'LOCKED', p.x, p.y - p.r - 12);
  }

  private drawPickup(ctx: CanvasRenderingContext2D, item: Pickup): void {
    const bob = Math.sin(this.time * 4.2 + item.pulsePhase) * 4;
    const y = item.y + bob;
    const color =
      item.kind === 'med'
        ? '#34d399'
        : item.kind === 'bait'
          ? '#f59e0b'
          : item.kind === 'relic'
            ? '#22d3ee'
            : '#c084fc';

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.translate(item.x, y);
    ctx.rotate(item.kind === 'med' ? 0 : this.time * 2.2);
    ctx.fillStyle = color;

    if (item.kind === 'med') {
      ctx.fillRect(-4, -10, 8, 20);
      ctx.fillRect(-10, -4, 20, 8);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -item.r);
      ctx.lineTo(item.r, 0);
      ctx.lineTo(0, item.r);
      ctx.lineTo(-item.r, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (item.kind === 'bait') {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('BONUS?', item.x, y - item.r - 8);
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    ctx.save();

    // Sweeper dash telegraph line
    if (e.type === 'sweeper' && e.telegraphTimer > 0) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + e.dashDirX * 190, e.y + e.dashDirY * 190);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Counter shield ring
    if (e.shieldActive) {
      ctx.strokeStyle = '#d946ef';
      ctx.shadowColor = '#d946ef';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const color =
      e.hitFlash > 0
        ? '#ffffff'
        : e.type === 'counter'
          ? '#a855f7'
          : e.type === 'sentry'
            ? '#f97316'
            : e.type === 'sweeper'
              ? '#fb7185'
              : '#f43f5e';

    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.translate(e.x, e.y);

    if (e.type === 'sweeper') {
      const a = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(e.r + 3, 0);
      ctx.lineTo(-e.r, -e.r * 0.85);
      ctx.lineTo(-e.r * 0.5, 0);
      ctx.lineTo(-e.r, e.r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'sentry') {
      ctx.rotate(this.time * 0.8 + e.seedOffset);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const px = Math.cos(ang) * e.r;
        const py = Math.sin(ang) * e.r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.rotate(this.time * 1.4 + e.seedOffset);
      ctx.beginPath();
      ctx.moveTo(0, -e.r);
      ctx.lineTo(e.r, 0);
      ctx.lineTo(0, e.r);
      ctx.lineTo(-e.r, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Compact enemy HP bar if damaged
    if (e.hp < e.maxHp) {
      const bw = 30;
      const pct = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(e.x - bw / 2, e.y - e.r - 12, bw, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(e.x - bw / 2, e.y - e.r - 12, bw * pct, 4);
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity): void {
    ctx.save();
    if (b.shieldActive) {
      ctx.strokeStyle = '#e879f9';
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer orbiting shards
    ctx.strokeStyle = b.phase === 2 ? '#f43f5e' : '#c084fc';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const a = b.orbitAngle + (i * Math.PI) / 2;
      const ox = b.x + Math.cos(a) * (b.r + 18);
      const oy = b.y + Math.sin(a) * (b.r + 18);
      ctx.beginPath();
      ctx.arc(ox, oy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Core glitch octagon
    ctx.translate(b.x, b.y);
    ctx.rotate(-this.time * (b.phase === 2 ? 1.8 : 0.9));
    const coreColor = b.hitFlash > 0 ? '#ffffff' : b.phase === 2 ? '#f43f5e' : '#a855f7';
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = 26;
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? b.r : b.r * 0.72;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Inner eye
    ctx.fillStyle = '#050713';
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.phase === 2 ? '#fb7185' : '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const blink = p.invulnTimer > 0 && Math.floor(this.time * 18) % 2 === 0;
    if (blink) return;

    ctx.save();
    ctx.translate(p.x, p.y);
    const angle = Math.atan2(p.aimY, p.aimX);
    ctx.rotate(angle);

    // Subtle glow
    ctx.shadowColor = p.hitFlash > 0 ? '#ffffff' : '#22d3ee';
    ctx.shadowBlur = 18;

    // Sleek neon arrow-core ship
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(p.r + 5, 0);
    ctx.lineTo(-p.r * 0.85, -p.r * 0.82);
    ctx.lineTo(-p.r * 0.35, 0);
    ctx.lineTo(-p.r * 0.85, p.r * 0.82);
    ctx.closePath();
    ctx.fill();

    // Inner cockpit core
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(1, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private emitHUD(): void {
    const boss = this.room.boss;
    const dashCharge = clamp(1 - this.player.dashCooldown / this.player.dashCooldownMax, 0, 1);

    this.onHUD({
      phase: this.phase,
      mode: this.mode,
      roomIndex: this.roomIndex,
      totalRooms: TOTAL_ROOMS,
      roomLabel: this.room.label,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      dashCharge,
      score: this.score,
      shards: this.shards,
      enemiesAlive: this.room.enemies.length,
      enemiesTotal: Math.max(this.room.enemies.length, 1),
      portalsUnlocked: this.room.portals.some((p) => p.unlocked),
      elapsedSec: Math.floor(this.runElapsedSec),
      activeDecision: this.activeDecision,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bossPhase: boss ? boss.phase : 1,
      bossName: boss ? boss.name : 'MIRROR.exe',
      bossPatternTag: boss
        ? PATTERN_LABELS[boss.adaptedPattern as BehaviorPattern]
        : '',
      upgradeChoices: this.pendingUpgradeChoices,
      adaptationFlash: this.adaptationFlash,
      muted: this.sound.isMuted(),
      seed: this.seed,
      runSummary: this.runSummary,
      bestStats: this.bestStats,
      hintText: this.hintText,
      focusTimerSec:
        this.room.focusTimerSec !== null ? Math.ceil(this.room.focusTimerSec) : null,
    });
  }
}
