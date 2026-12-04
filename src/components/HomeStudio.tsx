import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  Mic,
  MicOff,
  Moon,
  Sun,
} from 'lucide-react';
import { LessonScript } from '../lib/lesson-schema/schema.ts';
import { SHOWCASE_LESSONS } from '../lib/lesson-schema/seasons-fixture.ts';
import {
  LESSON_LANGUAGES,
  UI_LOCALES,
  UiLocale,
  getTranslations,
} from '../lib/i18n/translations.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface HomeStudioProps {
  onStartTopic: (params: {
    topic: string;
    level: string;
    goal: string;
    language: string;
    focusNote?: string;
    voiceName?: string;
  }) => void;
  onOpenFixture: (lesson: LessonScript) => void;
  recentLessons: Array<{ lesson: LessonScript; progressPct: number }>;
  dueReviewCount: number;
  onOpenReviews: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  uiLocale: UiLocale;
  onChangeUiLocale: (loc: UiLocale) => void;
  lessonLanguage: string;
  onChangeLessonLanguage: (lang: string) => void;
  voiceName: string;
  onChangeVoiceName: (voice: string) => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  dyslexiaFont: boolean;
  onToggleDyslexiaFont: () => void;
}

const TOPIC_IDEAS_EN = [
  { topic: 'How do black holes bend light?', subject: 'Astrophysics', mode: 'Diagram & Relativity', lang: 'en' },
  { topic: 'Teach me the chain rule in calculus', subject: 'Calculus', mode: 'Equation Stepper', lang: 'en' },
  { topic: 'How does wave interference work?', subject: 'Physics', mode: 'Wave Simulation', lang: 'en' },
  { topic: 'Why did the Western Roman Empire fall?', subject: 'History', mode: 'Map & Timeline', lang: 'en' },
  { topic: 'How do supply and demand set prices?', subject: 'Economics', mode: 'Interactive Curve', lang: 'en' },
  { topic: 'Explain binary search in Python', subject: 'Computer Science', mode: 'Code & Memory', lang: 'en' },
];

const TOPIC_IDEAS_UR = [
  { topic: 'موسم کیوں بدلتے ہیں؟ زمین کا محوری جھکاؤ', subject: 'فلکیات (Science)', mode: 'تھری ڈی و سمولیشن', lang: 'ur' },
  { topic: 'بلیک ہول روشنی کو کیسے موڑتا ہے؟', subject: 'طبیعیات (Physics)', mode: 'بصری ڈایاگرام و گراف', lang: 'ur' },
  { topic: 'ویکسین ہمارے مدافعتی نظام کو کیسے سکھاتی ہے؟', subject: 'حیاتیات (Biology)', mode: 'خلیاتی سمولیشن', lang: 'ur' },
  { topic: 'طلب اور رسد (Supply & Demand) قیمت کیسے طے کرتے ہیں؟', subject: 'معاشیات (Economics)', mode: 'انٹرایکٹو گراف', lang: 'ur' },
  { topic: 'کمپیوٹر میں بائنری سرچ الگورتھم کیسے کام کرتا ہے؟', subject: 'کمپیوٹر سائنس', mode: 'کوڈ و میموری ٹریس', lang: 'ur' },
  { topic: 'کششِ ثقل سیاروں کو مدار میں کیسے رکھتی ہے؟', subject: 'سائنس (Physics)', mode: 'فورس ویکٹرز و گراف', lang: 'ur' },
];

export const HomeStudio: React.FC<HomeStudioProps> = ({
  onStartTopic,
  onOpenFixture,
  recentLessons,
  dueReviewCount,
  onOpenReviews,
  isDark,
  onToggleTheme,
  uiLocale,
  onChangeUiLocale,
  lessonLanguage,
  onChangeLessonLanguage,
  voiceName,
  onChangeVoiceName,
  reducedMotion,
  onToggleReducedMotion,
  dyslexiaFont,
  onToggleDyslexiaFont,
}) => {
  const t = getTranslations(uiLocale);
  const [topic, setTopic] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [level, setLevel] = useState('high-school');
  const [goal, setGoal] = useState('');
  const [focusNote, setFocusNote] = useState('');
  const [pendingCheckin, setPendingCheckin] = useState<{ topic: string; language: string } | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  useEffect(() => {
    setGoal('');
  }, [uiLocale]);

  const effectiveGoal = goal.trim() || t.defaultGoal;

  const launchTopicNow = (chosenTopic: string, chosenLevel: string, chosenLang: string) => {
    setPendingCheckin(null);
    onStartTopic({
      topic: chosenTopic,
      level: chosenLevel,
      goal: effectiveGoal,
      language: chosenLang,
      focusNote: focusNote.trim() || undefined,
      voiceName,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setPendingCheckin({ topic: topic.trim(), language: lessonLanguage });
  };

  const handleVoiceDictation = () => {
    setVoiceError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError(
        uiLocale === 'ur'
          ? 'اس براؤزر میں وائس ڈکٹیشن دستیاب نہیں، براہ کرم اپنا موضوع ٹائپ کریں۔'
          : 'Voice dictation is not supported in this browser; please type your topic.'
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = lessonLanguage === 'ur' ? 'ur-PK' : lessonLanguage;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListening(true);
    recognition.onresult = (event: any) => {
      const spoken = event.results?.[0]?.[0]?.transcript;
      if (spoken) {
        setTopic(spoken);
      }
      setListening(false);
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError(
        uiLocale === 'ur'
          ? 'آواز ریکارڈ نہیں ہو سکی، براہ کرم مائیکروفون کی اجازت چیک کریں۔'
          : 'Could not capture voice. Check microphone permissions.'
      );
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const orderedShowcases =
    uiLocale === 'ur' || lessonLanguage === 'ur'
      ? [
          ...SHOWCASE_LESSONS.filter((l) => l.metadata.language === 'ur'),
          ...SHOWCASE_LESSONS.filter((l) => l.metadata.language !== 'ur'),
        ]
      : SHOWCASE_LESSONS;

  const topicIdeas = uiLocale === 'ur' || lessonLanguage === 'ur' ? TOPIC_IDEAS_UR : TOPIC_IDEAS_EN;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-14 flex flex-col gap-12">
      {/* Studio Workspace Controls Row (keeps Top Bar strictly 3 zones) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2DDD3] dark:border-[#2C363F] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Prominent First-Class Bilingual Switcher: English | اردو */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9] dark:bg-[#1C2329]"
            role="group"
            aria-label="Primary language mode"
          >
            <button
              type="button"
              onClick={() => onChangeUiLocale('en')}
              aria-pressed={uiLocale === 'en'}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                uiLocale === 'en'
                  ? 'bg-white dark:bg-[#14191D] text-[#1D4ED8] dark:text-[#38BDF8] shadow-2xs'
                  : 'text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] dark:hover:text-[#F3F5F7]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeUiLocale('ur')}
              aria-pressed={uiLocale === 'ur'}
              dir="rtl"
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                uiLocale === 'ur'
                  ? 'bg-white dark:bg-[#14191D] text-[#1D4ED8] dark:text-[#38BDF8] shadow-2xs'
                  : 'text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] dark:hover:text-[#F3F5F7]'
              }`}
            >
              اردو
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] font-medium hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] cursor-pointer whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? t.paperWhiteboard : t.darkChalkboard}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-pressed={reducedMotion}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              reducedMotion
                ? 'border-[#1D4ED8] dark:border-[#38BDF8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#38BDF8]'
                : 'border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {t.reducedMotion}
          </button>
          <button
            type="button"
            onClick={onToggleDyslexiaFont}
            aria-pressed={dyslexiaFont}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              dyslexiaFont
                ? 'border-[#1D4ED8] dark:border-[#38BDF8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#38BDF8]'
                : 'border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329]'
            }`}
          >
            {t.dyslexiaSpacing}
          </button>
          <PWAInstallButton uiLocale={uiLocale} />
        </div>
      </div>

      {/* Centered Hero Prompt */}
      <section className="max-w-3xl w-full mx-auto flex flex-col gap-5 text-center">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance text-[#1A1916] dark:text-[#F3F5F7]">
          {t.heroQuestion}
        </h1>
        <p className="text-sm sm:text-base text-[#5C5850] dark:text-[#9AA5B1] max-w-xl mx-auto leading-relaxed">
          {t.heroSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
          <div className="flex items-center gap-2 p-2 rounded-2xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] shadow-sm focus-within:border-[#1D4ED8] dark:focus-within:border-[#38BDF8]">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t.heroPlaceholder}
              aria-label={t.heroQuestion}
              dir="auto"
              className="flex-1 bg-transparent px-3 py-2.5 text-sm sm:text-base text-[#1A1916] dark:text-[#F3F5F7] placeholder:text-[#5C5850]/70 dark:placeholder:text-[#9AA5B1]/70 focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={handleVoiceDictation}
              aria-label={listening ? 'Stop voice dictation' : 'Dictate topic by voice'}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                listening
                  ? 'border-[#C2410C] bg-[#C2410C]/10 text-[#C2410C]'
                  : 'border-[#E2DDD3] dark:border-[#2C363F] text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] dark:hover:text-[#F3F5F7]'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={!topic.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D] text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{t.startLesson}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>

          {voiceError && (
            <p className="text-xs text-[#C2410C] dark:text-[#FB923C] text-start px-1">{voiceError}</p>
          )}

          {/* Instructor Pre-Lesson Level & Focus Check-In */}
          {pendingCheckin && (
            <div
              dir={uiLocale === 'ur' ? 'rtl' : 'ltr'}
              className="w-full p-4 sm:p-5 rounded-2xl border border-[#1D4ED8]/35 dark:border-[#38BDF8]/35 bg-white dark:bg-[#1C2329] shadow-sm text-start flex flex-col gap-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm sm:text-base font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
                    {uiLocale === 'ur'
                      ? `بورڈ پر شروع کرنے سے پہلے — "${pendingCheckin.topic}" کے لیے ہم کس سطح سے پڑھائیں؟`
                      : `Before I step up to the board — where should we start for “${pendingCheckin.topic}”?`}
                  </div>
                  <div className="text-xs text-[#5C5850] dark:text-[#9AA5B1] mt-0.5">
                    {uiLocale === 'ur'
                      ? 'آپ کی سطح منتخب کرنے سے استاد مثالیں، رفتار اور خاکے بالکل آپ کے مطابق بنائے گا۔'
                      : 'Picking your level lets me tailor explanations, visual depth, and pacing directly to your question.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingCheckin(null)}
                  className="text-xs text-[#5C5850] dark:text-[#9AA5B1] hover:underline shrink-0 cursor-pointer"
                >
                  {uiLocale === 'ur' ? 'تبدیل کریں' : 'Edit'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {(uiLocale === 'ur'
                  ? [
                      { id: 'age-12', title: 'بالکل بنیادی / آسان', sub: 'بغیر مشکل اصطلاحات، روزمرہ مثالوں سے' },
                      { id: 'high-school', title: 'اسکول و امتحان کی تیاری', sub: 'اصول، اہم کلیے اور واضح مثالیں' },
                      { id: 'university', title: 'یونیورسٹی / گہری تفصیل', sub: 'مکمل سائنسی و ریاضیاتی تجزیہ' },
                      { id: 'visual-intuition', title: 'فوری بصری فہم', sub: 'سیدھا اصل نکتہ اور متحرک خاکے' },
                    ]
                  : [
                      { id: 'age-12', title: 'Complete Beginner', sub: 'Zero jargon, everyday stories & visuals' },
                      { id: 'high-school', title: 'School / Exam Clear', sub: 'Core laws, intuition & tricky traps' },
                      { id: 'university', title: 'Deep / University', sub: 'Quantitative graphs, formulas & edge cases' },
                      { id: 'visual-intuition', title: 'Quick Visual “Aha!”', sub: 'Fast core intuition, skip fluff' },
                    ]
                ).map((opt) => {
                  const selected = level === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLevel(opt.id)}
                      className={`text-start p-3 rounded-xl border transition-colors cursor-pointer flex flex-col gap-0.5 ${
                        selected
                          ? 'border-[#1D4ED8] dark:border-[#38BDF8] bg-[#1D4ED8]/8 dark:bg-[#38BDF8]/12'
                          : 'border-[#E2DDD3] dark:border-[#2C363F] hover:bg-[#FAF8F3] dark:hover:bg-[#14191D]'
                      }`}
                    >
                      <span className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
                        {opt.title}
                      </span>
                      <span className="text-[11px] text-[#5C5850] dark:text-[#9AA5B1] leading-snug">
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={focusNote}
                  onChange={(e) => setFocusNote(e.target.value)}
                  dir="auto"
                  placeholder={
                    uiLocale === 'ur'
                      ? 'کوئی خاص نکتہ جہاں الجھن ہو؟ (اختیاری، مثلاً "زاویہ کیسے اثر ڈالتا ہے")'
                      : 'Anything specific you find confusing? (optional, e.g. "why the math works")'
                  }
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D] text-xs text-[#1A1916] dark:text-[#F3F5F7] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() =>
                    launchTopicNow(pendingCheckin.topic, level, pendingCheckin.language)
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D] text-xs font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{uiLocale === 'ur' ? 'لیکچر شروع کریں' : 'Start Lecture'}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </div>
            </div>
          )}

          {/* Collapsed Level, Goal & Language Controls */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => setShowOptions((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] dark:hover:text-[#F3F5F7] py-1 cursor-pointer"
            >
              <span>{t.levelAndGoal}</span>
              {showOptions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showOptions && (
              <div className="w-full mt-2 p-4 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9]/70 dark:bg-[#1C2329] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-start text-xs">
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#5C5850] dark:text-[#9AA5B1]">{t.learnerLevelLabel}</span>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#14191D]"
                  >
                    <option value="general">{t.levelGeneral}</option>
                    <option value="age-12">{t.levelAge12}</option>
                    <option value="high-school">{t.levelHighSchool}</option>
                    <option value="university">{t.levelUniversity}</option>
                    <option value="engineer">{t.levelEngineer}</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#5C5850] dark:text-[#9AA5B1]">{t.goalLabel}</span>
                  <input
                    type="text"
                    value={goal}
                    placeholder={t.defaultGoal}
                    onChange={(e) => setGoal(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#14191D]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#5C5850] dark:text-[#9AA5B1]">{t.lessonLanguageLabel}</span>
                  <select
                    value={lessonLanguage}
                    onChange={(e) => onChangeLessonLanguage(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#14191D]"
                  >
                    {LESSON_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#5C5850] dark:text-[#9AA5B1]">
                    {uiLocale === 'ur' ? 'استاد کی آواز' : 'Instructor Voice'}
                  </span>
                  <select
                    value={voiceName}
                    onChange={(e) => onChangeVoiceName(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#14191D]"
                  >
                    <option value="Puck">Puck (Warm Guide)</option>
                    <option value="Zephyr">Zephyr (Bright Tutor)</option>
                    <option value="Charon">Charon (Calm Professor)</option>
                    <option value="Kore">Kore (Studio Clear)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-medium text-[#5C5850] dark:text-[#9AA5B1]">UI</span>
                  <select
                    value={uiLocale}
                    onChange={(e) => onChangeUiLocale(e.target.value as UiLocale)}
                    className="px-2.5 py-2 rounded-lg border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#14191D]"
                  >
                    {UI_LOCALES.map((loc) => (
                      <option key={loc.code} value={loc.code}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </form>

        {dueReviewCount > 0 && (
          <div className="flex items-center justify-center gap-3 text-xs text-[#5C5850] dark:text-[#9AA5B1]">
            <span className="font-mono-tabular font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {dueReviewCount} {t.reviewsDueSuffix}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenReviews}
              className="underline hover:text-[#1A1916] dark:hover:text-[#F3F5F7] cursor-pointer"
            >
              {t.startQuickReview}
            </button>
          </div>
        )}
      </section>

      {/* Continue Where You Left Off */}
      {recentLessons.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-lg font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
            {t.continueLearning}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recentLessons.slice(0, 3).map(({ lesson, progressPct }) => (
              <button
                key={lesson.id}
                type="button"
                dir={lesson.metadata.rtl ? 'rtl' : 'ltr'}
                onClick={() => onOpenFixture(lesson)}
                className="text-start p-5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] hover:border-[#1D4ED8] dark:hover:border-[#38BDF8] transition-colors cursor-pointer flex flex-col gap-2"
              >
                <div className="text-base font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
                  {lesson.metadata.title}
                </div>
                <div className="text-xs text-[#5C5850] dark:text-[#9AA5B1] flex items-center gap-2 font-mono-tabular">
                  <span>{lesson.metadata.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {Math.round(progressPct)}
                    {t.completeUnit}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Curated Instant-Play Showcase Fixtures */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
          {t.curatedStarters}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orderedShowcases.map((fixture) => (
            <button
              key={fixture.id}
              type="button"
              dir={fixture.metadata.rtl ? 'rtl' : 'ltr'}
              onClick={() => onOpenFixture(fixture)}
              className="text-start p-5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] hover:border-[#1D4ED8] dark:hover:border-[#38BDF8] transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div>
                <h3 className="text-base font-semibold text-[#1A1916] dark:text-[#F3F5F7] leading-snug">
                  {fixture.metadata.title}
                </h3>
                <p className="text-xs text-[#5C5850] dark:text-[#9AA5B1] mt-2 leading-relaxed">
                  {fixture.scenes[0]?.narrationSegments[0]?.text}
                </p>
              </div>
              <div className="text-xs text-[#5C5850] dark:text-[#9AA5B1] flex items-center gap-2 font-mono-tabular">
                <span>{fixture.metadata.subject}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {fixture.scenes.length} {t.scenesUnit}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Subject Prompt Ideas */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-lg font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
          {t.exploreAnySubject}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {topicIdeas.map((idea) => (
            <button
              key={idea.topic}
              type="button"
              dir={idea.lang === 'ur' ? 'rtl' : 'ltr'}
              onClick={() => {
                setTopic(idea.topic);
                onChangeLessonLanguage(idea.lang);
                setPendingCheckin({ topic: idea.topic, language: idea.lang });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-start px-4 py-3.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9]/50 dark:bg-[#1C2329]/70 hover:bg-white dark:hover:bg-[#1C2329] transition-colors cursor-pointer flex flex-col gap-1"
            >
              <span className="text-sm font-medium text-[#1A1916] dark:text-[#F3F5F7]">
                {idea.topic}
              </span>
              <span className="text-xs text-[#5C5850] dark:text-[#9AA5B1]">
                {idea.subject} · {idea.mode}
              </span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};
