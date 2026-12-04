import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { NarrationSegment } from '../src/lib/lesson-schema/schema.ts';
import { alignWordsToWavBuffer } from '../src/lib/tts/aligner.ts';
import { WordTiming } from '../src/lib/stage-engine/timeline.ts';
import { cleanForSpeech } from '../src/lib/tts/speech-text.ts';

export interface TtsSynthesisResult {
  provider: 'gemini-tts' | 'elevenlabs' | 'webspeech-fallback';
  audioBase64: string;
  mimeType: string;
  wordTimings: WordTiming[];
  durationMs: number;
  cached: boolean;
  quotaLimited?: boolean;
}

const audioCache = new Map<string, Omit<TtsSynthesisResult, 'cached'>>();
const inFlightRequests = new Map<string, Promise<Omit<TtsSynthesisResult, 'cached'>>>();
const MAX_CACHE_ENTRIES = 160;
const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const VALID_TTS_MODELS = new Set(['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']);

let rejectSpeechMetadata = false;
let rejectSpeechConfig = false;
const modelCooldownUntil = new Map<string, number>();

function getCacheKey(segments: NarrationSegment[], language: string, voice: string): string {
  const payload = JSON.stringify({
    v: '4.1',
    text: segments.map((s) => `${s.text}::${s.pauseAfterMs}`),
    language,
    voice,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function createTtsClient(apiVersion: 'v1beta' | 'v1alpha' = 'v1beta'): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion,
    httpOptions: {
      timeout: 18000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsBeta: GoogleGenAI | null = null;
let cachedTtsAlpha: GoogleGenAI | null = null;

function getTtsBeta(): GoogleGenAI | null {
  if (!cachedTtsBeta) cachedTtsBeta = createTtsClient('v1beta');
  return cachedTtsBeta;
}

function getTtsAlpha(): GoogleGenAI | null {
  if (!cachedTtsAlpha) cachedTtsAlpha = createTtsClient('v1alpha');
  return cachedTtsAlpha;
}

function getInstructorStyle(language: string, voiceName: string): string {
  const langLower = language.toLowerCase();
  const isCalm = voiceName === 'Charon';
  if (langLower.startsWith('ur')) {
    return isCalm
      ? 'Warm, articulate, unhurried Urdu teacher with clear pronunciation and engaging conversational inflection.'
      : 'Enthusiastic, charismatic Urdu science & math educator; lively curiosity, natural pitch variation, warm emphasis.';
  }
  return isCalm
    ? 'Wise, calm, engaging university lecturer with crisp diction and warm conversational curiosity.'
    : 'Charismatic, curious YouTube science educator; warm conversational rhythm, lively pitch inflections, natural emphasis.';
}

function isQuotaOrRateError(msg: string): { isQuota: boolean; isDaily: boolean } {
  const lower = msg.toLowerCase();
  const isQuota =
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('exceeded your current quota');
  const isDaily =
    isQuota && (lower.includes('per day') || lower.includes('perday') || lower.includes('freetier'));
  return { isQuota, isDaily };
}

function extractAudioBuffer(response: any): Buffer | null {
  const parts = response?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  for (const part of parts) {
    const data = part?.inlineData?.data;
    if (typeof data === 'string' && data.length > 0) {
      return Buffer.from(data, 'base64');
    }
  }
  return null;
}

async function synthesizeOnceWithFallback(
  expressiveText: string,
  plainText: string,
  language: string,
  resolvedVoice: string
): Promise<{ buffer: Buffer | null; quotaLimited: boolean }> {
  const ttsBeta = getTtsBeta();
  const ttsAlpha = getTtsAlpha();
  if (!ttsBeta) {
    return { buffer: null, quotaLimited: false };
  }

  const envModel = process.env.MARKER_TTS_MODEL;
  const preferredValidEnv = envModel && VALID_TTS_MODELS.has(envModel) ? envModel : undefined;
  const candidates = Array.from(
    new Set(
      [preferredValidEnv, 'gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'].filter(
        (m): m is string => Boolean(m)
      )
    )
  );

  const now = Date.now();
  const stylePrompt = getInstructorStyle(language, resolvedVoice);
  let sawQuotaLimit = false;

  for (const ttsModel of candidates) {
    const cooldown = modelCooldownUntil.get(ttsModel) ?? 0;
    if (cooldown > now) {
      sawQuotaLimit = true;
      continue;
    }

    const isFlagship = ttsModel === 'gemini-3.8-flash-tts';
    const textForModel = isFlagship ? expressiveText : plainText;

    const recordQuota = (msg: string) => {
      const q = isQuotaOrRateError(msg);
      if (q.isQuota) {
        sawQuotaLimit = true;
        modelCooldownUntil.set(ttsModel, Date.now() + (q.isDaily ? 600_000 : 45_000));
        return true;
      }
      return false;
    };

    // 1. v1beta Voice Design (speechMetadata + speechConfig)
    if (!rejectSpeechMetadata && !rejectSpeechConfig) {
      try {
        const response = await ttsBeta.models.generateContent({
          model: ttsModel,
          contents: [
            {
              role: 'user',
              parts: [{ text: textForModel, speechMetadata: { style: stylePrompt } } as any],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: resolvedVoice } },
            },
          } as any,
        });
        const buf = extractAudioBuffer(response);
        if (buf) return { buffer: buf, quotaLimited: false };
      } catch (err: any) {
        const msg = String(err?.message || err);
        if (recordQuota(msg)) continue;
        if (msg.includes('speechMetadata')) rejectSpeechMetadata = true;
        if (msg.includes('speechConfig')) rejectSpeechConfig = true;
      }
    }

    // 2. Clean v1beta AUDIO + voice selection
    if (!rejectSpeechConfig) {
      try {
        const response = await ttsBeta.models.generateContent({
          model: ttsModel,
          contents: [{ role: 'user', parts: [{ text: plainText }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: resolvedVoice } },
            },
          } as any,
        });
        const buf = extractAudioBuffer(response);
        if (buf) return { buffer: buf, quotaLimited: false };
      } catch (err: any) {
        const msg = String(err?.message || err);
        if (recordQuota(msg)) continue;
        if (msg.includes('speechConfig')) rejectSpeechConfig = true;
      }
    }

    // 3. Bare v1beta AUDIO modality
    try {
      const response = await ttsBeta.models.generateContent({
        model: ttsModel,
        contents: [{ role: 'user', parts: [{ text: plainText }] }],
        config: { responseModalities: ['AUDIO'] },
      });
      const buf = extractAudioBuffer(response);
      if (buf) return { buffer: buf, quotaLimited: false };
    } catch (err: any) {
      const msg = String(err?.message || err);
      if (recordQuota(msg)) continue;
    }

    // 4. v1alpha fallback
    if (ttsAlpha) {
      try {
        const response = await ttsAlpha.models.generateContent({
          model: ttsModel,
          contents: [{ role: 'user', parts: [{ text: plainText }] }],
          config: { responseModalities: ['AUDIO'] },
        });
        const buf = extractAudioBuffer(response);
        if (buf) return { buffer: buf, quotaLimited: false };
      } catch (err: any) {
        recordQuota(String(err?.message || err));
      }
    }
  }

  return { buffer: null, quotaLimited: sawQuotaLimit };
}

export async function synthesizeSceneSpeech(
  segments: NarrationSegment[],
  language = 'en',
  voiceName = 'Puck'
): Promise<TtsSynthesisResult> {
  const resolvedVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : 'Puck';
  const cacheKey = getCacheKey(segments, language, resolvedVoice);
  const cached = audioCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const pending = inFlightRequests.get(cacheKey);
  if (pending) {
    const res = await pending;
    return { ...res, cached: true };
  }

  const task = (async (): Promise<Omit<TtsSynthesisResult, 'cached'>> => {
    const expressiveText = segments
      .map((s) => {
        const cleaned = cleanForSpeech(s.text, language, { keepVocalTags: true });
        if (!cleaned) return '';
        return /[.!?؟۔]$/.test(cleaned) ? cleaned : `${cleaned}.`;
      })
      .filter(Boolean)
      .join(' <breath> ');

    const plainText = segments
      .map((s) => {
        const cleaned = cleanForSpeech(s.text, language, { keepVocalTags: false });
        if (!cleaned) return '';
        return /[.!?؟۔]$/.test(cleaned) ? cleaned : `${cleaned}.`;
      })
      .filter(Boolean)
      .join(' ... ');

    // Optional secondary provider: ElevenLabs when API key is configured
    if (process.env.ELEVENLABS_API_KEY && process.env.MARKER_PREFER_ELEVENLABS === 'true') {
      const res = await fetch('https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM', {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: plainText,
          model_id: 'eleven_multilingual_v2',
        }),
      });
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        const buf = Buffer.from(arrayBuf);
        return {
          provider: 'elevenlabs',
          audioBase64: buf.toString('base64'),
          mimeType: 'audio/mpeg',
          wordTimings: [],
          durationMs: Math.max(2500, plainText.split(/\s+/).length * 360),
        };
      }
    }

    const { buffer: wavBuffer, quotaLimited } = await synthesizeOnceWithFallback(
      expressiveText,
      plainText,
      language,
      resolvedVoice
    );
    if (!wavBuffer) {
      return {
        provider: 'webspeech-fallback',
        audioBase64: '',
        mimeType: '',
        wordTimings: [],
        durationMs: 0,
        quotaLimited,
      };
    }

    const { wordTimings, durationMs } = alignWordsToWavBuffer(wavBuffer, segments);
    const entry: Omit<TtsSynthesisResult, 'cached'> = {
      provider: 'gemini-tts',
      audioBase64: wavBuffer.toString('base64'),
      mimeType: 'audio/wav',
      wordTimings,
      durationMs,
    };

    if (audioCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, entry);
    return entry;
  })();

  inFlightRequests.set(cacheKey, task);
  try {
    const result = await task;
    return { ...result, cached: false };
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}
