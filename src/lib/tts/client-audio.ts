import { NarrationSegment } from '../lesson-schema/schema.ts';
import { WordTiming } from '../stage-engine/timeline.ts';
import { cleanForSpeech, stripVocalTags } from './speech-text.ts';

export interface SynthesizedSceneAudio {
  provider: 'gemini-tts' | 'webspeech-fallback';
  audioUrl?: string;
  wordTimings: WordTiming[];
  durationMs: number;
}

const pendingAudioRequests = new Map<string, Promise<SynthesizedSceneAudio>>();
let activeSpeechSessionId = 0;
let retainedUtterances: SpeechSynthesisUtterance[] = [];

function pickBestVoice(langCode: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const prefix = langCode.split('-')[0].toLowerCase();
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  const pool = matching.length > 0 ? matching : voices;

  const preferredKeywords = [
    'Online (Natural)',
    'Natural',
    'Neural',
    'Google US English',
    'Google UK English',
    'Google',
    'Andrew',
    'Aria',
    'Brian',
    'Jenny',
    'Uzma',
    'Asad',
    'Samantha',
    'Daniel',
    'Karen',
  ];
  for (const kw of preferredKeywords) {
    const found = pool.find((v) => v.name.includes(kw));
    if (found) return found;
  }
  return pool.find((v) => v.default) || pool[0] || null;
}

function splitSentenceSafe(text: string, language: string): string[] {
  const cleaned = cleanForSpeech(stripVocalTags(text), language, { keepVocalTags: false })
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];
  const rawSentences = cleaned.split(/(?<=[.!?؟۔])\s+/);
  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= 135) {
      chunks.push(s);
    } else {
      const words = s.split(/\s+/);
      for (let i = 0; i < words.length; i += 18) {
        chunks.push(words.slice(i, i + 18).join(' '));
      }
    }
  }
  return chunks;
}

/**
 * Fetches neural TTS audio + aligned word timings from /api/tts/synthesize.
 * Deduplicates concurrent requests and falls back cleanly when unconfigured or quota-limited.
 */
export async function fetchSceneAudio(
  sceneId: string,
  segments: NarrationSegment[],
  language: string,
  voiceName = 'Puck'
): Promise<SynthesizedSceneAudio> {
  const key = `${sceneId}:${language}:${voiceName}:${segments.map((s) => s.text).join('|')}`;
  const existing = pendingAudioRequests.get(key);
  if (existing) return existing;

  const reqPromise = (async (): Promise<SynthesizedSceneAudio> => {
    try {
      const res = await fetch('/api/tts/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sceneId, segments, language, voiceName }),
      });
      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data.audioBase64 && data.mimeType) {
        const byteChars = atob(data.audioBase64);
        const bytes = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
          bytes[i] = byteChars.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: data.mimeType });
        const audioUrl = URL.createObjectURL(blob);
        return {
          provider: 'gemini-tts',
          audioUrl,
          wordTimings: data.wordTimings ?? [],
          durationMs: data.durationMs ?? 5000,
        };
      }
    } catch {
      // Graceful fallback to segment-locked browser Web Speech
    }

    return {
      provider: 'webspeech-fallback',
      wordTimings: [],
      durationMs: 0,
    };
  })();

  pendingAudioRequests.set(key, reqPromise);
  try {
    return await reqPromise;
  } finally {
    pendingAudioRequests.delete(key);
  }
}

export interface WebSpeechSyncCallbacks {
  startSegmentIndex?: number;
  onSegmentStart?: (segmentId: string) => void;
  onSegmentEnd?: (segmentId: string) => void;
  onAllEnded?: () => void;
}

/**
 * Speaks narration segments sequentially sentence-by-sentence via onend chaining so
 * Chrome's 15s utterance limit never aborts playback AND emits segment sync boundaries.
 */
export function speakSegmentsWithWebSpeech(
  segments: NarrationSegment[],
  language: string,
  rate: number,
  muted: boolean,
  callbacks?: WebSpeechSyncCallbacks
): boolean {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    activeSpeechSessionId += 1;
    const sessionId = activeSpeechSessionId;
    retainedUtterances = [];
    window.speechSynthesis.cancel();

    const startIdx = Math.max(0, Math.min(segments.length - 1, callbacks?.startSegmentIndex ?? 0));
    const queue: Array<{ segmentId: string; chunk: string; isFirstOfSeg: boolean; isLastOfSeg: boolean }> = [];

    for (let sIdx = startIdx; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const subChunks = splitSentenceSafe(seg.text, language);
      subChunks.forEach((chunk, cIdx) => {
        queue.push({
          segmentId: seg.id,
          chunk,
          isFirstOfSeg: cIdx === 0,
          isLastOfSeg: cIdx === subChunks.length - 1,
        });
      });
    }

    if (queue.length === 0) {
      callbacks?.onAllEnded?.();
      return false;
    }

    const targetLang = language === 'ur' ? 'ur-PK' : language === 'ar' ? 'ar-SA' : language || 'en-US';
    const bestVoice = pickBestVoice(targetLang);
    const baseRate = Math.min(2, Math.max(0.75, rate));

    const speakNext = (qIdx: number) => {
      if (sessionId !== activeSpeechSessionId) return;
      if (qIdx >= queue.length) {
        callbacks?.onAllEnded?.();
        return;
      }
      const item = queue[qIdx];
      const utt = new SpeechSynthesisUtterance(item.chunk);
      utt.lang = targetLang;
      if (bestVoice) utt.voice = bestVoice;

      // Subtle human prosody variation across questions, exclamations, and clauses
      const isQuestion = /[?؟]$/.test(item.chunk);
      const isExclaim = /[!]$/.test(item.chunk);
      utt.pitch = isQuestion ? 1.07 : isExclaim ? 1.05 : 0.99;
      utt.rate = Math.min(2, Math.max(0.75, baseRate * (isQuestion ? 1.03 : 0.98)));

      const advanceAfter = () => {
        if (sessionId !== activeSpeechSessionId) return;
        if (item.isLastOfSeg) {
          callbacks?.onSegmentEnd?.(item.segmentId);
          window.setTimeout(() => speakNext(qIdx + 1), 150);
        } else {
          speakNext(qIdx + 1);
        }
      };

      utt.onstart = () => {
        if (sessionId !== activeSpeechSessionId) return;
        if (item.isFirstOfSeg) {
          callbacks?.onSegmentStart?.(item.segmentId);
        }
      };
      utt.onend = advanceAfter;
      utt.onerror = advanceAfter;

      retainedUtterances.push(utt);
      window.speechSynthesis.speak(utt);
    };

    speakNext(0);
    return true;
  } catch {
    return false;
  }
}

export function speakWithWebSpeech(
  text: string,
  language: string,
  rate: number,
  muted: boolean
): SpeechSynthesisUtterance | null {
  speakSegmentsWithWebSpeech([{ id: 'seg-1', text, pauseAfterMs: 250 }], language, rate, muted);
  return retainedUtterances[0] ?? null;
}

export function stopWebSpeech() {
  activeSpeechSessionId += 1;
  retainedUtterances = [];
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
