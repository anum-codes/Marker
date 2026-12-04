import React, { useState } from 'react';
import { Trash2, Download } from 'lucide-react';
import { LessonScript } from '../lib/lesson-schema/schema.ts';
import {
  ConceptMastery,
  ReviewRating,
  SrsCardState,
} from '../lib/learner-model/fsrs.ts';
import { UiLocale, getTranslations } from '../lib/i18n/translations.ts';

export const LibraryView: React.FC<{
  lessons: Array<{ lesson: LessonScript; progressPct: number; updatedAt: string }>;
  onOpenLesson: (lesson: LessonScript) => void;
  uiLocale: UiLocale;
}> = ({ lessons, onOpenLesson, uiLocale }) => {
  const t = getTranslations(uiLocale);
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t.navLibrary}</h1>
      {lessons.length === 0 ? (
        <div className="p-8 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-sm text-[#5C5850] dark:text-[#9AA5B1]">
          {t.noSavedLessons}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {lessons.map(({ lesson, progressPct }) => (
            <button
              key={lesson.id}
              type="button"
              dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}
              onClick={() => onOpenLesson(lesson)}
              className="text-start p-5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] hover:border-[#1D4ED8] cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <h2 className="font-semibold text-base">{lesson.metadata.title}</h2>
                <p className="text-xs text-[#5C5850] dark:text-[#9AA5B1] mt-1">
                  {lesson.metadata.subject} · {lesson.metadata.level}
                </p>
              </div>
              <div className="font-mono-tabular text-xs text-[#1D4ED8] dark:text-[#38BDF8]">
                {Math.round(progressPct)}
                {t.completeUnit}
              </div>
            </button>
          ))}
        </div>
      )}
    </main>
  );
};

export const ReviewsView: React.FC<{
  cards: SrsCardState[];
  onRateCard: (cardId: string, rating: ReviewRating) => void;
  uiLocale: UiLocale;
}> = ({ cards, onRateCard, uiLocale }) => {
  const t = getTranslations(uiLocale);
  const [revealed, setRevealed] = useState(false);
  const now = Date.now();
  const dueCards = cards.filter((c) => c.dueAtMs <= now);
  const activeCard = dueCards[0] ?? cards[0] ?? null;

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">{t.dueReviews}</h1>
        <span className="font-mono-tabular text-xs text-[#5C5850] dark:text-[#9AA5B1]">
          {dueCards.length} {t.dueLabel} · {cards.length} {t.totalLabel}
        </span>
      </div>

      {!activeCard ? (
        <div className="p-8 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-sm text-[#5C5850] dark:text-[#9AA5B1]">
          {t.noReviewsDue}
        </div>
      ) : (
        <div className="p-6 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] flex flex-col gap-4">
          <div className="text-xs text-[#5C5850] dark:text-[#9AA5B1] font-mono-tabular">
            {activeCard.lessonTitle} · {t.stabilityLabel} {activeCard.stability}d
          </div>
          <h2 className="text-lg font-semibold" dir="auto">
            {activeCard.prompt}
          </h2>

          {!revealed ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="self-start px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
            >
              {t.showAnswer}
            </button>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-xl bg-[#F2EFE9] dark:bg-[#222B32] text-sm" dir="auto">
                {activeCard.answer}
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                {(
                  [
                    { r: 1, label: t.rateAgain, color: 'border-[#C2410C] text-[#C2410C]' },
                    { r: 2, label: t.rateHard, color: 'border-[#E2DDD3] dark:border-[#2C363F]' },
                    { r: 3, label: t.rateGood, color: 'border-[#1D4ED8] text-[#1D4ED8]' },
                    { r: 4, label: t.rateEasy, color: 'border-[#15803D] text-[#15803D]' },
                  ] as Array<{ r: ReviewRating; label: string; color: string }>
                ).map((btn) => (
                  <button
                    key={btn.r}
                    type="button"
                    onClick={() => {
                      onRateCard(activeCard.id, btn.r);
                      setRevealed(false);
                    }}
                    className={`py-2.5 rounded-xl border font-semibold cursor-pointer ${btn.color}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
};

export const ProgressView: React.FC<{
  concepts: ConceptMastery[];
  onExportData: () => void;
  onClearData: () => void;
  uiLocale: UiLocale;
}> = ({ concepts, onExportData, onClearData, uiLocale }) => {
  const t = getTranslations(uiLocale);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold">{t.masteryMap}</h1>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onExportData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportMyData}
          </button>
          <button
            type="button"
            onClick={onClearData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#C2410C]/40 text-[#C2410C] font-medium cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clearLocalHistory}
          </button>
        </div>
      </div>

      {concepts.length === 0 ? (
        <div className="p-8 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-sm text-[#5C5850] dark:text-[#9AA5B1]">
          {t.noConceptsYet}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] overflow-hidden">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D] text-xs">
                <th className="px-4 py-3 font-semibold">{t.colConcept}</th>
                <th className="px-4 py-3 font-semibold">{t.colSubject}</th>
                <th className="px-4 py-3 font-semibold">{t.colMastery}</th>
                <th className="px-4 py-3 font-semibold">{t.colMisconceptions}</th>
              </tr>
            </thead>
            <tbody>
              {concepts.map((c) => (
                <tr key={c.slug} className="border-b last:border-b-0 border-[#E2DDD3]/70 dark:border-[#2C363F]/70">
                  <td className="px-4 py-3 font-medium" dir="auto">{c.label}</td>
                  <td className="px-4 py-3 text-xs text-[#5C5850] dark:text-[#9AA5B1]" dir="auto">{c.subject}</td>
                  <td className="px-4 py-3 font-mono-tabular font-semibold text-[#15803D] dark:text-[#4ADE80]">
                    {Math.round(c.mastery * 100)}%
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5C5850] dark:text-[#9AA5B1]" dir="auto">
                    {c.misconceptions.length > 0 ? c.misconceptions.join(', ') : t.noneRecorded}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
};
