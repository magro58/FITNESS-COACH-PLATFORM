// Derives a single "sustainability" percentile from FatigueRecoveryEntry
// answers, instead of plotting them as a time series: energy/recovery/
// sleepQuality/motivation count as-is (higher = better), fatigue/stress/
// difficulty are inverted (higher reported value = worse), all on the
// survey's 1-10 scale, then averaged into a 0-100 score.

interface FatigueEntryLike {
  fatigue: number | null;
  energy: number | null;
  recovery: number | null;
  sleepQuality: number | null;
  stress: number | null;
  difficulty: number | null;
  motivation: number | null;
}

const POSITIVE_KEYS = ["energy", "recovery", "sleepQuality", "motivation"] as const;
const NEGATIVE_KEYS = ["fatigue", "stress", "difficulty"] as const;

export interface SustainabilityResult {
  score: number;
  label: string;
  entryCount: number;
}

export function computeSustainability(entries: FatigueEntryLike[]): SustainabilityResult | null {
  const values: number[] = [];
  for (const entry of entries) {
    for (const key of POSITIVE_KEYS) {
      const v = entry[key];
      if (v != null) values.push(v);
    }
    for (const key of NEGATIVE_KEYS) {
      const v = entry[key];
      if (v != null) values.push(11 - v);
    }
  }
  if (values.length === 0) return null;

  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const score = Math.round(((avg - 1) / 9) * 100);
  return { score, label: sustainabilityLabel(score), entryCount: entries.length };
}

export type SustainabilityStatus = "good" | "warning" | "critical";

export function sustainabilityLabel(score: number): string {
  if (score >= 70) return "Buona";
  if (score >= 45) return "Da monitorare";
  return "Critica";
}

export function sustainabilityStatus(score: number): SustainabilityStatus {
  if (score >= 70) return "good";
  if (score >= 45) return "warning";
  return "critical";
}
