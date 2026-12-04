import express from 'express';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  analyzeLessonIntent,
  authorScene,
  buildLessonPlan,
  formatApiErrorMessage,
  generateInterruptionScene,
  getCachedLesson,
  getCanonicalLessonCacheKey,
  gradeShortAnswer,
  setCachedLesson,
  transcribeAudioBase64,
  verifyLessonAccuracy,
} from './server/gemini.ts';
import { synthesizeSceneSpeech } from './server/tts.ts';
import { findTopicImage } from './server/media.ts';
import { GOLDEN_EVAL_CATALOG, evaluateLessonProgrammatically } from './server/evals.ts';
import { LessonScript, Scene } from './src/lib/lesson-schema/schema.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'marker' });
  });

  app.get('/api/evals/catalog', (_req, res) => {
    res.json({ total: GOLDEN_EVAL_CATALOG.length, topics: GOLDEN_EVAL_CATALOG });
  });

  // Stream a new AI-generated whiteboard lesson scene by scene via SSE
  app.post('/api/lessons/stream', async (req, res) => {
    const { topic, level, goal, language = 'en', focusNote = '', voiceName = 'Puck' } = req.body ?? {};
    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      res.status(400).json({ error: 'Please enter a topic to learn.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const intent = await analyzeLessonIntent(topic, level, goal, language);
      if (!intent.safe) {
        sendEvent('refusal', {
          message:
            intent.refusalReason ||
            'Marker cannot teach harmful or dangerous activities. Try asking about the underlying science or safety principles instead.',
        });
        res.end();
        return;
      }

      const cleanFocus = typeof focusNote === 'string' ? focusNote.trim().slice(0, 240) : '';
      const cacheKey = getCanonicalLessonCacheKey(intent.normalizedTopic, intent.level, intent.language, cleanFocus);
      const cached = getCachedLesson(cacheKey);
      if (cached) {
        sendEvent('plan', {
          title: cached.metadata.title,
          subject: cached.metadata.subject,
          language: cached.metadata.language,
          rtl: cached.metadata.rtl,
          assumedPrerequisites: cached.metadata.assumedPrerequisites,
          sources: cached.metadata.sources,
        });
        for (const s of cached.scenes) {
          sendEvent('scene', s);
        }
        sendEvent('done', { lesson: cached, evalReport: evaluateLessonProgrammatically(cached), cached: true });
        res.end();
        return;
      }

      const streamLessonId = `lesson-${Date.now().toString(36)}`;
      const [plan, verifiedMedia] = await Promise.all([
        buildLessonPlan(intent, goal, cleanFocus),
        findTopicImage(intent.normalizedTopic, intent.subject, intent.englishMediaQuery).catch(() => null),
      ]);

      if (verifiedMedia) {
        const alreadyHasSource = plan.sources.some((s) => s.url === verifiedMedia.sourceUrl);
        if (!alreadyHasSource) {
          plan.sources.unshift({
            title: verifiedMedia.title,
            publisher: verifiedMedia.attribution,
            url: verifiedMedia.sourceUrl,
            note: 'Verified visual reference image shown in Chapter 1',
          });
        }
      }

      sendEvent('plan', {
        lessonId: streamLessonId,
        title: plan.title,
        subject: plan.subject,
        language: plan.language,
        rtl: plan.rtl,
        assumedPrerequisites: plan.assumedPrerequisites,
        sources: plan.sources,
        clarifyingNote: intent.ambiguous ? intent.clarifyingNote : undefined,
      });

      const targetScenes = Math.max(2, Math.min(4, plan.visualStrategy.length));
      const allScenes: Scene[] = [];
      const chapters: LessonScript['chapters'] = [];

      for (let i = 0; i < targetScenes; i++) {
        let produced: Scene[];
        try {
          produced = await authorScene(
            plan,
            i,
            targetScenes,
            allScenes.map((s) => s.title),
            {
              focusNote: cleanFocus,
              verifiedMedia: i === 0 ? verifiedMedia : null,
            }
          );
        } catch (sceneErr) {
          if (allScenes.length > 0) {
            console.warn(`Scene ${i + 1} authoring failed after fallbacks, finalizing with ${allScenes.length} scene(s).`);
            break;
          }
          throw sceneErr;
        }
        const chapterId = `ch-${i + 1}`;
        chapters.push({
          id: chapterId,
          title: plan.visualStrategy[i]?.chapterTitle || `Part ${i + 1}`,
          sceneIds: produced.map((s) => s.id),
        });
        for (const s of produced) {
          const withChapter = { ...s, chapterId };
          allScenes.push(withChapter);
          sendEvent('scene', withChapter);
        }
      }

      const verification = await verifyLessonAccuracy(plan, allScenes);
      const lesson: LessonScript = {
        schemaVersion: '1.0',
        id: streamLessonId,
        metadata: {
          topic: intent.normalizedTopic,
          title: plan.title,
          subject: plan.subject,
          language: plan.language,
          rtl: plan.rtl,
          level: plan.level,
          assumedPrerequisites: plan.assumedPrerequisites,
          nextTopics: plan.objectives.slice(0, 3),
          sources: plan.sources,
          verified: verification.verified,
          uncertaintyNote: verification.uncertaintyNote,
        },
        chapters,
        scenes: allScenes,
      };

      setCachedLesson(cacheKey, lesson);
      sendEvent('done', {
        lesson,
        verification,
        evalReport: evaluateLessonProgrammatically(lesson),
        cached: false,
      });
      res.end();
    } catch (err: any) {
      console.error('Lesson stream error:', err);
      sendEvent('error', {
        message: formatApiErrorMessage(err),
      });
      res.end();
    }
  });

  // Mid-lesson interruption mini-scene generator
  app.post('/api/lessons/interrupt', async (req, res) => {
    try {
      const { lessonTitle, language, currentScene, spokenSoFar, question } = req.body ?? {};
      if (!question || !currentScene) {
        res.status(400).json({ error: 'Missing question or currentScene context.' });
        return;
      }
      const miniScene = await generateInterruptionScene({
        lessonTitle: lessonTitle || 'Lesson',
        language: language || 'en',
        currentScene,
        spokenSoFar: spokenSoFar || '',
        question,
      });
      res.json({ scene: miniScene });
    } catch (err: any) {
      console.error('Interruption error:', err);
      res.status(500).json({ error: formatApiErrorMessage(err) });
    }
  });

  // Neural TTS synthesis with acoustic word-timestamp alignment
  app.post('/api/tts/synthesize', async (req, res) => {
    try {
      const { segments, language = 'en', voiceName = 'Puck' } = req.body ?? {};
      if (!Array.isArray(segments) || segments.length === 0) {
        res.status(400).json({ error: 'Missing narration segments.' });
        return;
      }
      const result = await synthesizeSceneSpeech(segments, language, voiceName);
      res.json(result);
    } catch {
      res.json({
        provider: 'webspeech-fallback',
        audioBase64: '',
        mimeType: '',
        wordTimings: [],
        durationMs: 0,
        cached: false,
      });
    }
  });

  // Voice question transcription
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm' } = req.body ?? {};
      if (!audioBase64) {
        res.status(400).json({ error: 'Missing audioBase64.' });
        return;
      }
      const text = await transcribeAudioBase64(audioBase64, mimeType);
      res.json({ text });
    } catch (err: any) {
      console.error('Transcribe error:', err);
      res.status(500).json({ error: formatApiErrorMessage(err) });
    }
  });

  // Short-answer / Explain-it-back checkpoint rubric grader
  app.post('/api/quiz/grade', async (req, res) => {
    try {
      const { prompt, expectedAnswer, rubric, userAnswer } = req.body ?? {};
      if (!prompt || !userAnswer) {
        res.status(400).json({ error: 'Missing prompt or userAnswer.' });
        return;
      }
      const result = await gradeShortAnswer({
        prompt,
        expectedAnswer: expectedAnswer || '',
        rubric,
        userAnswer,
      });
      res.json(result);
    } catch (err: any) {
      console.error('Quiz grade error:', err);
      res.status(500).json({ error: formatApiErrorMessage(err) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'marker-disable-hmr-websocket',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in preview */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                );
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Marker server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Marker server:', err);
  process.exit(1);
});
