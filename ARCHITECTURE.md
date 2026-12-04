# Marker Architecture, Script Specification & Safety

## 1. End-to-End Lesson Pipeline
1. **Intent & Safety Gate (`server/gemini.ts -> analyzeLessonIntent`)**:
   - Wraps raw user topic input inside `<user_topic>` delimiters to resist prompt injection.
   - Detects language/RTL requirements, ambiguity, and refuses unsafe/harmful uplift requests.
2. **Pedagogical Planner (`buildLessonPlan`)**:
   - Structures a 2–3 chapter lesson from learner prerequisites using concrete intuition before formalism, choosing the optimal visual component per chapter.
3. **Scene Authoring & Layout Verification (`authorScene` + `validateAndRepairScene` + `splitOverflowingScene`)**:
   - Streams validated Lesson Script v1 scenes over Server-Sent Events (`/api/lessons/stream`).
   - Authors specify semantic regions (`title`, `left`, `right`, `center`, `top`, `bottom`, `footer`) and relational anchors rather than fragile pixel coordinates.
   - `solveSceneLayout` computes non-overlapping boxes for both Landscape (`1200x675`) and Portrait (`640x860`); overflowing scenes automatically split into clean continuation scenes.
4. **Accuracy & Math Verification (`verifyLessonAccuracy`)**:
   - Executes arithmetic/code checks inside a sandboxed Node `vm` context with tight timeouts and runs a factual consistency pass, attaching `sources` or an `uncertaintyNote` if confidence is partial.
5. **Neural Voice & Acoustic Alignment (`server/tts.ts` + `src/lib/tts/aligner.ts`)**:
   - Synthesizes PCM WAV audio via `gemini-3.8-flash-lite-tts` with LRU hash caching.
   - Measures 25ms RMS energy frames on the WAV buffer to map exact `[startMs, endMs]` timestamps per word, falling back gracefully to browser Web Speech + syllable timings if needed.

## 2. Lesson Script v1 Specification (`src/lib/lesson-schema/schema.ts`)
- `LessonScript`: `{ schemaVersion: '1.0', id, metadata, chapters, scenes }`
- `Scene`: `{ id, chapterId, title, transition, narrationSegments, elements, cues, checkpoint? }`
- `VisualElement` kinds: `handwriting`, `shape`, `arrow`, `flow`, `table`, `timeline`, `graph`, `equation`, `code_walk`, `sim`, `scene_3d`, `map`, `vector_svg`.
- `Cue`: `{ id, at: { segmentId, wordIndex: number | 'start' | 'end' }, do: 'draw'|'write'|'circle'|'underline'|'highlight'|'point'|'step'|'erase', targetElementId, partId?, stepIndex?, durationMs? }`.

## 3. Pedagogy & Learner Model
- **Checkpoints**: Misconception-tagged MCQs, output predictions, and rubric-graded short-answer explain-it-back prompts (`/api/quiz/grade`).
- **Mastery & FSRS (`src/lib/learner-model/fsrs.ts`)**: Updates per-concept mastery (`0..1`), logs misconception tags, and schedules spaced repetition cards via FSRS stability/difficulty updates.

## 4. Security Boundaries
- `GEMINI_API_KEY` and optional speech keys remain strictly on the Express server (`/api/*`).
- Generated `vector_svg` markup is filtered through `sanitizeVectorSvg` (`src/lib/visuals/svg-sanitizer.ts`), stripping scripts, event handlers, `<foreignObject>`, external `url()`, and unsafe URIs before rendering.
- Firestore access is scoped per signed-in user UID via `firestore.rules`.
