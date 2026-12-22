import { BehaviorPattern, GameMode, RoomModifier } from '../../types/game';

export const ARENA_W = 1200;
export const ARENA_H = 720;
export const WALL_PAD = 42;
export const TOTAL_ROOMS = 6; // Rooms 0..4 normal, Room 5 is Final Boss

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'pillar' | 'barrier' | 'shortcut_wall';
}

export interface Portal {
  x: number;
  y: number;
  r: number;
  kind: 'shortcut' | 'detour';
  label: string;
  unlocked: boolean;
  lockedByModifier: boolean;
}

export interface Pickup {
  id: number;
  x: number;
  y: number;
  r: number;
  kind: 'shard' | 'relic' | 'med' | 'bait';
  value: number;
  pulsePhase: number;
  collected: boolean;
}

export interface HazardZone {
  x: number;
  y: number;
  r: number;
  phase: number;
  period: number;
  activeRatio: number;
  kind: 'pulse_ring' | 'shortcut_field';
}

export type EnemyType = 'drifter' | 'sweeper' | 'sentry' | 'counter';

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  hitFlash: number;
  stateTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  dashDirX: number;
  dashDirY: number;
  shieldActive: boolean;
  shieldTimer: number;
  canShield: boolean;
  seedOffset: number;
}

export interface BossEntity {
  active: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  hitFlash: number;
  patternTimer: number;
  attackTimer: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  shieldActive: boolean;
  shieldTimer: number;
  adaptedPattern: BehaviorPattern;
  orbitAngle: number;
}

export interface RoomBlueprint {
  index: number;
  label: string;
  isBoss: boolean;
  spawnX: number;
  spawnY: number;
  walls: Rect[];
  portals: Portal[];
  enemies: Enemy[];
  pickups: Pickup[];
  hazards: HazardZone[];
  boss: BossEntity | null;
  modifier: RoomModifier | null;
  focusRadius: number | null;
  focusTimerSec: number | null;
  requireClearToUnlock: boolean;
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextEntityId = 1;
function uid(): number {
  return nextEntityId++;
}

function makeEnemy(
  type: EnemyType,
  x: number,
  y: number,
  roomIndex: number,
  mode: GameMode,
  canShield: boolean,
  rng: () => number,
): Enemy {
  const modeMult = mode === 'overclock' ? 1.18 : 1.0;
  const hpScale = 1 + roomIndex * 0.22;

  const base: Record<EnemyType, { r: number; hp: number; speed: number }> = {
    drifter: { r: 17, hp: 32, speed: 122 },
    sweeper: { r: 18, hp: 40, speed: 108 },
    sentry: { r: 20, hp: 46, speed: 58 },
    counter: { r: 21, hp: 58, speed: 94 },
  };

  const b = base[type];
  const maxHp = Math.round(b.hp * hpScale * (mode === 'overclock' ? 1.1 : 1));
  return {
    id: uid(),
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    r: b.r,
    hp: maxHp,
    maxHp,
    speed: b.speed * modeMult,
    hitFlash: 0,
    stateTimer: 0.6 + rng() * 1.2,
    attackCooldown: 1.2 + rng() * 1.4,
    telegraphTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    shieldActive: false,
    shieldTimer: 1.8 + rng() * 1.4,
    canShield: canShield || type === 'counter',
    seedOffset: rng() * Math.PI * 2,
  };
}

const ROOM_NAMES = [
  'SECTOR 01 // ENTRY NODE',
  'SECTOR 02 // ECHO CORRIDOR',
  'SECTOR 03 // FRACTURE GATE',
  'SECTOR 04 // SIGNAL DRIFT',
  'SECTOR 05 // RECURSION VAULT',
  'CORE // MIRROR.exe',
];

export function buildRoom(
  roomIndex: number,
  seed: number,
  mode: GameMode,
  modifier: RoomModifier | null,
  dominantPattern: BehaviorPattern,
): RoomBlueprint {
  const rng = createRng(seed + roomIndex * 7919);
  const label = ROOM_NAMES[Math.min(roomIndex, ROOM_NAMES.length - 1)];

  if (roomIndex === TOTAL_ROOMS - 1) {
    return buildBossRoom(roomIndex, label, mode, dominantPattern, modifier, rng);
  }

  const walls: Rect[] = [];
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  const hazards: HazardZone[] = [];

  const spawnX = 148;
  const spawnY = ARENA_H / 2;

  // Varied architectural layouts per room index
  if (roomIndex % 3 === 0) {
    walls.push(
      { x: 350, y: 155, w: 74, h: 150, kind: 'pillar' },
      { x: 350, y: 415, w: 74, h: 150, kind: 'pillar' },
      { x: 745, y: 270, w: 84, h: 180, kind: 'pillar' },
    );
  } else if (roomIndex % 3 === 1) {
    walls.push(
      { x: 320, y: 290, w: 120, h: 140, kind: 'pillar' },
      { x: 580, y: 130, w: 68, h: 165, kind: 'pillar' },
      { x: 580, y: 425, w: 68, h: 165, kind: 'pillar' },
      { x: 830, y: 290, w: 96, h: 140, kind: 'pillar' },
    );
  } else {
    walls.push(
      { x: 390, y: 170, w: 160, h: 58, kind: 'pillar' },
      { x: 390, y: 492, w: 160, h: 58, kind: 'pillar' },
      { x: 670, y: 280, w: 100, h: 160, kind: 'pillar' },
    );
  }

  // Portals: SHORTCUT (upper-right, faster direct line) & DETOUR (lower-right, alternate safe route)
  const shortcutPortal: Portal = {
    x: ARENA_W - 115,
    y: 175,
    r: 36,
    kind: 'shortcut',
    label: 'SHORTCUT',
    unlocked: true,
    lockedByModifier: false,
  };

  const detourPortal: Portal = {
    x: ARENA_W - 115,
    y: ARENA_H - 175,
    r: 36,
    kind: 'detour',
    label: 'DETOUR',
    unlocked: true,
    lockedByModifier: false,
  };

  // Enemy composition scales smoothly
  const allowGlobalShield = modifier === 'counter_stance' || modifier === 'adaptive_mix';
  const count = 3 + Math.min(4, roomIndex + (mode === 'overclock' ? 1 : 0));

  for (let i = 0; i < count; i++) {
    let type: EnemyType = 'drifter';
    const roll = rng();
    if (modifier === 'counter_stance' && i === 0) {
      type = 'counter';
    } else if (roomIndex >= 1 && roll > 0.68) {
      type = 'sentry';
    } else if (roomIndex >= 1 && roll > 0.42) {
      type = 'sweeper';
    } else if (roomIndex >= 2 && roll < 0.22) {
      type = 'counter';
    }

    const ex = 480 + rng() * 510;
    const ey = 120 + rng() * (ARENA_H - 240);
    // keep slightly clear of pillar centers
    const safeX = Math.abs(ex - 720) < 90 && Math.abs(ey - 360) < 110 ? ex + 120 : ex;
    enemies.push(
      makeEnemy(type, Math.min(ARENA_W - 150, safeX), ey, roomIndex, mode, allowGlobalShield, rng),
    );
  }

  // Standard shards & safe bonus relic on detour path
  for (let i = 0; i < 4; i++) {
    pickups.push({
      id: uid(),
      x: 300 + rng() * 640,
      y: 120 + rng() * (ARENA_H - 240),
      r: 10,
      kind: 'shard',
      value: 50,
      pulsePhase: rng() * Math.PI * 2,
      collected: false,
    });
  }

  // Optional safer relic near detour lane
  pickups.push({
    id: uid(),
    x: ARENA_W - 265,
    y: ARENA_H - 130,
    r: 14,
    kind: 'relic',
    value: 160,
    pulsePhase: 0,
    collected: false,
  });

  // Med cell every other room
  if (roomIndex === 1 || roomIndex === 3) {
    pickups.push({
      id: uid(),
      x: 520 + rng() * 220,
      y: 560 - rng() * 90,
      r: 13,
      kind: 'med',
      value: 1,
      pulsePhase: 1.2,
      collected: false,
    });
  }

  let requireClearToUnlock = false;
  let focusRadius: number | null = null;
  let focusTimerSec: number | null = null;

  // Apply REAL mechanical adaptation from the AI / Local Director
  if (modifier === 'shortcut_hazard') {
    hazards.push(
      { x: shortcutPortal.x - 125, y: shortcutPortal.y + 15, r: 66, phase: 0, period: 2.3, activeRatio: 0.56, kind: 'shortcut_field' },
      { x: shortcutPortal.x - 240, y: shortcutPortal.y + 55, r: 54, phase: 1.0, period: 2.3, activeRatio: 0.56, kind: 'shortcut_field' },
    );
    walls.push({ x: shortcutPortal.x - 75, y: shortcutPortal.y - 68, w: 22, h: 100, kind: 'shortcut_wall' });
  } else if (modifier === 'bait_economy') {
    // Tempting glowing bait orbs surrounded by pulsing shock rings
    const baitSpots = [
      { x: 510, y: 170 },
      { x: 860, y: 215 },
    ];
    for (const spot of baitSpots) {
      pickups.push({
        id: uid(),
        x: spot.x,
        y: spot.y,
        r: 15,
        kind: 'bait',
        value: 220,
        pulsePhase: rng() * Math.PI * 2,
        collected: false,
      });
      hazards.push({
        x: spot.x,
        y: spot.y,
        r: 68,
        phase: rng() * 1.5,
        period: 2.2,
        activeRatio: 0.45,
        kind: 'pulse_ring',
      });
    }
  } else if (modifier === 'forced_engagement') {
    requireClearToUnlock = true;
    shortcutPortal.unlocked = false;
    shortcutPortal.lockedByModifier = true;
    detourPortal.unlocked = false;
    detourPortal.lockedByModifier = true;
  } else if (modifier === 'focus_pulse') {
    focusRadius = 620;
    focusTimerSec = 26;
    hazards.push({
      x: 620,
      y: 360,
      r: 56,
      phase: 0.3,
      period: 2.6,
      activeRatio: 0.38,
      kind: 'pulse_ring',
    });
  } else if (modifier === 'counter_stance') {
    // Extra shielded sentinel guarding the center
    enemies.push(makeEnemy('counter', 720, 185, roomIndex, mode, true, rng));
  } else if (modifier === 'adaptive_mix') {
    hazards.push({
      x: 610,
      y: 230,
      r: 58,
      phase: 0,
      period: 2.5,
      activeRatio: 0.45,
      kind: 'pulse_ring',
    });
    hazards.push({
      x: 910,
      y: 470,
      r: 58,
      phase: 1.2,
      period: 2.5,
      activeRatio: 0.45,
      kind: 'pulse_ring',
    });
  }

  // On room 0, keep portals unlocked immediately so players can experiment with skipping vs clearing
  // On later rooms without forced_engagement, clearing 50%+ OR walking past allows choice, keeping shortcut temptation real!
  return {
    index: roomIndex,
    label,
    isBoss: false,
    spawnX,
    spawnY,
    walls,
    portals: [shortcutPortal, detourPortal],
    enemies,
    pickups,
    hazards,
    boss: null,
    modifier,
    focusRadius,
    focusTimerSec,
    requireClearToUnlock,
  };
}

function buildBossRoom(
  roomIndex: number,
  label: string,
  mode: GameMode,
  dominantPattern: BehaviorPattern,
  modifier: RoomModifier | null,
  rng: () => number,
): RoomBlueprint {
  const walls: Rect[] = [
    { x: 255, y: 180, w: 58, h: 90, kind: 'pillar' },
    { x: 255, y: ARENA_H - 270, w: 58, h: 90, kind: 'pillar' },
    { x: ARENA_W - 313, y: 180, w: 58, h: 90, kind: 'pillar' },
    { x: ARENA_W - 313, y: ARENA_H - 270, w: 58, h: 90, kind: 'pillar' },
  ];

  const maxHp = mode === 'overclock' ? 540 : 420;
  const boss: BossEntity = {
    active: true,
    name: 'MIRROR.exe',
    x: ARENA_W - 290,
    y: ARENA_H / 2,
    vx: 0,
    vy: 0,
    r: 36,
    hp: maxHp,
    maxHp,
    phase: 1,
    hitFlash: 0,
    patternTimer: 2.0,
    attackTimer: 1.4,
    dashTimer: 0,
    dashDirX: -1,
    dashDirY: 0,
    shieldActive: false,
    shieldTimer: 3.2,
    adaptedPattern: dominantPattern,
    orbitAngle: 0,
  };

  const pickups: Pickup[] = [
    { id: uid(), x: 600, y: 115, r: 12, kind: 'med', value: 1, pulsePhase: 0.4, collected: false },
    { id: uid(), x: 600, y: ARENA_H - 115, r: 12, kind: 'shard', value: 120, pulsePhase: 1.6, collected: false },
  ];

  const hazards: HazardZone[] = [];
  if (dominantPattern === 'reward_chasing') {
    pickups.push({
      id: uid(),
      x: ARENA_W / 2,
      y: ARENA_H / 2,
      r: 15,
      kind: 'bait',
      value: 250,
      pulsePhase: rng(),
      collected: false,
    });
    hazards.push({
      x: ARENA_W / 2,
      y: ARENA_H / 2,
      r: 72,
      phase: 0,
      period: 2.4,
      activeRatio: 0.42,
      kind: 'pulse_ring',
    });
  } else if (dominantPattern === 'shortcut_reliance') {
    hazards.push(
      { x: 480, y: 200, r: 62, phase: 0, period: 2.6, activeRatio: 0.45, kind: 'shortcut_field' },
      { x: 720, y: 520, r: 62, phase: 1.3, period: 2.6, activeRatio: 0.45, kind: 'shortcut_field' },
    );
  }

  return {
    index: roomIndex,
    label,
    isBoss: true,
    spawnX: 165,
    spawnY: ARENA_H / 2,
    walls,
    portals: [],
    enemies: [],
    pickups,
    hazards,
    boss,
    modifier: modifier ?? 'adaptive_mix',
    focusRadius: dominantPattern === 'over_exploration' ? 560 : null,
    focusTimerSec: dominantPattern === 'over_exploration' ? 40 : null,
    requireClearToUnlock: false,
  };
}
