import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getFunctions, type Functions } from 'firebase/functions';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import provisionedConfig from '../../firebase-applet-config.json';
import { getFirebaseEnvConfig, isFirebaseEnvProvided, type FirebaseConfigContract } from './firebaseConfig';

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
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function resolveFirebaseConfig(): FirebaseConfigContract | null {
  // 1. Prefer explicit environment variables when supplied
  if (isFirebaseEnvProvided()) {
    return getFirebaseEnvConfig();
  }

  // 2. Fallback to AI Studio provisioned firebase-applet-config.json (never fake credentials)
  const raw = provisionedConfig as Partial<FirebaseConfigContract>;
  if (
    raw &&
    raw.apiKey &&
    raw.projectId &&
    raw.appId &&
    raw.projectId !== 'remixed-project-id'
  ) {
    return {
      apiKey: raw.apiKey,
      authDomain: raw.authDomain ?? `${raw.projectId}.firebaseapp.com`,
      projectId: raw.projectId,
      storageBucket: raw.storageBucket ?? `${raw.projectId}.firebasestorage.app`,
      messagingSenderId: raw.messagingSenderId ?? '',
      appId: raw.appId,
      firestoreDatabaseId: raw.firestoreDatabaseId,
    };
  }

  return null;
}

export const resolvedFirebaseConfig = resolveFirebaseConfig();
export const isFirebaseConfigured = Boolean(resolvedFirebaseConfig);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let functionsInstance: Functions | null = null;

if (resolvedFirebaseConfig) {
  app = getApps().length > 0 ? getApp() : initializeApp(resolvedFirebaseConfig);
  authInstance = getAuth(app);
  void setPersistence(authInstance, browserLocalPersistence).catch(() => {
    // Fallback to default persistence in restricted iframe environments
  });
  dbInstance = resolvedFirebaseConfig.firestoreDatabaseId
    ? getFirestore(app, resolvedFirebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
  storageInstance = getStorage(app);
  functionsInstance = getFunctions(app);
}

export const firebaseApp = app;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export const functions = functionsInstance;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Firestore client is offline.');
      return false;
    }
    // Permission denied on test/connection confirms live server connectivity
    return true;
  }
}

if (db) {
  void testConnection();
}
