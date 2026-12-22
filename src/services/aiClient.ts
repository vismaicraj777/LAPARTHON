import { BehaviorSummary, DirectorDecision } from '../types/game';
import { runLocalDirector, sanitizeDirectorDecision } from './localDirector';

const REMOTE_ENABLED = import.meta.env.VITE_ENABLE_REMOTE_AI === 'true';
const REQUEST_TIMEOUT_MS = 1800;

export async function requestAdaptation(
  summary: BehaviorSummary,
): Promise<DirectorDecision> {
  const localDecision = runLocalDirector(summary);

  if (!REMOTE_ENABLED) {
    return localDecision;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch('/api/director', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(summary),
      signal: controller.signal,
    });

    if (!response.ok) {
      return localDecision;
    }

    const payload: unknown = await response.json();
    return sanitizeDirectorDecision(payload, localDecision);
  } catch {
    return localDecision;
  } finally {
    window.clearTimeout(timer);
  }
}
