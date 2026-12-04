export type UiLocale = 'en' | 'ur' | 'ar' | 'es' | 'fr' | 'hi';

export interface LocaleConfig {
  code: UiLocale;
  label: string;
  rtl: boolean;
}

export const UI_LOCALES: LocaleConfig[] = [
  { code: 'en', label: 'English', rtl: false },
  { code: 'ur', label: 'اردو (Urdu)', rtl: true },
  { code: 'ar', label: 'العربية (Arabic)', rtl: true },
  { code: 'es', label: 'Español', rtl: false },
  { code: 'fr', label: 'Français', rtl: false },
  { code: 'hi', label: 'हिन्दी (Hindi)', rtl: false },
];

export const LESSON_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'ar', label: 'Arabic (العربية)' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'id', label: 'Indonesian' },
  { code: 'tr', label: 'Turkish' },
  { code: 'de', label: 'German' },
  { code: 'zh', label: 'Chinese (中文)' },
  { code: 'ja', label: 'Japanese (日本語)' },
];

export interface TranslationKeys {
  navExplore: string;
  navLibrary: string;
  navReviews: string;
  navProgress: string;
  signIn: string;
  signOut: string;
  heroQuestion: string;
  heroSubtitle: string;
  heroPlaceholder: string;
  startLesson: string;
  levelAndGoal: string;
  learnerLevelLabel: string;
  levelGeneral: string;
  levelAge12: string;
  levelHighSchool: string;
  levelUniversity: string;
  levelEngineer: string;
  goalLabel: string;
  defaultGoal: string;
  lessonLanguageLabel: string;
  paperWhiteboard: string;
  darkChalkboard: string;
  reducedMotion: string;
  dyslexiaSpacing: string;
  continueLearning: string;
  curatedStarters: string;
  exploreAnySubject: string;
  scenesUnit: string;
  completeUnit: string;
  reviewsDueSuffix: string;
  startQuickReview: string;
  askInstructor: string;
  resumeLesson: string;
  chapters: string;
  transcript: string;
  notes: string;
  exportMarkdown: string;
  printPdf: string;
  dueReviews: string;
  noReviewsDue: string;
  masteryMap: string;
  back: string;
  hidePanel: string;
  showPanel: string;
  sceneWord: string;
  playLessonWithVoice: string;
  preparingVoice: string;
  checkForUnderstanding: string;
  skip: string;
  explainInOwnWords: string;
  checking: string;
  checkAnswer: string;
  niceReasoning: string;
  revisitMisconception: string;
  reTeachTip: string;
  continueBtn: string;
  lessonComplete: string;
  completedAllScenes: string;
  whatToLearnNext: string;
  replayLesson: string;
  unableToBuild: string;
  tryAgain: string;
  backToExplore: string;
  buildingStage: string;
  streamingScene: string;
  analyzingTopic: string;
  animatingSceneOne: string;
  askInstructionHint: string;
  askFollowUpPlaceholder: string;
  voiceAsk: string;
  drawingAnswer: string;
  boardVisualDescriptions: string;
  sourcesFurtherReading: string;
  accuracyNote: string;
  quickAskSimpler: string;
  quickAskExample: string;
  quickAskWhy: string;
  quickAskAnalogy: string;
  noSavedLessons: string;
  showAnswer: string;
  rateAgain: string;
  rateHard: string;
  rateGood: string;
  rateEasy: string;
  dueLabel: string;
  totalLabel: string;
  stabilityLabel: string;
  exportMyData: string;
  clearLocalHistory: string;
  noConceptsYet: string;
  colConcept: string;
  colSubject: string;
  colMastery: string;
  colMisconceptions: string;
  noneRecorded: string;
  offlineMode: string;
  installApp: string;
}

const EN_BASE: TranslationKeys = {
  navExplore: 'Explore',
  navLibrary: 'Library',
  navReviews: 'Reviews',
  navProgress: 'Progress',
  signIn: 'Sign in',
  signOut: 'Sign out',
  heroQuestion: 'What do you want to learn?',
  heroSubtitle:
    'An interactive visual lecture studio pairing animated diagrams, graphs, 3D models, and live simulations with clear voice narration and mid-lesson Q&A.',
  heroPlaceholder: 'Ask anything — "how do black holes bend light", "explain recursion", "why do we have seasons"',
  startLesson: 'Teach me',
  levelAndGoal: 'Level, goal & language',
  learnerLevelLabel: 'Learner Level',
  levelGeneral: 'General / Curious',
  levelAge12: 'Explain like I’m 12',
  levelHighSchool: 'High School / Exam Prep',
  levelUniversity: 'University / Rigorous',
  levelEngineer: 'Software Engineer',
  goalLabel: 'Goal',
  defaultGoal: 'Deep intuitive understanding',
  lessonLanguageLabel: 'Lesson Language',
  paperWhiteboard: 'Paper Whiteboard',
  darkChalkboard: 'Dark Chalkboard',
  reducedMotion: 'Reduced motion',
  dyslexiaSpacing: 'Dyslexia spacing',
  continueLearning: 'Continue where you left off',
  curatedStarters: 'Explore interactive lessons',
  exploreAnySubject: 'Explore any subject',
  scenesUnit: 'scenes',
  completeUnit: '% complete',
  reviewsDueSuffix: 'reviews due today',
  startQuickReview: 'Start quick review',
  askInstructor: 'Ask',
  resumeLesson: 'Resume lesson',
  chapters: 'Chapters',
  transcript: 'Transcript',
  notes: 'Notes & Sources',
  exportMarkdown: 'Export Markdown',
  printPdf: 'Print / PDF',
  dueReviews: 'Spaced Repetition Reviews',
  noReviewsDue: 'All caught up — complete a lesson checkpoint to schedule your next review.',
  masteryMap: 'Concept Mastery & Progress',
  back: 'Back',
  hidePanel: 'Hide Panel',
  showPanel: 'Show Panel',
  sceneWord: 'Scene',
  playLessonWithVoice: 'Play Lesson with Voice',
  preparingVoice: 'Preparing voice...',
  checkForUnderstanding: 'Check for Understanding',
  skip: 'Skip',
  explainInOwnWords: 'Explain it back in your own words...',
  checking: 'Checking...',
  checkAnswer: 'Check Answer',
  niceReasoning: 'Nice reasoning',
  revisitMisconception: 'Let’s revisit that misconception',
  reTeachTip: 'Re-teach tip',
  continueBtn: 'Continue',
  lessonComplete: 'Lesson Complete',
  completedAllScenes: 'You completed all scenes. Export your study notes or pick what to explore next.',
  whatToLearnNext: 'What to learn next',
  replayLesson: 'Replay Lesson',
  unableToBuild: 'Unable to build lesson',
  tryAgain: 'Try Again',
  backToExplore: 'Back to Explore',
  buildingStage: 'Building animated visuals and voiceover...',
  streamingScene: 'Streaming scene',
  analyzingTopic: 'Analyzing topic & designing visual storyboard...',
  animatingSceneOne: 'Animating Chapter 1 visuals and voiceover...',
  askInstructionHint: 'Pause and ask anything about the current board. Marker will draw a tailored mini-explanation right here.',
  askFollowUpPlaceholder: 'Ask a follow-up question...',
  voiceAsk: 'Voice Ask',
  drawingAnswer: 'Drawing...',
  boardVisualDescriptions: 'Board Visual Descriptions',
  sourcesFurtherReading: 'Sources & Further Reading',
  accuracyNote: 'Accuracy note',
  quickAskSimpler: 'Explain simpler',
  quickAskExample: 'Show an example',
  quickAskWhy: 'Why does this happen?',
  quickAskAnalogy: 'Give me an analogy',
  noSavedLessons: 'No saved lessons yet. Start any topic from Explore to build your personal library.',
  showAnswer: 'Show Answer',
  rateAgain: 'Again',
  rateHard: 'Hard',
  rateGood: 'Good',
  rateEasy: 'Easy',
  dueLabel: 'due',
  totalLabel: 'total',
  stabilityLabel: 'Stability',
  exportMyData: 'Export My Data',
  clearLocalHistory: 'Clear Local History',
  noConceptsYet: 'Complete checkpoints in any lesson to map your concept mastery and misconceptions here.',
  colConcept: 'Concept',
  colSubject: 'Subject',
  colMastery: 'Mastery',
  colMisconceptions: 'Misconceptions Addressed',
  noneRecorded: 'None recorded',
  offlineMode: 'Offline mode — cached lessons remain playable',
  installApp: 'Install App',
};

const UR_STRINGS: TranslationKeys = {
  navExplore: 'سیکھیں',
  navLibrary: 'لائبریری',
  navReviews: 'دہرائی',
  navProgress: 'پیشرفت',
  signIn: 'سائن ان',
  signOut: 'سائن آؤٹ',
  heroQuestion: 'آج آپ کیا سیکھنا چاہتے ہیں؟',
  heroSubtitle:
    'ایک بصری لیکچر اسٹوڈیو جو متحرک ڈایاگرامز، گراف، تھری ڈی ماڈلز اور لائیو سمولیشنز کو واضح آواز اور فوری سوال و جواب کے ساتھ پیش کرتا ہے۔',
  heroPlaceholder: 'کوئی بھی موضوع لکھیں — مثلاً "موسم کیوں بدلتے ہیں؟" یا "فوٹو سنتھیسز کیسے کام کرتا ہے؟"',
  startLesson: 'سمجھائیں',
  levelAndGoal: 'سطح، مقصد اور زبان',
  learnerLevelLabel: 'سیکھنے کی سطح',
  levelGeneral: 'عمومی / دلچسپی کے لیے',
  levelAge12: 'آسان انداز (بچوں کے لیے)',
  levelHighSchool: 'میٹرک / انٹر / امتحان کی تیاری',
  levelUniversity: 'یونیورسٹی / تفصیلی سطح',
  levelEngineer: 'سافٹ ویئر انجینئر',
  goalLabel: 'مقصد',
  defaultGoal: 'گہری اور واضح سمجھ بوجھ',
  lessonLanguageLabel: 'سبق کی زبان',
  paperWhiteboard: 'کاغذی وائٹ بورڈ',
  darkChalkboard: 'ڈارک بلیک بورڈ',
  reducedMotion: 'کم حرکت',
  dyslexiaSpacing: 'آسان فاصلہ',
  continueLearning: 'جہاں سے چھوڑا تھا وہیں سے جاری رکھیں',
  curatedStarters: 'انٹرایکٹو اسباق دریافت کریں',
  exploreAnySubject: 'ہر مضمون دریافت کریں',
  scenesUnit: 'مناظر',
  completeUnit: '% مکمل',
  reviewsDueSuffix: 'دہرائیاں آج باقی ہیں',
  startQuickReview: 'فوری دہرائی شروع کریں',
  askInstructor: 'سوال پوچھیں',
  resumeLesson: 'سبق جاری رکھیں',
  chapters: 'ابواب',
  transcript: 'تحریری متن',
  notes: 'نوٹس اور حوالہ جات',
  exportMarkdown: 'مارک ڈاؤن ڈاؤن لوڈ',
  printPdf: 'پرنٹ / پی ڈی ایف',
  dueReviews: 'وقفے سے دہرائی (SRS)',
  noReviewsDue: 'فی الحال کوئی دہرائی باقی نہیں — اگلی دہرائی کے لیے سبق کا سوال مکمل کریں۔',
  masteryMap: 'تصورات پر مہارت اور پیشرفت',
  back: 'واپس',
  hidePanel: 'پینل چھپائیں',
  showPanel: 'پینل دکھائیں',
  sceneWord: 'منظر',
  playLessonWithVoice: 'آواز کے ساتھ سبق چلائیں',
  preparingVoice: 'آواز تیار ہو رہی ہے...',
  checkForUnderstanding: 'سمجھ بوجھ کا امتحان',
  skip: 'چھوڑیں',
  explainInOwnWords: 'اپنے الفاظ میں جواب لکھیں...',
  checking: 'جانچ جاری ہے...',
  checkAnswer: 'جواب چیک کریں',
  niceReasoning: 'بہترین استدلال!',
  revisitMisconception: 'آئیے اس غلط فہمی کو واضح کریں',
  reTeachTip: 'اہم نکتہ',
  continueBtn: 'آگے بڑھیں',
  lessonComplete: 'سبق مکمل ہو گیا',
  completedAllScenes: 'آپ نے تمام ابواب مکمل کر لیے ہیں۔ نوٹس محفوظ کریں یا اگلا موضوع منتخب کریں۔',
  whatToLearnNext: 'آگے کیا سیکھیں',
  replayLesson: 'سبق دوبارہ دیکھیں',
  unableToBuild: 'سبق تیار نہیں ہو سکا',
  tryAgain: 'دوبارہ کوشش کریں',
  backToExplore: 'واپس جائیں',
  buildingStage: 'متحرک بصری مواد اور آواز تیار کی جا رہی ہے...',
  streamingScene: 'منظر تیار ہو رہا ہے',
  analyzingTopic: 'موضوع کا تجزیہ اور بصری خاکہ تیار ہو رہا ہے...',
  animatingSceneOne: 'پہلے باب کی اینیمیشن اور آواز تیار ہو رہی ہے...',
  askInstructionHint: 'موجودہ بورڈ کے بارے میں کوئی بھی سوال پوچھیں۔ استاد فوراً اس کی بصری وضاحت پیش کرے گا۔',
  askFollowUpPlaceholder: 'اپنا سوال یہاں لکھیں...',
  voiceAsk: 'آواز سے پوچھیں',
  drawingAnswer: 'وضاحت تیار ہو رہی ہے...',
  boardVisualDescriptions: 'بورڈ کے بصری اجزاء',
  sourcesFurtherReading: 'ذرائع اور مزید مطالعہ',
  accuracyNote: 'علمی نوٹ',
  quickAskSimpler: 'مزید آسان الفاظ میں سمجھائیں',
  quickAskExample: 'ایک مثال دکھائیں',
  quickAskWhy: 'ایسا کیوں ہوتا ہے؟',
  quickAskAnalogy: 'کوئی روزمرہ مثال دیں',
  noSavedLessons: 'ابھی کوئی محفوظ سبق نہیں ہے۔ اپنی لائبریری بنانے کے لیے کوئی موضوع شروع کریں۔',
  showAnswer: 'جواب دکھائیں',
  rateAgain: 'دوبارہ',
  rateHard: 'مشکل',
  rateGood: 'اچھا',
  rateEasy: 'آسان',
  dueLabel: 'باقی',
  totalLabel: 'کل',
  stabilityLabel: 'پائیداری',
  exportMyData: 'ڈیٹا ڈاؤن لوڈ کریں',
  clearLocalHistory: 'مقامی ریکارڈ صاف کریں',
  noConceptsYet: 'اپنی مہارت اور تصورات دیکھنے کے لیے کسی بھی سبق کا سوال حل کریں۔',
  colConcept: 'تصور',
  colSubject: 'مضمون',
  colMastery: 'مہارت',
  colMisconceptions: 'دور کی گئی غلط فہمیاں',
  noneRecorded: 'کوئی نہیں',
  offlineMode: 'آف لائن موڈ — محفوظ اسباق دستیاب ہیں',
  installApp: 'ایپ انسٹال کریں',
};

const STRINGS: Record<UiLocale, TranslationKeys> = {
  en: EN_BASE,
  ur: UR_STRINGS,
  ar: {
    ...EN_BASE,
    navExplore: 'استكشف',
    navLibrary: 'المكتبة',
    navReviews: 'المراجعة',
    navProgress: 'التقدم',
    signIn: 'تسجيل الدخول',
    signOut: 'تسجيل الخروج',
    heroQuestion: 'ماذا تريد أن تتعلم اليوم؟',
    heroPlaceholder: 'اكتب أي موضوع — مثل "لماذا تتغير الفصول؟" أو "كيف تعمل اللقاحات"',
    startLesson: 'اشرح لي',
    levelAndGoal: 'المستوى والهدف واللغة',
    continueLearning: 'أكمل من حيث توقفت',
    curatedStarters: 'استكشف دروساً تفاعلية',
    askInstructor: 'اسأل',
    resumeLesson: 'استئناف الدرس',
    chapters: 'الفصول',
    transcript: 'النص',
    notes: 'الملاحظات والمصادر',
    exportMarkdown: 'تصدير Markdown',
    printPdf: 'طباعة / PDF',
    dueReviews: 'مراجعات التكرار المتباعد',
    noReviewsDue: 'أنت على اطلاع كامل — أكمل درساً لجدولة المراجعة القادمة.',
    masteryMap: 'إتقان المفاهيم والتقدم',
  },
  es: {
    ...EN_BASE,
    navExplore: 'Explorar',
    navLibrary: 'Biblioteca',
    navReviews: 'Repasos',
    navProgress: 'Progreso',
    signIn: 'Iniciar sesión',
    signOut: 'Cerrar sesión',
    heroQuestion: '¿Qué quieres aprender hoy?',
    heroPlaceholder: 'Pregunta lo que sea — "por qué hay estaciones", "explica la recursión"',
    startLesson: 'Enséñame',
    levelAndGoal: 'Nivel, objetivo e idioma',
    continueLearning: 'Continuar donde lo dejaste',
    curatedStarters: 'Explorar lecciones interactivas',
    askInstructor: 'Preguntar',
    resumeLesson: 'Reanudar lección',
    chapters: 'Capítulos',
    transcript: 'Transcripción',
    notes: 'Notas y fuentes',
    exportMarkdown: 'Exportar Markdown',
    printPdf: 'Imprimir / PDF',
    dueReviews: 'Repaso espaciado',
    noReviewsDue: 'Todo al día — completa un punto de control para programar tu próximo repaso.',
    masteryMap: 'Dominio de conceptos y progreso',
  },
  fr: {
    ...EN_BASE,
    navExplore: 'Explorer',
    navLibrary: 'Bibliothèque',
    navReviews: 'Révisions',
    navProgress: 'Progrès',
    signIn: 'Connexion',
    signOut: 'Déconnexion',
    heroQuestion: 'Que souhaitez-vous apprendre ?',
    heroPlaceholder: 'Demandez tout — "pourquoi avons-nous des saisons", "expliquez la récursivité"',
    startLesson: 'Apprendre',
    levelAndGoal: 'Niveau, objectif et langue',
    continueLearning: 'Reprendre là où vous vous êtes arrêté',
    curatedStarters: 'Explorer les leçons interactives',
    askInstructor: 'Poser une question',
    resumeLesson: 'Reprendre la leçon',
    chapters: 'Chapitres',
    transcript: 'Transcription',
    notes: 'Notes et sources',
    exportMarkdown: 'Exporter Markdown',
    printPdf: 'Imprimer / PDF',
    dueReviews: 'Répétition espacée',
    noReviewsDue: 'Tout est à jour — terminez un quiz pour planifier votre prochaine révision.',
    masteryMap: 'Maîtrise des concepts',
  },
  hi: {
    ...EN_BASE,
    navExplore: 'सीखें',
    navLibrary: 'लाइब्रेरी',
    navReviews: 'दोहराव',
    navProgress: 'प्रगति',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    heroQuestion: 'आज आप क्या सीखना चाहते हैं?',
    heroPlaceholder: 'कुछ भी पूछें — "ऋतुएँ क्यों बदलती हैं", "रिकर्शन समझाएं"',
    startLesson: 'सिखाएं',
    levelAndGoal: 'स्तर, लक्ष्य और भाषा',
    continueLearning: 'जहाँ छोड़ा था वहाँ से जारी रखें',
    curatedStarters: 'इंटरैक्टिव पाठ देखें',
    askInstructor: 'पूछें',
    resumeLesson: 'पाठ जारी रखें',
    chapters: 'अध्याय',
    transcript: 'प्रतिलेख',
    notes: 'नोट्स और स्रोत',
    exportMarkdown: 'Markdown डाउनलोड',
    printPdf: 'प्रिंट / PDF',
    dueReviews: 'स्पेस्ड रिपीटिशन रिव्यू',
    noReviewsDue: 'अभी कोई रिव्यू बाकी नहीं है — अगला रिव्यू शेड्यूल करने के लिए पाठ पूरा करें।',
    masteryMap: 'अवधारणा दक्षता और प्रगति',
  },
};

export function getTranslations(locale: UiLocale): TranslationKeys {
  return STRINGS[locale] ?? STRINGS.en;
}

export function isRtlLocale(locale: UiLocale): boolean {
  return UI_LOCALES.find((l) => l.code === locale)?.rtl ?? false;
}
