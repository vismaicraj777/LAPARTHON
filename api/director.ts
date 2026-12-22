// Vercel / Node serverless function for optional remote AI Director.
// Keeps GEMINI_API_KEY strictly server-side and returns bounded, validated JSON.

const ALLOWED_PATTERNS = new Set([
  'shortcut_reliance',
  'attack_spam',
  'reward_chasing',
  'enemy_avoidance',
  'over_exploration',
  'balanced_play',
]);

const ALLOWED_MODIFIERS = new Set([
  'shortcut_hazard',
  'counter_stance',
  'bait_economy',
  'forced_engagement',
  'focus_pulse',
  'adaptive_mix',
]);

const ALLOWED_DIFFICULTIES = new Set(['low', 'medium', 'high']);

interface ReqLike {
  method?: string;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

function toSafeInt(val: unknown, max = 9999): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(max, Math.round(n)));
}

export default async function handler(req: ReqLike, res: ResLike) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Remote AI not configured; use local director' });
  }

  const rawBody =
    typeof req.body === 'string'
      ? JSON.parse(req.body)
      : (req.body as Record<string, unknown> | undefined) ?? {};

  const compactSummary = {
    roomIndex: toSafeInt(rawBody.roomIndex, 10),
    shortcutEntries: toSafeInt(rawBody.shortcutEntries, 100),
    detourEntries: toSafeInt(rawBody.detourEntries, 100),
    attacksFired: toSafeInt(rawBody.attacksFired, 5000),
    attacksHit: toSafeInt(rawBody.attacksHit, 5000),
    spamBursts: toSafeInt(rawBody.spamBursts, 200),
    dashesUsed: toSafeInt(rawBody.dashesUsed, 1000),
    rewardsGrabbed: toSafeInt(rawBody.rewardsGrabbed, 200),
    baitGrabbed: toSafeInt(rawBody.baitGrabbed, 200),
    enemiesKilled: toSafeInt(rawBody.enemiesKilled, 500),
    enemiesBypassed: toSafeInt(rawBody.enemiesBypassed, 500),
    roomTimeSec: toSafeInt(rawBody.roomTimeSec, 3600),
    cornerTimeSec: toSafeInt(rawBody.cornerTimeSec, 3600),
    damageTaken: toSafeInt(rawBody.damageTaken, 200),
  };

  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const prompt = [
    'You are the adaptive game director for LOOP.exe, a neon roguelike about breaking repetitive habits.',
    'Analyze this numeric player behavior summary and respond ONLY with strict JSON:',
    '{"pattern": string, "modifier": string, "difficulty": string, "message": string}',
    'Allowed pattern values: shortcut_reliance, attack_spam, reward_chasing, enemy_avoidance, over_exploration, balanced_play.',
    'Allowed modifier values: shortcut_hazard, counter_stance, bait_economy, forced_engagement, focus_pulse, adaptive_mix.',
    'Allowed difficulty values: low, medium, high.',
    'message must be <= 65 characters, atmospheric, subtle, never preachy.',
    `Player summary: ${JSON.stringify(compactSummary)}`,
  ].join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 120,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'Upstream model failed' });
    }

    const data = (await upstream.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(text) as Record<string, unknown>;

    const pattern = String(parsed.pattern ?? '');
    const modifier = String(parsed.modifier ?? '');
    const difficulty = String(parsed.difficulty ?? '');
    const message = String(parsed.message ?? '').trim().slice(0, 80);

    if (
      !ALLOWED_PATTERNS.has(pattern) ||
      !ALLOWED_MODIFIERS.has(modifier) ||
      !ALLOWED_DIFFICULTIES.has(difficulty) ||
      message.length < 4
    ) {
      return res.status(422).json({ error: 'Invalid model output schema' });
    }

    return res.status(200).json({ pattern, modifier, difficulty, message });
  } catch {
    return res.status(502).json({ error: 'Failed to query remote AI' });
  }
}
