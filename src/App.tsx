import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { LessonScript, Scene } from './lib/lesson-schema/schema.ts';
import {
  ConceptMastery,
  ReviewRating,
  SrsCardState,
  createInitialSrsCard,
  scheduleSrsReview,
  updateConceptMastery,
} from './lib/learner-model/fsrs.ts';
import {
  loadLearnerDataFromCloud,
  saveConceptToCloud,
  saveLessonToCloud,
  saveSrsCardToCloud,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './lib/firebase/client.ts';
import { UiLocale, getTranslations, isRtlLocale } from './lib/i18n/translations.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { AppView, TopBar } from './components/TopBar.tsx';
import { HomeStudio } from './components/HomeStudio.tsx';
import { LessonPlayer } from './components/LessonPlayer.tsx';
import { LibraryView, ProgressView, ReviewsView } from './components/LearnerViews.tsx';

const LOCAL_STORAGE_KEY = 'marker_learner_state_v1';

interface SavedLessonEntry {
  lesson: LessonScript;
  currentSceneIdx: number;
  progressPct: number;
  updatedAt: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<AppView>('explore');
  const [isDark, setIsDark] = useState(false);
  const [uiLocale, setUiLocale] = useState<UiLocale>('en');
  const [lessonLanguage, setLessonLanguage] = useState<string>('en');
  const [voiceName, setVoiceName] = useState<string>('Puck');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dyslexiaFont, setDyslexiaFont] = useState(false);

  const [savedLessons, setSavedLessons] = useState<SavedLessonEntry[]>([]);
  const [concepts, setConcepts] = useState<ConceptMastery[]>([]);
  const [srsCards, setSrsCards] = useState<SrsCardState[]>([]);

  const [activeLesson, setActiveLesson] = useState<LessonScript | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamStatus, setStreamStatus] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [lastTopicParams, setLastTopicParams] = useState<{
    topic: string;
    level: string;
    goal: string;
    language: string;
    focusNote?: string;
    voiceName?: string;
  } | null>(null);

  // Restore anonymous local state on first mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.savedLessons)) setSavedLessons(parsed.savedLessons);
        if (Array.isArray(parsed.concepts)) setConcepts(parsed.concepts);
        if (Array.isArray(parsed.srsCards)) setSrsCards(parsed.srsCards);
        if (parsed.theme === 'chalkboard') setIsDark(true);
        if (typeof parsed.uiLocale === 'string') setUiLocale(parsed.uiLocale as UiLocale);
        if (typeof parsed.lessonLanguage === 'string') setLessonLanguage(parsed.lessonLanguage);
        if (typeof parsed.voiceName === 'string') setVoiceName(parsed.voiceName);
      }
    } catch {
      // ignore corrupt cache
    }
  }, []);

  // Persist local state
  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_STORAGE_KEY,
        JSON.stringify({
          savedLessons: savedLessons.slice(0, 12),
          concepts,
          srsCards,
          theme: isDark ? 'chalkboard' : 'paper',
          uiLocale,
          lessonLanguage,
          voiceName,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [savedLessons, concepts, srsCards, isDark, uiLocale, lessonLanguage, voiceName]);

  // Sync HTML .dark class, lang, and RTL dir attribute
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    root.lang = uiLocale;
    root.dir = isRtlLocale(uiLocale) ? 'rtl' : 'ltr';
  }, [isDark, uiLocale]);

  const handleSelectModeLocale = (nextLocale: UiLocale) => {
    setUiLocale(nextLocale);
    setLessonLanguage(nextLocale);
  };

  // Firebase Auth listener & cloud merge
  useEffect(() => {
    return subscribeAuth(async (u) => {
      setUser(u);
      if (u) {
        try {
          await saveUserProfile(u.uid, {
            displayName: u.displayName || undefined,
            preferredLanguage: uiLocale,
            uiLocale,
            theme: isDark ? 'chalkboard' : 'paper',
            reducedMotion,
            dyslexiaFont,
            fontScale: 1,
          });
          const cloud = await loadLearnerDataFromCloud(u.uid);
          if (cloud.lessons.length > 0) {
            setSavedLessons((prev) => {
              const map = new Map<string, SavedLessonEntry>();
              prev.forEach((p) => map.set(p.lesson.id, p));
              cloud.lessons.forEach((c) => map.set(c.lesson.id, c));
              return Array.from(map.values());
            });
          }
          if (cloud.concepts.length > 0) setConcepts(cloud.concepts);
          if (cloud.srsCards.length > 0) setSrsCards(cloud.srsCards);
        } catch (err) {
          console.warn('Cloud sync warning:', err);
        }
      }
    });
  }, []);

  const upsertSavedLesson = (lesson: LessonScript, sceneIdx = 0, progressPct = 0) => {
    const entry: SavedLessonEntry = {
      lesson,
      currentSceneIdx: sceneIdx,
      progressPct,
      updatedAt: new Date().toISOString(),
    };
    setSavedLessons((prev) => [entry, ...prev.filter((p) => p.lesson.id !== lesson.id)]);
    if (user) {
      void saveLessonToCloud(user.uid, lesson, sceneIdx, progressPct);
    }
  };

  const handleOpenFixture = (lesson: LessonScript) => {
    setStreamError(null);
    setIsStreaming(false);
    setActiveLesson(lesson);
    setView('player');
    upsertSavedLesson(lesson, 0, 10);
  };

  const handleStartTopic = async (params: {
    topic: string;
    level: string;
    goal: string;
    language: string;
    focusNote?: string;
    voiceName?: string;
  }) => {
    const t = getTranslations(uiLocale);
    const activeVoice = params.voiceName || voiceName;
    setLastTopicParams({ ...params, voiceName: activeVoice });
    setView('player');
    setActiveLesson(null);
    setStreamError(null);
    setIsStreaming(true);
    setStreamStatus(t.analyzingTopic);

    const streamedScenes: Scene[] = [];
    const stableStreamId = `stream-${Date.now().toString(36)}`;
    let planMeta: LessonScript['metadata'] = {
      topic: params.topic,
      title: params.topic,
      subject: 'General',
      language: params.language,
      rtl: ['ur', 'ar'].includes(params.language),
      level: params.level,
      assumedPrerequisites: [],
      nextTopics: [],
      sources: [],
      verified: true,
    };

    try {
      const response = await fetch('/api/lessons/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, voiceName: activeVoice }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const block of parts) {
          const lines = block.split('\n');
          let eventName = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) eventName = line.slice(7).trim();
            if (line.startsWith('data: ')) dataStr += line.slice(6);
          }
          if (!dataStr) continue;
          const payload = JSON.parse(dataStr);

          if (eventName === 'refusal') {
            setStreamError(payload.message);
            setIsStreaming(false);
            return;
          } else if (eventName === 'error') {
            setStreamError(payload.message);
            setIsStreaming(false);
            return;
          } else if (eventName === 'plan') {
            planMeta = { ...planMeta, ...payload };
            setStreamStatus(t.animatingSceneOne);
          } else if (eventName === 'scene') {
            const scene = payload as Scene;
            streamedScenes.push(scene);
            // Prefetch TTS audio immediately so playback transitions are instant
            import('./lib/tts/client-audio.ts').then(({ fetchSceneAudio }) => {
              void fetchSceneAudio(scene.id, scene.narrationSegments, planMeta.language, activeVoice);
            });
            const partial: LessonScript = {
              schemaVersion: '1.0',
              id: stableStreamId,
              metadata: planMeta,
              chapters: streamedScenes.map((s, idx) => ({
                id: s.chapterId,
                title: `${idx + 1}. ${s.title}`,
                sceneIds: [s.id],
              })),
              scenes: [...streamedScenes],
            };
            setActiveLesson(partial);
            setStreamStatus(`${t.streamingScene} ${streamedScenes.length}...`);
          } else if (eventName === 'done' && payload.lesson) {
            const finalLesson: LessonScript = {
              ...(payload.lesson as LessonScript),
              id: stableStreamId,
            };
            setActiveLesson(finalLesson);
            setIsStreaming(false);
            setStreamStatus('');
            upsertSavedLesson(finalLesson, 0, 15);
          }
        }
      }
      setIsStreaming(false);
    } catch (err: any) {
      setStreamError(err?.message || 'Failed to stream lesson.');
      setIsStreaming(false);
    }
  };

  const handleCheckpointOutcome = (outcome: {
    conceptSlug: string;
    label: string;
    subject: string;
    correct: boolean;
    misconceptionTag?: string;
    prompt: string;
    answer: string;
    lessonTitle: string;
  }) => {
    setConcepts((prev) => {
      const existing = prev.find((c) => c.slug === outcome.conceptSlug);
      const updated = updateConceptMastery(
        existing,
        outcome.conceptSlug,
        outcome.label,
        outcome.subject,
        outcome.correct,
        outcome.misconceptionTag
      );
      if (user) void saveConceptToCloud(user.uid, updated);
      return [updated, ...prev.filter((c) => c.slug !== outcome.conceptSlug)];
    });

    setSrsCards((prev) => {
      const existingCard = prev.find((c) => c.conceptSlug === outcome.conceptSlug);
      const baseCard =
        existingCard ??
        createInitialSrsCard(
          outcome.conceptSlug,
          outcome.lessonTitle,
          outcome.prompt,
          outcome.answer
        );
      const scheduled = scheduleSrsReview(baseCard, outcome.correct ? 3 : 1);
      if (user) void saveSrsCardToCloud(user.uid, scheduled);
      return [scheduled, ...prev.filter((c) => c.id !== scheduled.id)];
    });
  };

  const handleRateSrsCard = (cardId: string, rating: ReviewRating) => {
    setSrsCards((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const next = scheduleSrsReview(c, rating);
        if (user) void saveSrsCardToCloud(user.uid, next);
        return next;
      })
    );
  };

  const dueCount = srsCards.filter((c) => c.dueAtMs <= Date.now()).length;

  return (
    <ErrorBoundary>
      <div
        className={`min-h-screen bg-[#FAF8F3] dark:bg-[#14191D] text-[#1A1916] dark:text-[#F3F5F7] transition-colors ${
          dyslexiaFont ? 'dyslexia-mode' : ''
        }`}
      >
        <TopBar
          activeView={view}
          onNavigate={setView}
          user={user}
          onSignIn={() => void signInWithGoogle()}
          onSignOut={() => void signOutUser()}
          uiLocale={uiLocale}
        />

        {view === 'explore' && (
          <HomeStudio
            onStartTopic={(p) => void handleStartTopic(p)}
            onOpenFixture={handleOpenFixture}
            recentLessons={savedLessons}
            dueReviewCount={dueCount}
            onOpenReviews={() => setView('reviews')}
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            uiLocale={uiLocale}
            onChangeUiLocale={handleSelectModeLocale}
            lessonLanguage={lessonLanguage}
            onChangeLessonLanguage={setLessonLanguage}
            voiceName={voiceName}
            onChangeVoiceName={setVoiceName}
            reducedMotion={reducedMotion}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            dyslexiaFont={dyslexiaFont}
            onToggleDyslexiaFont={() => setDyslexiaFont((v) => !v)}
          />
        )}

        {view === 'player' && (
          <LessonPlayer
            lesson={activeLesson}
            isStreaming={isStreaming}
            streamStatus={streamStatus}
            streamError={streamError}
            onBack={() => setView('explore')}
            onRetry={lastTopicParams ? () => void handleStartTopic(lastTopicParams) : undefined}
            onLaunchTopic={(topic) =>
              void handleStartTopic({
                topic,
                level: lastTopicParams?.level || 'high-school',
                goal: 'Deep intuitive understanding',
                language: activeLesson?.metadata.language || 'en',
                voiceName,
              })
            }
            onCheckpointOutcome={handleCheckpointOutcome}
            onSceneProgress={(idx, pct) => {
              if (activeLesson) upsertSavedLesson(activeLesson, idx, pct);
            }}
            isDark={isDark}
            reducedMotion={reducedMotion}
            uiLocale={uiLocale}
            voiceName={voiceName}
            onChangeVoiceName={setVoiceName}
          />
        )}

        {view === 'library' && (
          <LibraryView
            lessons={savedLessons}
            onOpenLesson={handleOpenFixture}
            uiLocale={uiLocale}
          />
        )}

        {view === 'reviews' && (
          <ReviewsView
            cards={srsCards}
            onRateCard={handleRateSrsCard}
            uiLocale={uiLocale}
          />
        )}

        {view === 'progress' && (
          <ProgressView
            concepts={concepts}
            onExportData={() => {
              const payload = JSON.stringify({ savedLessons, concepts, srsCards }, null, 2);
              const blob = new Blob([payload], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'marker-learner-export.json';
              a.click();
              URL.revokeObjectURL(url);
            }}
            onClearData={() => {
              setSavedLessons([]);
              setConcepts([]);
              setSrsCards([]);
              localStorage.removeItem(LOCAL_STORAGE_KEY);
            }}
            uiLocale={uiLocale}
          />
        )}

        <OfflineIndicator uiLocale={uiLocale} />
      </div>
    </ErrorBoundary>
  );
}
