import { get, limitToLast, orderByChild, push, query, ref } from 'firebase/database';
import { getRealtimeDb, isFirebaseConfigured } from './firebase';

export type AnalyticsFeature =
  | 'humanizer'
  | 'entropy_checker'
  | 'citations'
  | 'batch_files'
  | 'turnitin_order'
  | 'social_click';

export type TimeRangeFilter = '24h' | '7d' | '30d' | 'all';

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
  device?: string;
  os?: string;
  browser?: string;
  timezone?: string;
  screen?: string;
  createdAt: number;
}

export interface DailyBucket {
  label: string;
  dateKey: string;
  runs: number;
  words: number;
}

export interface NamedCount {
  label: string;
  count: number;
}

export interface AdminSummary {
  totalRuns: number;
  runsLast24h: number;
  uniqueSessions: number;
  avgRunsPerSession: number;
  totalWords: number;
  avgWordsPerRun: number;
  totalEdits: number;
  totalWatermarks: number;
  avgRiskBefore: number;
  avgRiskAfter: number;
  avgRiskDrop: number;
  turnitinOrders: number;
  turnitinTotalDocs: number;
  turnitinEstimatedPkr: number;
  turnitinEstimatedUsd: number;
  byFeature: Record<AnalyticsFeature, number>;
  dailySeries: DailyBucket[];
  modeBreakdown: NamedCount[];
  socialBreakdown: NamedCount[];
  deviceBreakdown: NamedCount[];
  osBreakdown: NamedCount[];
  browserBreakdown: NamedCount[];
  timezoneBreakdown: NamedCount[];
  recentOrders: AnalyticsEvent[];
  recentEvents: AnalyticsEvent[];
  allEventsCount: number;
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
    const updated = [ev, ...existing].slice(0, 1000);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors
  }
}

function getClientContext(): Pick<AnalyticsEvent, 'device' | 'os' | 'browser' | 'timezone' | 'screen'> {
  if (typeof navigator === 'undefined') {
    return { device: 'Unknown', os: 'Unknown', browser: 'Unknown', timezone: 'Unknown', screen: 'Unknown' };
  }
  const ua = navigator.userAgent || '';

  let device = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) device = 'Tablet';
  else if (/Mobile|iPhone|iPod|Android|BlackBerry|IEMobile|Opera Mini/i.test(ua)) device = 'Mobile';

  let os = 'Unknown';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Other';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let timezone = 'Unknown';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown';
  } catch {
    timezone = 'Unknown';
  }

  const screen =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}×${window.screen.height}`
      : 'Unknown';

  return { device, os, browser, timezone, screen };
}

export async function trackEvent(
  payload: Omit<AnalyticsEvent, 'sessionId' | 'createdAt' | 'id'>
): Promise<void> {
  const cleanPayload: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v !== undefined) cleanPayload[k] = v;
  }

  const ctx = getClientContext();
  const event: AnalyticsEvent = {
    ...(cleanPayload as Omit<AnalyticsEvent, 'sessionId' | 'createdAt' | 'id'>),
    ...ctx,
    sessionId: getSessionId(),
    createdAt: Date.now(),
  };

  writeLocalEvent(event);

  const db = getRealtimeDb();
  if (!db) return;

  try {
    await push(ref(db, RTDB_NODE), event);
  } catch {
    // Fail silently if offline or database rules reject write
  }
}

export function buildAdminSummary(
  allEvents: AnalyticsEvent[],
  source: 'firebase' | 'local',
  range: TimeRangeFilter = 'all'
): AdminSummary {
  const now = Date.now();
  const rangeMs: Record<TimeRangeFilter, number> = {
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000,
    all: Infinity,
  };

  const cutoff = range === 'all' ? 0 : now - rangeMs[range];
  const events = allEvents.filter((e) => (e.createdAt || 0) >= cutoff);

  const byFeature: Record<AnalyticsFeature, number> = {
    humanizer: 0,
    entropy_checker: 0,
    citations: 0,
    batch_files: 0,
    turnitin_order: 0,
    social_click: 0,
  };

  const sessions = new Set<string>();
  let runsLast24h = 0;
  let totalWords = 0;
  let wordBearingRuns = 0;
  let totalEdits = 0;
  let totalWatermarks = 0;
  let riskBeforeSum = 0;
  let riskAfterSum = 0;
  let riskCount = 0;
  let turnitinOrders = 0;
  let turnitinTotalDocs = 0;
  let turnitinEstimatedPkr = 0;

  const modeCounts = new Map<string, number>();
  const socialCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();
  const osCounts = new Map<string, number>();
  const browserCounts = new Map<string, number>();
  const tzCounts = new Map<string, number>();
  const recentOrders: AnalyticsEvent[] = [];

  // Build 7-day buckets
  const dailyMap = new Map<string, DailyBucket>();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let d = 6; d >= 0; d--) {
    const dt = new Date(now - d * 24 * 60 * 60 * 1000);
    const key = dt.toISOString().slice(0, 10);
    dailyMap.set(key, {
      dateKey: key,
      label: `${dayNames[dt.getDay()]} ${dt.getDate()}`,
      runs: 0,
      words: 0,
    });
  }

  for (const ev of events) {
    sessions.add(ev.sessionId);
    if (now - (ev.createdAt || 0) <= 24 * 60 * 60 * 1000) {
      runsLast24h++;
    }
    if (byFeature[ev.feature] !== undefined) {
      byFeature[ev.feature]++;
    }
    if (ev.wordCount > 0) {
      totalWords += ev.wordCount;
      wordBearingRuns++;
    }
    totalEdits += ev.editsApplied || 0;
    totalWatermarks += ev.watermarksRemoved || 0;

    if (typeof ev.riskBefore === 'number' && typeof ev.riskAfter === 'number') {
      riskBeforeSum += ev.riskBefore;
      riskAfterSum += ev.riskAfter;
      riskCount++;
    }

    if (ev.feature === 'turnitin_order') {
      turnitinOrders++;
      turnitinTotalDocs += ev.orderDocs || 1;
      turnitinEstimatedPkr += ev.orderTotalPkr || 0;
      recentOrders.push(ev);
    }

    if (ev.feature === 'humanizer' && ev.detail) {
      const firstPart = ev.detail.split('·')[0]?.trim() || 'text';
      const label =
        firstPart === 'latex' ? 'LaTeX (.tex)' : firstPart === 'code' ? 'Source code' : 'Prose & essays';
      modeCounts.set(label, (modeCounts.get(label) || 0) + 1);
    }

    if (ev.feature === 'social_click' && ev.detail) {
      const cleanLabel = ev.detail.includes(':') ? ev.detail.split(':').slice(1).join(':').trim() : ev.detail;
      socialCounts.set(cleanLabel, (socialCounts.get(cleanLabel) || 0) + 1);
    }

    if (ev.device) deviceCounts.set(ev.device, (deviceCounts.get(ev.device) || 0) + 1);
    if (ev.os) osCounts.set(ev.os, (osCounts.get(ev.os) || 0) + 1);
    if (ev.browser) browserCounts.set(ev.browser, (browserCounts.get(ev.browser) || 0) + 1);
    if (ev.timezone) tzCounts.set(ev.timezone, (tzCounts.get(ev.timezone) || 0) + 1);

    const dayKey = new Date(ev.createdAt || now).toISOString().slice(0, 10);
    const bucket = dailyMap.get(dayKey);
    if (bucket) {
      bucket.runs += 1;
      bucket.words += ev.wordCount || 0;
    }
  }

  const avgRiskBefore = riskCount > 0 ? Math.round((riskBeforeSum / riskCount) * 10) / 10 : 0;
  const avgRiskAfter = riskCount > 0 ? Math.round((riskAfterSum / riskCount) * 10) / 10 : 0;
  const avgRiskDrop = riskCount > 0 ? Math.round(((riskBeforeSum - riskAfterSum) / riskCount) * 10) / 10 : 0;

  return {
    totalRuns: events.length,
    runsLast24h,
    uniqueSessions: sessions.size,
    avgRunsPerSession:
      sessions.size > 0 ? Math.round((events.length / sessions.size) * 10) / 10 : 0,
    totalWords,
    avgWordsPerRun: wordBearingRuns > 0 ? Math.round(totalWords / wordBearingRuns) : 0,
    totalEdits,
    totalWatermarks,
    avgRiskBefore,
    avgRiskAfter,
    avgRiskDrop,
    turnitinOrders,
    turnitinTotalDocs,
    turnitinEstimatedPkr,
    turnitinEstimatedUsd: Math.round((turnitinEstimatedPkr / 275) * 100) / 100,
    byFeature,
    dailySeries: Array.from(dailyMap.values()),
    modeBreakdown: Array.from(modeCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    socialBreakdown: Array.from(socialCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    deviceBreakdown: Array.from(deviceCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    osBreakdown: Array.from(osCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    browserBreakdown: Array.from(browserCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    timezoneBreakdown: Array.from(tzCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    recentOrders: recentOrders.slice(0, 20),
    recentEvents: events.slice(0, 100),
    allEventsCount: allEvents.length,
    source,
  };
}

export async function fetchRawAnalyticsEvents(): Promise<{
  events: AnalyticsEvent[];
  source: 'firebase' | 'local';
}> {
  const db = getRealtimeDb();
  if (db) {
    try {
      const q = query(ref(db, RTDB_NODE), orderByChild('createdAt'), limitToLast(1000));
      const snap = await get(q);
      if (snap.exists()) {
        const val = snap.val() as Record<string, Omit<AnalyticsEvent, 'id'>>;
        const events = Object.entries(val)
          .map(([id, data]) => ({ id, ...data }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        return { events, source: 'firebase' };
      }
      return { events: [], source: 'firebase' };
    } catch {
      return { events: readLocalEvents(), source: 'local' };
    }
  }
  return { events: readLocalEvents(), source: 'local' };
}

export async function fetchAnalyticsSummary(range: TimeRangeFilter = 'all'): Promise<AdminSummary> {
  const { events, source } = await fetchRawAnalyticsEvents();
  return buildAdminSummary(events, source, range);
}

export function clearLocalAnalytics(): void {
  try {
    localStorage.removeItem(LOCAL_EVENTS_KEY);
  } catch {
    // Ignore
  }
}

export { isFirebaseConfigured };
