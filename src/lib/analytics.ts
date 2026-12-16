import { get, limitToLast, orderByChild, push, query, ref } from 'firebase/database';
import { getRealtimeDb, isFirebaseConfigured } from './firebase';

export type AnalyticsFeature =
  | 'humanizer'
  | 'entropy_checker'
  | 'citations'
  | 'batch_files'
  | 'turnitin_order'
  | 'social_click';

export interface AnalyticsEvent {
  id?: string;
  sessionId: string;
  feature: AnalyticsFeature;
  detail: string;
  wordCount: number;
  editsApplied: number;
  riskBefore?: number;
  riskAfter?: number;
  watermarksRemoved?: number;
  orderDocs?: number;
  orderTotalPkr?: number;
  createdAt: number;
}

export interface AdminSummary {
  totalRuns: number;
  uniqueSessions: number;
  totalWords: number;
  avgRiskDrop: number;
  turnitinOrders: number;
  turnitinEstimatedPkr: number;
  byFeature: Record<AnalyticsFeature, number>;
  recentEvents: AnalyticsEvent[];
  source: 'firebase' | 'local';
}

const LOCAL_EVENTS_KEY = 'turnitout_analytics_events_v1';
const SESSION_KEY = 'turnitout_session_id_v1';
const RTDB_NODE = 'turnitout_events';

function getSessionId(): string {
  try {
    let sid = localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return 'sess_ephemeral';
  }
}

function readLocalEvents(): AnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEvent(ev: AnalyticsEvent): void {
  try {
    const existing = readLocalEvents();
    const updated = [ev, ...existing].slice(0, 500);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors
  }
}

export async function trackEvent(
  payload: Omit<AnalyticsEvent, 'sessionId' | 'createdAt' | 'id'>
): Promise<void> {
  // Strip undefined properties because Firebase Realtime Database rejects undefined values
  const cleanPayload: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v !== undefined) cleanPayload[k] = v;
  }

  const event: AnalyticsEvent = {
    ...(cleanPayload as Omit<AnalyticsEvent, 'sessionId' | 'createdAt' | 'id'>),
    sessionId: getSessionId(),
    createdAt: Date.now(),
  };

  // Always keep a local mirror for offline / instant fallback
  writeLocalEvent(event);

  const db = getRealtimeDb();
  if (!db) return;

  try {
    await push(ref(db, RTDB_NODE), event);
  } catch {
    // Fail silently if offline or database rules reject write
  }
}

export async function fetchAnalyticsSummary(): Promise<AdminSummary> {
  const db = getRealtimeDb();
  let events: AnalyticsEvent[] = [];
  let source: 'firebase' | 'local' = 'local';

  if (db) {
    try {
      const q = query(ref(db, RTDB_NODE), orderByChild('createdAt'), limitToLast(500));
      const snap = await get(q);
      if (snap.exists()) {
        const val = snap.val() as Record<string, Omit<AnalyticsEvent, 'id'>>;
        events = Object.entries(val)
          .map(([id, data]) => ({ id, ...data }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      }
      source = 'firebase';
    } catch {
      events = readLocalEvents();
      source = 'local';
    }
  } else {
    events = readLocalEvents();
  }

  const byFeature: Record<AnalyticsFeature, number> = {
    humanizer: 0,
    entropy_checker: 0,
    citations: 0,
    batch_files: 0,
    turnitin_order: 0,
    social_click: 0,
  };

  const sessions = new Set<string>();
  let totalWords = 0;
  let riskDropSum = 0;
  let riskDropCount = 0;
  let turnitinOrders = 0;
  let turnitinEstimatedPkr = 0;

  for (const ev of events) {
    sessions.add(ev.sessionId);
    if (byFeature[ev.feature] !== undefined) {
      byFeature[ev.feature]++;
    }
    totalWords += ev.wordCount || 0;
    if (typeof ev.riskBefore === 'number' && typeof ev.riskAfter === 'number') {
      riskDropSum += ev.riskBefore - ev.riskAfter;
      riskDropCount++;
    }
    if (ev.feature === 'turnitin_order') {
      turnitinOrders++;
      turnitinEstimatedPkr += ev.orderTotalPkr || 0;
    }
  }

  return {
    totalRuns: events.length,
    uniqueSessions: sessions.size,
    totalWords,
    avgRiskDrop: riskDropCount > 0 ? Math.round((riskDropSum / riskDropCount) * 10) / 10 : 0,
    turnitinOrders,
    turnitinEstimatedPkr,
    byFeature,
    recentEvents: events.slice(0, 60),
    source,
  };
}

export function clearLocalAnalytics(): void {
  try {
    localStorage.removeItem(LOCAL_EVENTS_KEY);
  } catch {
    // Ignore
  }
}

export { isFirebaseConfigured };
