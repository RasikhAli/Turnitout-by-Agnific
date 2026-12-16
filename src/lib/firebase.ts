import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getDatabase, Database } from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.databaseURL && (firebaseConfig.apiKey || firebaseConfig.projectId));
}

let cachedApp: FirebaseApp | null = null;
let cachedRtdb: Database | null = null;

export function getRealtimeDb(): Database | null {
  if (!isFirebaseConfigured()) return null;
  if (cachedRtdb) return cachedRtdb;
  cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  cachedRtdb = getDatabase(cachedApp);
  return cachedRtdb;
}
