export interface SrsCardState {
  id: string;
  conceptSlug: string;
  lessonTitle: string;
  prompt: string;
  answer: string;
  stability: number; // in days
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  dueAtMs: number;
  updatedAt: string;
}

export type ReviewRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export function createInitialSrsCard(
  conceptSlug: string,
  lessonTitle: string,
  prompt: string,
  answer: string,
  nowMs = Date.now()
): SrsCardState {
  return {
    id: `srs-${conceptSlug.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
    conceptSlug,
    lessonTitle,
    prompt,
    answer,
    stability: 1,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    dueAtMs: nowMs + 24 * 60 * 60 * 1000,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

/**
 * FSRS-inspired spaced repetition scheduler updating stability, difficulty, and next due timestamp.
 */
export function scheduleSrsReview(
  card: SrsCardState,
  rating: ReviewRating,
  nowMs = Date.now()
): SrsCardState {
  let { stability, difficulty, reps, lapses } = card;

  // Adjust difficulty (1 = easy, 10 = hard)
  const diffDelta = rating === 1 ? 1.4 : rating === 2 ? 0.5 : rating === 3 ? -0.2 : -0.8;
  difficulty = Math.max(1, Math.min(10, Number((difficulty + diffDelta).toFixed(2))));

  if (rating === 1) {
    lapses += 1;
    reps = 0;
    stability = Math.max(0.25, stability * 0.4);
  } else {
    reps += 1;
    const factor =
      rating === 2 ? 1.4 : rating === 3 ? 2.2 - difficulty * 0.06 : 3.0 - difficulty * 0.08;
    stability = Math.min(3650, Math.max(0.5, Number((stability * Math.max(1.15, factor)).toFixed(2))));
  }

  const intervalDays = rating === 1 ? 0.01 : stability; // ~15 minutes on lapse, otherwise stability days
  const dueAtMs = nowMs + Math.round(intervalDays * 24 * 60 * 60 * 1000);

  return {
    ...card,
    stability,
    difficulty,
    reps,
    lapses,
    dueAtMs,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export interface ConceptMastery {
  slug: string;
  label: string;
  subject: string;
  mastery: number; // 0..1
  confidence: number; // 0..1
  misconceptions: string[];
  preferredStyle: 'analogy' | 'example' | 'formal' | 'visual';
  updatedAt: string;
}

export function updateConceptMastery(
  existing: ConceptMastery | undefined,
  slug: string,
  label: string,
  subject: string,
  correct: boolean,
  misconceptionTag?: string
): ConceptMastery {
  const prevMastery = existing?.mastery ?? 0.35;
  const prevConf = existing?.confidence ?? 0.4;
  const nextMastery = correct
    ? Math.min(1, Number((prevMastery + (1 - prevMastery) * 0.45).toFixed(2)))
    : Math.max(0.1, Number((prevMastery * 0.72).toFixed(2)));
  const nextConf = Math.min(1, Number((prevConf + 0.15).toFixed(2)));

  const misconceptions = new Set(existing?.misconceptions ?? []);
  if (!correct && misconceptionTag) {
    misconceptions.add(misconceptionTag);
  }

  return {
    slug,
    label,
    subject,
    mastery: nextMastery,
    confidence: nextConf,
    misconceptions: Array.from(misconceptions).slice(0, 20),
    preferredStyle: existing?.preferredStyle ?? 'visual',
    updatedAt: new Date().toISOString(),
  };
}
