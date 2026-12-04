import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bug,
  Captions,
  CheckCircle2,
  Download,
  Maximize2,
  MessageSquarePlus,
  Mic,
  Pause,
  Play,
  Printer,
  RotateCcw,
  RotateCw,
  Send,
  Smartphone,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { Checkpoint, LessonScript, Scene } from '../lib/lesson-schema/schema.ts';
import {
  WordTiming,
  buildFallbackWordTimings,
  compileSceneTimeline,
} from '../lib/stage-engine/timeline.ts';
import {
  fetchSceneAudio,
  speakSegmentsWithWebSpeech,
  stopWebSpeech,
} from '../lib/tts/client-audio.ts';
import { stripVocalTags } from '../lib/tts/speech-text.ts';
import { downloadLessonMarkdown } from '../lib/export/notes-exporter.ts';
import { UiLocale, getTranslations } from '../lib/i18n/translations.ts';
import { StageCanvas } from './StageCanvas.tsx';

interface LessonPlayerProps {
  lesson: LessonScript | null;
  isStreaming: boolean;
  streamStatus: string;
  streamError: string | null;
  onBack: () => void;
  onRetry?: () => void;
  onLaunchTopic: (topic: string) => void;
  onCheckpointOutcome: (params: {
    conceptSlug: string;
    label: string;
    subject: string;
    correct: boolean;
    misconceptionTag?: string;
    prompt: string;
    answer: string;
    lessonTitle: string;
  }) => void;
  onSceneProgress: (sceneIdx: number, progressPct: number) => void;
  isDark: boolean;
  reducedMotion: boolean;
  uiLocale: UiLocale;
  voiceName?: string;
  onChangeVoiceName?: (voice: string) => void;
}

type SideTab = 'chapters' | 'transcript' | 'notes' | 'ask';

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  isStreaming,
  streamStatus,
  streamError,
  onBack,
  onRetry,
  onLaunchTopic,
  onCheckpointOutcome,
  onSceneProgress,
  isDark,
  reducedMotion,
  uiLocale,
  voiceName = 'Puck',
  onChangeVoiceName,
}) => {
  const t = getTranslations(uiLocale);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentTimeRef = useRef(0);

  const [sceneIdx, setSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [portraitMode, setPortraitMode] = useState(false);
  const debugAvailable =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';
  const [showDebug, setShowDebug] = useState(false);
  const [sideTab, setSideTab] = useState<SideTab>('transcript');
  const [sideOpen, setSideOpen] = useState(true);

  // Audio + Word Timings cache per sceneId
  const [audioByScene, setAudioByScene] = useState<
    Record<string, { url?: string; provider: string; wordTimings: WordTiming[]; durationMs?: number }>
  >({});
  const audioBySceneRef = useRef(audioByScene);
  audioBySceneRef.current = audioByScene;
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [syncDriftMs, setSyncDriftMs] = useState(0);

  // Interruption state
  const [interruptScene, setInterruptScene] = useState<Scene | null>(null);
  const [savedMainTimeMs, setSavedMainTimeMs] = useState(0);
  const [questionText, setQuestionText] = useState('');
  const [askingLoading, setAskingLoading] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  // Checkpoint state
  const [activeCheckpoint, setActiveCheckpoint] = useState<Checkpoint | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [shortAnswerText, setShortAnswerText] = useState('');
  const [checkpointFeedback, setCheckpointFeedback] = useState<{
    correct: boolean;
    message: string;
    showReTeach: boolean;
  } | null>(null);
  const [gradingShort, setGradingShort] = useState(false);
  const [lessonCompleted, setLessonCompleted] = useState(false);

  const activeMainScene = lesson?.scenes[sceneIdx] ?? null;
  const displayedScene = interruptScene ?? activeMainScene;

  const webSpeechSceneRef = useRef<string | null>(null);
  const webSpeechStateRef = useRef<{
    active: boolean;
    activeSegmentId: string | null;
    endedSegments: Set<string>;
    allEnded: boolean;
    lastEventPerf: number;
  }>({
    active: false,
    activeSegmentId: null,
    endedSegments: new Set(),
    allEnded: false,
    lastEventPerf: 0,
  });
  const [seekNonce, setSeekNonce] = useState(0);

  // Reset player state when lesson ID changes
  useEffect(() => {
    setSceneIdx(0);
    currentTimeRef.current = 0;
    setCurrentTimeMs(0);
    setInterruptScene(null);
    setActiveCheckpoint(null);
    setLessonCompleted(false);
    setAudioBlocked(false);
    setIsPlaying(true);
    webSpeechSceneRef.current = null;
    stopWebSpeech();
  }, [lesson?.id]);

  // Fetch & prefetch neural TTS for current + next scene
  useEffect(() => {
    if (!displayedScene || !lesson) return;
    let cancelled = false;

    const loadSceneAudio = async (scene: Scene, isCurrent: boolean) => {
      if (audioBySceneRef.current[scene.id]) return;

      // Safety fallback timeout only if neural TTS takes unusually long (> 22s)
      const timeoutId = isCurrent
        ? window.setTimeout(() => {
            if (cancelled) return;
            setAudioByScene((prev) => {
              if (prev[scene.id]) return prev;
              return {
                ...prev,
                [scene.id]: {
                  provider: 'webspeech-fallback',
                  wordTimings: buildFallbackWordTimings(scene),
                  durationMs: 0,
                },
              };
            });
          }, 22000)
        : undefined;

      try {
        const res = await fetchSceneAudio(scene.id, scene.narrationSegments, lesson.metadata.language, voiceName);
        if (timeoutId) clearTimeout(timeoutId);
        if (cancelled) return;
        const wordTimings =
          res.wordTimings.length > 0 ? res.wordTimings : buildFallbackWordTimings(scene);
        setAudioByScene((prev) => {
          const existing = prev[scene.id];
          if (
            existing &&
            !(
              existing.provider === 'webspeech-fallback' &&
              res.provider === 'gemini-tts' &&
              currentTimeRef.current < 1500
            )
          ) {
            return prev;
          }
          return {
            ...prev,
            [scene.id]: {
              url: res.audioUrl,
              provider: res.provider,
              wordTimings,
              durationMs: res.durationMs,
            },
          };
        });
        if (isCurrent && res.provider === 'gemini-tts' && !interruptScene) {
          const nextMain = lesson.scenes[sceneIdx + 1];
          if (nextMain) {
            void loadSceneAudio(nextMain, false);
          }
        }
      } catch {
        if (timeoutId) clearTimeout(timeoutId);
      }
    };

    void loadSceneAudio(displayedScene, true);

    return () => {
      cancelled = true;
    };
  }, [displayedScene?.id, lesson?.id, sceneIdx, interruptScene, voiceName]);

  const currentAudioInfo = displayedScene ? audioByScene[displayedScene.id] : undefined;
  const audioReady = Boolean(currentAudioInfo);

  const timeline = useMemo(() => {
    if (!displayedScene) return null;
    const timings =
      currentAudioInfo?.wordTimings && currentAudioInfo.wordTimings.length > 0
        ? currentAudioInfo.wordTimings
        : buildFallbackWordTimings(displayedScene);
    return compileSceneTimeline(displayedScene, timings, currentAudioInfo?.durationMs);
  }, [displayedScene, currentAudioInfo]);

  // Sync HTMLAudioElement OR single-shot Web Speech playback cleanly (never both at once)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !displayedScene) return;

    if (!currentAudioInfo) {
      // Wait for audio lookup before starting speech so Gemini WAV & Web Speech never overlap
      audio.pause();
      stopWebSpeech();
      webSpeechSceneRef.current = null;
      return;
    }

    if (currentAudioInfo.url) {
      stopWebSpeech();
      webSpeechSceneRef.current = null;
      webSpeechStateRef.current.active = false;
      if (audio.src !== currentAudioInfo.url) {
        audio.src = currentAudioInfo.url;
        audio.currentTime = currentTimeRef.current / 1000;
      }
      audio.playbackRate = playbackRate;
      audio.muted = muted;
      if (isPlaying && !activeCheckpoint && !lessonCompleted) {
        audio
          .play()
          .then(() => {
            setAudioBlocked(false);
          })
          .catch(() => {
            // Browser blocked autoplay after async streaming wait: pause and prompt user with 1 click
            if (!muted) {
              setAudioBlocked(true);
              setIsPlaying(false);
            }
          });
      } else {
        audio.pause();
      }
    } else {
      audio.pause();
      audio.removeAttribute('src');
      const speechKey = `${displayedScene.id}:${playbackRate}:${muted}`;
      if (isPlaying && !activeCheckpoint && !lessonCompleted && !muted) {
        if (webSpeechSceneRef.current !== speechKey) {
          webSpeechSceneRef.current = speechKey;
          // Resume from whichever segment matches currentTimeRef.current
          let startSegIdx = 0;
          if (timeline && timeline.wordTimings.length > 0 && currentTimeRef.current > 300) {
            const matchWt = timeline.wordTimings.find((w) => currentTimeRef.current <= w.endMs);
            if (matchWt) {
              const foundIdx = displayedScene.narrationSegments.findIndex((s) => s.id === matchWt.segmentId);
              if (foundIdx >= 0) startSegIdx = foundIdx;
            }
          }
          webSpeechStateRef.current = {
            active: true,
            activeSegmentId: displayedScene.narrationSegments[startSegIdx]?.id ?? null,
            endedSegments: new Set(displayedScene.narrationSegments.slice(0, startSegIdx).map((s) => s.id)),
            allEnded: false,
            lastEventPerf: performance.now(),
          };
          const started = speakSegmentsWithWebSpeech(
            displayedScene.narrationSegments,
            lesson?.metadata.language || 'en',
            playbackRate,
            muted,
            {
              startSegmentIndex: startSegIdx,
              onSegmentStart: (segId) => {
                webSpeechStateRef.current.activeSegmentId = segId;
                webSpeechStateRef.current.lastEventPerf = performance.now();
                const firstWt = timeline?.wordTimings.find((w) => w.segmentId === segId);
                if (firstWt && Math.abs(currentTimeRef.current - firstWt.startMs) > 220) {
                  currentTimeRef.current = firstWt.startMs;
                  setCurrentTimeMs(firstWt.startMs);
                }
              },
              onSegmentEnd: (segId) => {
                webSpeechStateRef.current.endedSegments.add(segId);
                webSpeechStateRef.current.lastEventPerf = performance.now();
              },
              onAllEnded: () => {
                webSpeechStateRef.current.allEnded = true;
                webSpeechStateRef.current.lastEventPerf = performance.now();
              },
            }
          );
          if (!started) {
            webSpeechStateRef.current.active = false;
          }
        }
      } else {
        webSpeechSceneRef.current = null;
        webSpeechStateRef.current.active = false;
        stopWebSpeech();
      }
    }
  }, [
    currentAudioInfo,
    displayedScene?.id,
    lesson?.metadata.language,
    isPlaying,
    playbackRate,
    muted,
    activeCheckpoint,
    lessonCompleted,
    timeline,
    seekNonce,
  ]);

  // Stop speech cleanly on unmount
  useEffect(() => {
    return () => {
      stopWebSpeech();
    };
  }, []);

  // Deterministic 60fps Master Clock loop (waits until audioReady so audio & stage start locked at t=0)
  useEffect(() => {
    if (!timeline || !audioReady || !isPlaying || activeCheckpoint || lessonCompleted) return;
    let rafId = 0;
    let lastPerf = performance.now();

    // Precompute segment end bounds for segment-locked WebSpeech pacing
    const segBounds = new Map<string, { startMs: number; endMs: number }>();
    for (const wt of timeline.wordTimings) {
      const existing = segBounds.get(wt.segmentId);
      if (!existing) {
        segBounds.set(wt.segmentId, { startMs: wt.startMs, endMs: wt.endMs });
      } else {
        existing.endMs = Math.max(existing.endMs, wt.endMs);
      }
    }

    const step = (now: number) => {
      const dt = (now - lastPerf) * playbackRate;
      lastPerf = now;
      const audio = audioRef.current;

      let next = currentTimeRef.current;
      const usingHtmlAudio = Boolean(audio && currentAudioInfo?.url);
      if (usingHtmlAudio && audio) {
        if (!audio.paused && Number.isFinite(audio.currentTime)) {
          const audioMs = audio.currentTime * 1000;
          setSyncDriftMs(Math.abs(audioMs - (currentTimeRef.current + dt)));
          next = audioMs;
        } else if (audio.ended) {
          next = timeline.totalDurationMs;
        } else {
          // Hold stage clock locked while HTMLAudio buffers so visuals never run ahead of voice
          setSyncDriftMs(0);
        }
      } else {
        let candidateNext = currentTimeRef.current + dt;
        const ws = webSpeechStateRef.current;
        if (ws.active && !muted) {
          const curSegId = ws.activeSegmentId;
          const curBound = curSegId ? segBounds.get(curSegId) : undefined;
          // Keep visual clock from racing past the currently spoken WebSpeech segment
          if (curBound && !ws.endedSegments.has(curSegId!) && candidateNext >= curBound.endMs - 90) {
            const waitedMs = now - ws.lastEventPerf;
            if (waitedMs < 14000) {
              candidateNext = Math.min(candidateNext, curBound.endMs - 90);
            }
          }
        }
        next = candidateNext;
        setSyncDriftMs(0);
      }

      const audioFinished = Boolean(currentAudioInfo?.url && audio?.ended);
      const htmlDurationMs =
        usingHtmlAudio && audio && Number.isFinite(audio.duration) && audio.duration > 0.4
          ? Math.round(audio.duration * 1000)
          : 0;
      const effectiveDuration = Math.max(
        timeline.totalDurationMs,
        htmlDurationMs || currentAudioInfo?.durationMs || 0
      );

      const wsStillSpeaking =
        !usingHtmlAudio &&
        webSpeechStateRef.current.active &&
        !muted &&
        !webSpeechStateRef.current.allEnded &&
        now - webSpeechStateRef.current.lastEventPerf < 14000;

      if (audioFinished || (next >= effectiveDuration && !wsStillSpeaking)) {
        if (interruptScene) {
          currentTimeRef.current = timeline.totalDurationMs;
          setCurrentTimeMs(timeline.totalDurationMs);
          setIsPlaying(false);
          stopWebSpeech();
          return;
        }
        if (activeMainScene?.checkpoint && !activeCheckpoint) {
          currentTimeRef.current = timeline.totalDurationMs;
          setCurrentTimeMs(timeline.totalDurationMs);
          setIsPlaying(false);
          stopWebSpeech();
          setActiveCheckpoint(activeMainScene.checkpoint);
          return;
        }
        if (lesson && sceneIdx < lesson.scenes.length - 1) {
          const nextIdx = sceneIdx + 1;
          stopWebSpeech();
          webSpeechSceneRef.current = null;
          webSpeechStateRef.current.active = false;
          currentTimeRef.current = 0;
          setCurrentTimeMs(0);
          setSceneIdx(nextIdx);
          onSceneProgress(nextIdx, ((nextIdx + 1) / lesson.scenes.length) * 100);
          return;
        }
        if (!isStreaming) {
          currentTimeRef.current = timeline.totalDurationMs;
          setCurrentTimeMs(timeline.totalDurationMs);
          setIsPlaying(false);
          stopWebSpeech();
          setLessonCompleted(true);
          onSceneProgress(sceneIdx, 100);
          return;
        }
        currentTimeRef.current = timeline.totalDurationMs;
        setCurrentTimeMs(timeline.totalDurationMs);
      } else {
        currentTimeRef.current = Math.min(effectiveDuration, next);
        setCurrentTimeMs(Math.min(effectiveDuration, next));
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    timeline,
    audioReady,
    isPlaying,
    playbackRate,
    muted,
    activeCheckpoint,
    lessonCompleted,
    interruptScene,
    activeMainScene,
    lesson,
    sceneIdx,
    isStreaming,
    currentAudioInfo?.url,
    currentAudioInfo?.durationMs,
    onSceneProgress,
  ]);

  const seekToMs = useCallback(
    (ms: number) => {
      if (!timeline) return;
      const clamped = Math.max(0, Math.min(timeline.totalDurationMs, ms));
      currentTimeRef.current = clamped;
      setCurrentTimeMs(clamped);
      if (audioRef.current && currentAudioInfo?.url) {
        audioRef.current.currentTime = clamped / 1000;
      } else {
        stopWebSpeech();
        webSpeechSceneRef.current = null;
        setSeekNonce((n) => n + 1);
      }
    },
    [timeline, currentAudioInfo?.url]
  );

  const togglePlay = useCallback(() => {
    if (activeCheckpoint || lessonCompleted) return;
    setIsPlaying((p) => {
      if (p) {
        webSpeechSceneRef.current = null;
        stopWebSpeech();
      }
      return !p;
    });
  }, [activeCheckpoint, lessonCompleted]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowLeft') {
        seekToMs(currentTimeMs - 10000);
      } else if (e.key === 'l' || e.key === 'L' || e.key === 'ArrowRight') {
        seekToMs(currentTimeMs + 10000);
      } else if (e.key === 'c' || e.key === 'C') {
        setShowCaptions((v) => !v);
      } else if (e.key === 'a' || e.key === 'A') {
        setSideOpen(true);
        setSideTab('ask');
        setIsPlaying(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, seekToMs, currentTimeMs]);

  const handleAskQuestion = async (overrideQuestion?: string) => {
    const q = (overrideQuestion ?? questionText).trim();
    if (!q || !activeMainScene || !lesson) return;
    setAskError(null);
    setAskingLoading(true);
    setIsPlaying(false);
    stopWebSpeech();
    if (!interruptScene) {
      setSavedMainTimeMs(currentTimeMs);
    }

    const spokenSoFar = activeMainScene.narrationSegments.map((s) => s.text).join(' ');

    try {
      const res = await fetch('/api/lessons/interrupt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonTitle: lesson.metadata.title,
          language: lesson.metadata.language,
          currentScene: activeMainScene,
          spokenSoFar,
          question: q,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.scene) {
        throw new Error(data.error || 'Could not answer right now.');
      }
      setInterruptScene(data.scene);
      currentTimeRef.current = 0;
      setCurrentTimeMs(0);
      setIsPlaying(true);
      setQuestionText('');
    } catch (err: any) {
      setAskError(err?.message || 'Unable to reach instructor right now.');
    } finally {
      setAskingLoading(false);
    }
  };

  const handleResumeFromInterrupt = () => {
    stopWebSpeech();
    setInterruptScene(null);
    currentTimeRef.current = savedMainTimeMs;
    setCurrentTimeMs(savedMainTimeMs);
    setIsPlaying(true);
  };

  const handleVoiceQuestion = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setAskError('Voice recognition unavailable in this browser; please type your question.');
      return;
    }
    setIsPlaying(false);
    stopWebSpeech();
    const rec = new SpeechRec();
    rec.lang = lesson?.metadata.language || 'en';
    rec.onresult = (ev: any) => {
      const spoken = ev.results?.[0]?.[0]?.transcript;
      if (spoken) {
        setQuestionText(spoken);
        void handleAskQuestion(spoken);
      }
    };
    rec.start();
  };

  const advanceAfterCheckpoint = () => {
    setActiveCheckpoint(null);
    setSelectedOptionId(null);
    setShortAnswerText('');
    setCheckpointFeedback(null);
    if (lesson && sceneIdx < lesson.scenes.length - 1) {
      const nextIdx = sceneIdx + 1;
      setSceneIdx(nextIdx);
      currentTimeRef.current = 0;
      setCurrentTimeMs(0);
      setIsPlaying(true);
      onSceneProgress(nextIdx, ((nextIdx + 1) / lesson.scenes.length) * 100);
    } else {
      setLessonCompleted(true);
      onSceneProgress(sceneIdx, 100);
    }
  };

  const handleOptionPick = (optId: string) => {
    if (!activeCheckpoint || !lesson) return;
    const opt = activeCheckpoint.options?.find((o) => o.id === optId);
    if (!opt) return;
    setSelectedOptionId(optId);
    setCheckpointFeedback({
      correct: opt.isCorrect,
      message: opt.feedback,
      showReTeach: !opt.isCorrect,
    });
    const correctOpt = activeCheckpoint.options?.find((o) => o.isCorrect);
    onCheckpointOutcome({
      conceptSlug: activeCheckpoint.conceptSlug,
      label: activeMainScene?.title || lesson.metadata.title,
      subject: lesson.metadata.subject,
      correct: opt.isCorrect,
      misconceptionTag: opt.misconceptionTag,
      prompt: activeCheckpoint.prompt,
      answer: correctOpt?.text || activeCheckpoint.reTeachTip,
      lessonTitle: lesson.metadata.title,
    });
  };

  const handleShortAnswerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCheckpoint || !shortAnswerText.trim() || !lesson) return;
    setGradingShort(true);
    try {
      const res = await fetch('/api/quiz/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: activeCheckpoint.prompt,
          expectedAnswer: activeCheckpoint.expectedAnswer || activeCheckpoint.reTeachTip,
          rubric: activeCheckpoint.rubric,
          userAnswer: shortAnswerText,
        }),
      });
      const data = await res.json();
      setCheckpointFeedback({
        correct: Boolean(data.isCorrect),
        message: data.feedback || 'Evaluated.',
        showReTeach: !data.isCorrect,
      });
      onCheckpointOutcome({
        conceptSlug: activeCheckpoint.conceptSlug,
        label: activeMainScene?.title || lesson.metadata.title,
        subject: lesson.metadata.subject,
        correct: Boolean(data.isCorrect),
        misconceptionTag: data.misconceptionTag,
        prompt: activeCheckpoint.prompt,
        answer: activeCheckpoint.expectedAnswer || activeCheckpoint.reTeachTip,
        lessonTitle: lesson.metadata.title,
      });
    } catch {
      setCheckpointFeedback({
        correct: true,
        message: activeCheckpoint.reTeachTip,
        showReTeach: false,
      });
    } finally {
      setGradingShort(false);
    }
  };

  // Current live caption segment + word-level highlight index (holds across brief pauses)
  const activeCaptionData = useMemo(() => {
    if (!displayedScene || !timeline) return null;
    let activeWt = timeline.wordTimings.find(
      (w) => currentTimeMs >= w.startMs && currentTimeMs <= w.endMs
    );
    if (!activeWt && timeline.wordTimings.length > 0) {
      for (let i = timeline.wordTimings.length - 1; i >= 0; i--) {
        if (currentTimeMs >= timeline.wordTimings[i].startMs) {
          activeWt = timeline.wordTimings[i];
          break;
        }
      }
    }
    const segId = activeWt?.segmentId ?? displayedScene.narrationSegments[0]?.id;
    const segWords = timeline.wordTimings.filter((w) => w.segmentId === segId);
    const rawText = displayedScene.narrationSegments.find((s) => s.id === segId)?.text ?? '';
    return {
      text: stripVocalTags(rawText),
      words: segWords,
      activeWordIndex: activeWt?.wordIndex ?? -1,
    };
  }, [displayedScene, timeline, currentTimeMs]);

  if (streamError) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="p-6 rounded-2xl border border-[#C2410C]/40 bg-white dark:bg-[#1C2329]">
          <h2 className="text-lg font-semibold mb-2">{t.unableToBuild}</h2>
          <p className="text-sm text-[#5C5850] dark:text-[#9AA5B1] mb-4">{streamError}</p>
          <div className="flex flex-wrap items-center gap-2.5">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer"
              >
                {t.tryAgain}
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] text-sm font-medium cursor-pointer"
            >
              {t.backToExplore}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Instant Skeleton State before Scene 1 streams in
  if (!lesson || !displayedScene || !timeline) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {t.back}
          </button>
          <span className="text-xs font-medium text-[#1D4ED8] dark:text-[#38BDF8]">
            {streamStatus || t.buildingStage}
          </span>
        </div>
        <div className="w-full aspect-video rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9] dark:bg-[#1C2329] p-8 flex flex-col justify-between animate-pulse">
          <div className="h-8 w-2/5 mx-auto rounded bg-black/10 dark:bg-white/10" />
          <div className="h-44 w-3/4 mx-auto rounded-xl bg-black/5 dark:bg-white/5" />
          <div className="h-4 w-1/3 mx-auto rounded bg-black/10 dark:bg-white/10" />
        </div>
      </div>
    );
  }

  return (
    <div ref={playerContainerRef} className="max-w-7xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-3">
      <audio
        ref={audioRef}
        hidden
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (displayedScene && Number.isFinite(el.duration) && el.duration > 0.4) {
            const realMs = Math.round(el.duration * 1000);
            setAudioByScene((prev) => {
              const cur = prev[displayedScene.id];
              if (!cur || Math.abs((cur.durationMs ?? 0) - realMs) < 35) return prev;
              return { ...prev, [displayedScene.id]: { ...cur, durationMs: realMs } };
            });
          }
        }}
      />

      {/* Sub-header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopWebSpeech();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            {t.back}
          </button>
          <div className="min-w-0" dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}>
            <h1 className="font-display text-base sm:text-lg font-bold truncate text-[#1A1916] dark:text-[#F3F5F7]">
              {lesson.metadata.title}
            </h1>
            <div className="text-xs text-[#5C5850] dark:text-[#9AA5B1] flex items-center gap-2 font-mono-tabular">
              <span>{lesson.metadata.subject}</span>
              <span aria-hidden="true">·</span>
              <span>
                {t.sceneWord} {sceneIdx + 1}/{lesson.scenes.length}
              </span>
              {isStreaming && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#1D4ED8] dark:text-[#38BDF8]">{streamStatus}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {interruptScene && (
            <button
              type="button"
              onClick={handleResumeFromInterrupt}
              className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.resumeLesson}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPortraitMode((v) => !v)}
            title="Toggle portrait/landscape board reflow"
            className="p-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-xs cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
          </button>
          {debugAvailable && (
            <button
              type="button"
              onClick={() => setShowDebug((v) => !v)}
              title="Toggle sync & layout inspector"
              className={`p-2 rounded-lg border text-xs cursor-pointer ${
                showDebug
                  ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8]'
                  : 'border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329]'
              }`}
            >
              <Bug className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSideOpen((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            {sideOpen ? t.hidePanel : t.showPanel}
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Stage + Collapsible Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className={sideOpen ? 'lg:col-span-8 flex flex-col gap-3' : 'lg:col-span-12 flex flex-col gap-3'}>
          <div className="relative flex justify-center">
            <div className={portraitMode ? 'w-full max-w-[420px]' : 'w-full'}>
              <StageCanvas
                scene={displayedScene}
                timeline={timeline}
                currentTimeMs={currentTimeMs}
                isDark={isDark}
                isPlaying={isPlaying && !activeCheckpoint && !lessonCompleted}
                portraitMode={portraitMode}
                reducedMotion={reducedMotion}
                showDebugOverlay={showDebug}
                syncDriftMs={syncDriftMs}
                audioProvider={currentAudioInfo?.provider || 'webspeech-fallback'}
              />
            </div>

            {/* Browser Autoplay Voice Unlock Overlay */}
            {audioBlocked && !activeCheckpoint && !lessonCompleted && (
              <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 z-15 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    const audio = audioRef.current;
                    setAudioBlocked(false);
                    if (audio && currentAudioInfo?.url) {
                      audio.currentTime = currentTimeRef.current / 1000;
                      void audio.play().catch(() => {});
                    }
                    setIsPlaying(true);
                  }}
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold shadow-lg cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  {t.playLessonWithVoice}
                </button>
              </div>
            )}

            {/* Checkpoint Overlay Card */}
            {activeCheckpoint && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center p-4 z-20 rounded-2xl">
                <div
                  dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}
                  className="max-w-lg w-full p-5 sm:p-6 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] shadow-lg flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between text-xs text-[#5C5850] dark:text-[#9AA5B1]">
                    <span className="font-semibold text-[#1D4ED8] dark:text-[#38BDF8]">
                      {t.checkForUnderstanding}
                    </span>
                    <button
                      type="button"
                      onClick={advanceAfterCheckpoint}
                      className="underline cursor-pointer"
                    >
                      {t.skip}
                    </button>
                  </div>
                  <h3 className="text-base font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
                    {activeCheckpoint.prompt}
                  </h3>

                  {activeCheckpoint.options && activeCheckpoint.options.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {activeCheckpoint.options.map((opt) => {
                        const isPicked = selectedOptionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleOptionPick(opt.id)}
                            className={`text-start px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer ${
                              isPicked
                                ? opt.isCorrect
                                  ? 'border-[#15803D] bg-[#15803D]/10 text-[#15803D] dark:text-[#4ADE80]'
                                  : 'border-[#C2410C] bg-[#C2410C]/10 text-[#C2410C] dark:text-[#FB923C]'
                                : 'border-[#E2DDD3] dark:border-[#2C363F] hover:bg-[#F2EFE9] dark:hover:bg-[#222B32]'
                            }`}
                          >
                            {opt.text}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <form onSubmit={handleShortAnswerSubmit} className="flex flex-col gap-2">
                      <textarea
                        value={shortAnswerText}
                        onChange={(e) => setShortAnswerText(e.target.value)}
                        rows={3}
                        placeholder={t.explainInOwnWords}
                        className="w-full p-3 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D] text-sm"
                      />
                      <button
                        type="submit"
                        disabled={gradingShort || !shortAnswerText.trim()}
                        className="self-end px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {gradingShort ? t.checking : t.checkAnswer}
                      </button>
                    </form>
                  )}

                  {checkpointFeedback && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs flex flex-col gap-2 ${
                        checkpointFeedback.correct
                          ? 'border-[#15803D]/40 bg-[#15803D]/8 text-[#1A1916] dark:text-[#F3F5F7]'
                          : 'border-[#C2410C]/40 bg-[#C2410C]/8 text-[#1A1916] dark:text-[#F3F5F7]'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {checkpointFeedback.correct ? (
                          <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#C2410C]" />
                        )}
                        <span>{checkpointFeedback.correct ? t.niceReasoning : t.revisitMisconception}</span>
                      </div>
                      <p className="leading-relaxed">{checkpointFeedback.message}</p>
                      {checkpointFeedback.showReTeach && (
                        <p className="font-medium text-[#1D4ED8] dark:text-[#38BDF8]">
                          {t.reTeachTip}: {activeCheckpoint.reTeachTip}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={advanceAfterCheckpoint}
                        className="self-end px-4 py-1.5 rounded-lg bg-[#1A1916] dark:bg-[#F3F5F7] text-white dark:text-[#14191D] font-semibold cursor-pointer"
                      >
                        {t.continueBtn}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Lesson Complete Summary Overlay */}
            {lessonCompleted && (
              <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-4 z-20 rounded-2xl">
                <div
                  dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}
                  className="max-w-lg w-full p-6 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] shadow-lg flex flex-col gap-4"
                >
                  <div className="flex items-center gap-2 text-[#15803D] dark:text-[#4ADE80] text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    {t.lessonComplete}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1A1916] dark:text-[#F3F5F7]">
                    {lesson.metadata.title}
                  </h3>
                  <p className="text-sm text-[#5C5850] dark:text-[#9AA5B1]">
                    {t.completedAllScenes}
                  </p>
                  {lesson.metadata.nextTopics.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="text-xs font-semibold text-[#5C5850] dark:text-[#9AA5B1]">
                        {t.whatToLearnNext}
                      </div>
                      {lesson.metadata.nextTopics.map((nt) => (
                        <button
                          key={nt}
                          type="button"
                          onClick={() => onLaunchTopic(nt)}
                          className="text-start px-3.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] hover:border-[#1D4ED8] text-xs font-medium cursor-pointer"
                        >
                          {nt}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => downloadLessonMarkdown(lesson)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] text-xs font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t.exportMarkdown}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLessonCompleted(false);
                        setSceneIdx(0);
                        currentTimeRef.current = 0;
                        setCurrentTimeMs(0);
                        if (audioRef.current) {
                          audioRef.current.currentTime = 0;
                        }
                        setIsPlaying(true);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                    >
                      {t.replayLesson}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Captions Strip with live word highlight */}
          {showCaptions && activeCaptionData && (
            <div
              className="px-4 py-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-sm text-center text-[#1A1916] dark:text-[#F3F5F7] leading-relaxed"
              dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}
              aria-live="polite"
            >
              {activeCaptionData.words.length > 0
                ? activeCaptionData.words.map((w, i) => {
                    const isSpokenNow = w.wordIndex === activeCaptionData.activeWordIndex;
                    const isPast =
                      activeCaptionData.activeWordIndex >= 0 &&
                      w.wordIndex < activeCaptionData.activeWordIndex;
                    return (
                      <span
                        key={`${w.segmentId}-${w.wordIndex}-${i}`}
                        className={`bidi-isolate ${
                          isSpokenNow
                            ? 'px-1 py-0.5 rounded bg-[#1D4ED8]/14 dark:bg-[#38BDF8]/20 text-[#1D4ED8] dark:text-[#38BDF8] font-semibold transition-colors'
                            : isPast
                            ? 'text-[#1A1916] dark:text-[#F3F5F7]'
                            : 'text-[#5C5850] dark:text-[#9AA5B1]'
                        }`}
                      >
                        {w.word}{' '}
                      </span>
                    );
                  })
                : activeCaptionData.text}
            </div>
          )}

          {/* Slim Instructor Transport Bar (kept strictly LTR for standard media scrubber direction) */}
          <div
            dir="ltr"
            className="px-3.5 py-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] flex flex-col gap-2"
          >
            <input
              type="range"
              min={0}
              max={timeline.totalDurationMs}
              value={Math.min(timeline.totalDurationMs, currentTimeMs)}
              onChange={(e) => seekToMs(Number(e.target.value))}
              aria-label="Lesson scene timeline"
              className="w-full accent-[#1D4ED8] cursor-pointer"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="p-2 rounded-lg bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D] cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => seekToMs(currentTimeMs - 10000)}
                  aria-label="Rewind 10 seconds"
                  className="p-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => seekToMs(currentTimeMs + 10000)}
                  aria-label="Forward 10 seconds"
                  className="p-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <span className="font-mono-tabular text-xs text-[#5C5850] dark:text-[#9AA5B1] ml-1">
                  {!audioReady ? (
                    <span className="text-[#1D4ED8] dark:text-[#38BDF8]">{t.preparingVoice}</span>
                  ) : (
                    <>
                      {(currentTimeMs / 1000).toFixed(1)}s / {(timeline.totalDurationMs / 1000).toFixed(1)}s
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {onChangeVoiceName && (
                  <select
                    value={voiceName}
                    onChange={(e) => {
                      const nextVoice = e.target.value;
                      stopWebSpeech();
                      if (audioRef.current) {
                        audioRef.current.pause();
                        audioRef.current.removeAttribute('src');
                      }
                      currentTimeRef.current = 0;
                      setCurrentTimeMs(0);
                      setAudioByScene({});
                      onChangeVoiceName(nextVoice);
                    }}
                    aria-label="Instructor voice"
                    className="px-2 py-1 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-transparent text-xs cursor-pointer"
                  >
                    <option value="Puck" className="text-black">Puck</option>
                    <option value="Zephyr" className="text-black">Zephyr</option>
                    <option value="Charon" className="text-black">Charon</option>
                    <option value="Kore" className="text-black">Kore</option>
                  </select>
                )}
                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  aria-label="Playback speed"
                  className="px-2 py-1 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-transparent text-xs font-mono-tabular cursor-pointer"
                >
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <option key={r} value={r} className="text-black">
                      {r}x
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowCaptions((v) => !v)}
                  aria-label="Toggle captions"
                  className={`p-2 rounded-lg cursor-pointer ${
                    showCaptions ? 'text-[#1D4ED8] dark:text-[#38BDF8]' : 'text-[#5C5850]'
                  }`}
                >
                  <Captions className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="p-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (playerContainerRef.current?.requestFullscreen) {
                      void playerContainerRef.current.requestFullscreen();
                    }
                  }}
                  aria-label="Fullscreen"
                  className="p-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSideOpen(true);
                    setSideTab('ask');
                    setIsPlaying(false);
                    stopWebSpeech();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2410C] dark:bg-[#FB923C] text-white dark:text-[#14191D] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  {t.askInstructor}
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Chapter Stepper Bar */}
          {lesson.scenes.length > 1 && (
            <div
              dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              {lesson.scenes.map((sc, idx) => {
                const isActive = idx === sceneIdx && !interruptScene;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      stopWebSpeech();
                      setInterruptScene(null);
                      setActiveCheckpoint(null);
                      setLessonCompleted(false);
                      setSceneIdx(idx);
                      currentTimeRef.current = 0;
                      setCurrentTimeMs(0);
                      setIsPlaying(true);
                    }}
                    className={`text-start px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#1D4ED8] dark:border-[#38BDF8] bg-[#1D4ED8]/8 dark:bg-[#38BDF8]/12 text-[#1A1916] dark:text-[#F3F5F7] font-semibold'
                        : 'border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-[#5C5850] dark:text-[#9AA5B1] hover:border-[#1D4ED8]/50'
                    }`}
                  >
                    <div className="font-mono-tabular text-[10px] opacity-75">
                      {t.sceneWord} {idx + 1}
                    </div>
                    <div className="truncate">{sc.title}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Collapsible Side Panel */}
        {sideOpen && (
          <aside className="lg:col-span-4 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] flex flex-col h-[520px] overflow-hidden">
            <div className="flex items-center border-b border-[#E2DDD3] dark:border-[#2C363F] text-xs font-medium">
              {(
                [
                  { id: 'transcript', label: t.transcript },
                  { id: 'chapters', label: t.chapters },
                  { id: 'notes', label: t.notes },
                  { id: 'ask', label: t.askInstructor },
                ] as Array<{ id: SideTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSideTab(tab.id)}
                  className={`flex-1 py-2.5 text-center border-b-2 transition-colors cursor-pointer ${
                    sideTab === tab.id
                      ? 'border-[#1D4ED8] dark:border-[#38BDF8] text-[#1A1916] dark:text-[#F3F5F7]'
                      : 'border-transparent text-[#5C5850] dark:text-[#9AA5B1]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-4 text-sm">
              {sideTab === 'transcript' && (
                <div className="flex flex-col gap-3" dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}>
                  {displayedScene.narrationSegments.map((seg) => {
                    const segFirstWord = timeline.wordTimings.find((w) => w.segmentId === seg.id);
                    const isActiveSeg =
                      segFirstWord &&
                      currentTimeMs >= segFirstWord.startMs &&
                      currentTimeMs <=
                        (timeline.wordTimings.filter((w) => w.segmentId === seg.id).pop()?.endMs ?? 999999);
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => {
                          if (segFirstWord) seekToMs(segFirstWord.startMs);
                        }}
                        className={`text-start p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isActiveSeg
                            ? 'border-[#1D4ED8]/40 bg-[#1D4ED8]/8 text-[#1A1916] dark:text-[#F3F5F7]'
                            : 'border-transparent hover:bg-[#F2EFE9]/60 dark:hover:bg-[#222B32] text-[#5C5850] dark:text-[#9AA5B1]'
                        }`}
                      >
                        {stripVocalTags(seg.text)}
                      </button>
                    );
                  })}
                </div>
              )}

              {sideTab === 'chapters' && (
                <div className="flex flex-col gap-2" dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}>
                  {lesson.scenes.map((sc, idx) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        stopWebSpeech();
                        setInterruptScene(null);
                        setSceneIdx(idx);
                        currentTimeRef.current = 0;
                        setCurrentTimeMs(0);
                        setIsPlaying(true);
                      }}
                      className={`text-start px-3 py-2.5 rounded-xl border text-xs cursor-pointer ${
                        idx === sceneIdx && !interruptScene
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 font-semibold text-[#1A1916] dark:text-[#F3F5F7]'
                          : 'border-[#E2DDD3] dark:border-[#2C363F] text-[#5C5850] dark:text-[#9AA5B1]'
                      }`}
                    >
                      <div className="font-mono-tabular text-[11px] opacity-70">{t.sceneWord} {idx + 1}</div>
                      <div>{sc.title}</div>
                    </button>
                  ))}
                </div>
              )}

              {sideTab === 'notes' && (
                <div className="flex flex-col gap-4 text-xs" dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadLessonMarkdown(lesson)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t.exportMarkdown}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] font-medium cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      {t.printPdf}
                    </button>
                  </div>

                  {lesson.metadata.uncertaintyNote && (
                    <div className="p-3 rounded-lg border border-[#C2410C]/35 bg-[#C2410C]/8">
                      <span className="font-semibold">{t.accuracyNote}: </span>
                      {lesson.metadata.uncertaintyNote}
                    </div>
                  )}

                  <div>
                    <div className="font-semibold mb-1.5 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" />
                      {t.boardVisualDescriptions}
                    </div>
                    <ul className="list-disc ps-4 flex flex-col gap-1 text-[#5C5850] dark:text-[#9AA5B1]">
                      {displayedScene.elements.map((el) => (
                        <li key={el.id}>{el.altText}</li>
                      ))}
                    </ul>
                  </div>

                  {lesson.metadata.sources.length > 0 && (
                    <div>
                      <div className="font-semibold mb-1.5">{t.sourcesFurtherReading}</div>
                      <ul className="flex flex-col gap-1.5 text-[#5C5850] dark:text-[#9AA5B1]">
                        {lesson.metadata.sources.map((src, i) => (
                          <li key={i}>
                            <span className="font-medium text-[#1A1916] dark:text-[#F3F5F7]">
                              {src.title}
                            </span>{' '}
                            ({src.publisher}){src.note ? ` — ${src.note}` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {sideTab === 'ask' && (
                <div className="flex flex-col gap-3 text-xs">
                  <p className="text-[#5C5850] dark:text-[#9AA5B1]">
                    {t.askInstructionHint}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      t.quickAskSimpler,
                      t.quickAskExample,
                      t.quickAskWhy,
                      t.quickAskAnalogy,
                    ].map((qa) => (
                      <button
                        key={qa}
                        type="button"
                        disabled={askingLoading}
                        onClick={() => void handleAskQuestion(qa)}
                        className="px-2.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] hover:border-[#1D4ED8] text-start font-medium cursor-pointer"
                      >
                        {qa}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAskQuestion();
                    }}
                    className="flex flex-col gap-2 mt-1"
                  >
                    <textarea
                      rows={3}
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder={t.askFollowUpPlaceholder}
                      dir="auto"
                      className="w-full p-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D] text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleVoiceQuestion}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        {t.voiceAsk}
                      </button>
                      <button
                        type="submit"
                        disabled={askingLoading || !questionText.trim()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white font-semibold cursor-pointer disabled:opacity-40"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {askingLoading ? t.drawingAnswer : t.askInstructor}
                      </button>
                    </div>
                  </form>
                  {askError && <p className="text-[#C2410C]">{askError}</p>}
                  {interruptScene && (
                    <button
                      type="button"
                      onClick={handleResumeFromInterrupt}
                      className="w-full py-2 rounded-lg bg-[#15803D] text-white font-semibold cursor-pointer"
                    >
                      {t.resumeLesson}
                    </button>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
