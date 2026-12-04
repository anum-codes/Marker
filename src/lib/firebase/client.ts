import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import { LessonScript } from '../lesson-schema/schema.ts';
import { ConceptMastery, SrsCardState } from '../learner-model/fsrs.ts';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline or unconfigured.');
    }
  }
}
void testConnection();

export interface UserPrefs {
  uid: string;
  displayName?: string;
  preferredLanguage: string;
  uiLocale: string;
  theme: 'paper' | 'chalkboard';
  reducedMotion: boolean;
  dyslexiaFont: boolean;
  fontScale: number;
  updatedAt: string;
}

export interface SavedLessonRecord {
  id: string;
  ownerUid: string;
  topic: string;
  title: string;
  language: string;
  level: string;
  progressPct: number;
  currentSceneIdx: number;
  scriptJson: string;
  updatedAt: string;
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

function safeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

export async function saveUserProfile(uid: string, prefs: Omit<UserPrefs, 'uid' | 'updatedAt'>) {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      ...prefs,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveLessonToCloud(
  uid: string,
  lesson: LessonScript,
  currentSceneIdx: number,
  progressPct: number
) {
  const lessonId = safeDocId(lesson.id);
  const path = `users/${uid}/lessons/${lessonId}`;
  const serialized = JSON.stringify(lesson);
  if (serialized.length > 395000) return;
  try {
    await setDoc(doc(db, 'users', uid, 'lessons', lessonId), {
      id: lessonId,
      ownerUid: uid,
      topic: lesson.metadata.topic.slice(0, 300),
      title: lesson.metadata.title.slice(0, 200),
      language: lesson.metadata.language.slice(0, 16),
      level: lesson.metadata.level.slice(0, 40),
      progressPct: Math.min(100, Math.max(0, progressPct)),
      currentSceneIdx: Math.max(0, currentSceneIdx),
      scriptJson: serialized,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveConceptToCloud(uid: string, concept: ConceptMastery) {
  const slug = safeDocId(concept.slug);
  const path = `users/${uid}/concepts/${slug}`;
  try {
    await setDoc(doc(db, 'users', uid, 'concepts', slug), {
      ...concept,
      slug,
      ownerUid: uid,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSrsCardToCloud(uid: string, card: SrsCardState) {
  const cardId = safeDocId(card.id);
  const path = `users/${uid}/srs_cards/${cardId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'srs_cards', cardId), {
      ...card,
      id: cardId,
      ownerUid: uid,
      conceptSlug: safeDocId(card.conceptSlug),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadLearnerDataFromCloud(uid: string): Promise<{
  lessons: Array<{ lesson: LessonScript; currentSceneIdx: number; progressPct: number; updatedAt: string }>;
  concepts: ConceptMastery[];
  srsCards: SrsCardState[];
}> {
  const lessonsPath = `users/${uid}/lessons`;
  const conceptsPath = `users/${uid}/concepts`;
  const srsPath = `users/${uid}/srs_cards`;

  try {
    const [lessonsSnap, conceptsSnap, srsSnap] = await Promise.all([
      getDocs(collection(db, 'users', uid, 'lessons')),
      getDocs(collection(db, 'users', uid, 'concepts')),
      getDocs(collection(db, 'users', uid, 'srs_cards')),
    ]);

    const lessons = lessonsSnap.docs
      .map((d) => {
        const data = d.data() as SavedLessonRecord;
        try {
          return {
            lesson: JSON.parse(data.scriptJson) as LessonScript,
            currentSceneIdx: data.currentSceneIdx ?? 0,
            progressPct: data.progressPct ?? 0,
            updatedAt: data.updatedAt,
          };
        } catch {
          return null;
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const concepts = conceptsSnap.docs.map((d) => d.data() as ConceptMastery);
    const srsCards = srsSnap.docs.map((d) => d.data() as SrsCardState);
    return { lessons, concepts, srsCards };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `${lessonsPath} | ${conceptsPath} | ${srsPath}`);
  }
}
