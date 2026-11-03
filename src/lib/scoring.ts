import type { CriterionId, Scores } from "./types";
import { clamp, similarity } from "./utils";

/** Score global sur 100, pondéré par les réglages. */
export function totalScore(scores: Scores, weights: Record<CriterionId, number>): number {
  let sum = 0;
  let w = 0;
  for (const k of Object.keys(weights) as CriterionId[]) {
    sum += clamp(scores[k] ?? 0, 0, 10) * weights[k];
    w += weights[k];
  }
  return w ? Math.round((sum / w) * 10 * 10) / 10 : 0;
}

/** Pénalité de nouveauté : une idée trop proche d'une idée déjà testée perd des points. */
export function noveltyPenalty(title: string, pastTitles: string[]): { penalty: number; closest: string | null } {
  let best = 0;
  let closest: string | null = null;
  for (const p of pastTitles) {
    const s = similarity(title, p);
    if (s > best) {
      best = s;
      closest = p;
    }
  }
  const penalty = best >= 0.5 ? 40 : best >= 0.3 ? 15 : 0;
  return { penalty, closest: penalty ? closest : null };
}

export function scoreTone(total: number): "high" | "mid" | "low" {
  return total >= 70 ? "high" : total >= 55 ? "mid" : "low";
}
