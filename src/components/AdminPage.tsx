import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, LogOut, RefreshCw, Shield, Trash2 } from 'lucide-react';
import {
  AnalyticsEvent,
  AnalyticsFeature,
  TimeRangeFilter,
  buildAdminSummary,
  clearLocalAnalytics,
  fetchRawAnalyticsEvents,
  isFirebaseConfigured,
} from '../lib/analytics';
import { triggerDownload } from '../engine/docProcessor';
import { AuroraCanvas } from './AuroraCanvas';
import { SpotlightCard } from './SpotlightCard';
import { AnimatedNumber } from './AnimatedNumber';

const ADMIN_SESSION_KEY = 'turnitout_admin_auth_v1';

const FEATURE_LABELS: Record<AnalyticsFeature, string> = {
  humanizer: 'Humanizer runs',
  entropy_checker: 'Entropy checks',
  citations: 'Citation generations',
  batch_files: 'Batch file runs',
  turnitin_order: 'Turnitin orders',
  social_click: 'Community clicks',
};

interface AdminPageProps {
  onExit: () => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({ onExit }) => {
  const envUser = (import.meta.env.VITE_ADMIN_USERNAME as string | undefined) || 'admin';
  const envPass = (import.meta.env.VITE_ADMIN_PASSWORD as string | undefined) || 'agnific-admin';
  const usingDefaultCreds = !import.meta.env.VITE_ADMIN_PASSWORD;

  const [authed, setAuthed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [rawEvents, setRawEvents] = useState<AnalyticsEvent[]>([]);
  const [dataSource, setDataSource] = useState<'firebase' | 'local'>('local');
  const [range, setRange] = useState<TimeRangeFilter>('7d');
  const [featureFilter, setFeatureFilter] = useState<AnalyticsFeature | 'all'>('all');
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const { events, source } = await fetchRawAnalyticsEvents();
    setRawEvents(events);
    setDataSource(source);
    setLoading(false);
  };

  useEffect(() => {
    if (authed) {
      void loadData();
    }
  }, [authed]);

  const summary = useMemo(
    () => buildAdminSummary(rawEvents, dataSource, range),
    [rawEvents, dataSource, range]
  );

  const filteredEvents = useMemo(() => {
    if (featureFilter === 'all') return summary.recentEvents;
    return summary.recentEvents.filter((e) => e.feature === featureFilter);
  }, [summary.recentEvents, featureFilter]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() === envUser && password === envPass) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      setAuthed(true);
      setAuthError(null);
    } else {
      setAuthError('Invalid credentials');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAuthed(false);
    setPassword('');
  };

  const handleExportCsv = () => {
    const header =
      'timestamp,session,feature,detail,words,edits,watermarks,risk_before,risk_after,order_docs,order_pkr,device,os,browser,timezone,screen\n';
    const rows = summary.recentEvents
      .map((ev) =>
        [
          new Date(ev.createdAt).toISOString(),
          ev.sessionId,
          ev.feature,
          `"${(ev.detail || '').replace(/"/g, '""')}"`,
          ev.wordCount ?? 0,
          ev.editsApplied ?? 0,
          ev.watermarksRemoved ?? 0,
          ev.riskBefore ?? '',
          ev.riskAfter ?? '',
          ev.orderDocs ?? '',
          ev.orderTotalPkr ?? '',
          ev.device ?? '',
          ev.os ?? '',
          ev.browser ?? '',
          ev.timezone ?? '',
          ev.screen ?? '',
        ].join(',')
      )
      .join('\n');
    triggerDownload(
      new Blob([header + rows], { type: 'text/csv;charset=utf-8' }),
      `Turnitout_Admin_Analytics_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  if (!authed) {
    return (
      <>
        <AuroraCanvas />
        <div className="admin-gate-shell" style={{ position: 'relative', zIndex: 1 }}>
          <div className="card beam-frame admin-gate-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <img
                src="/assets/turnitout-logo-emblem.png"
                alt="Turnitout"
                style={{ width: 36, height: 36, borderRadius: 9, objectFit: 'cover' }}
              />
              <div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>Turnitout Admin</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Realtime analytics & order console</div>
              </div>
            </div>

            <form onSubmit={handleLogin} className="section-stack" style={{ gap: 12 }}>
              <div className="field">
                <label className="field-label" htmlFor="adm-user">Username</label>
                <input
                  id="adm-user"
                  type="text"
                  className="input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="adm-pass">Password</label>
                <input
                  id="adm-pass"
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>

              {authError && (
                <div style={{ fontSize: 12, color: 'var(--negative)' }}>{authError}</div>
              )}

              <button type="submit" className="btn btn-primary btn-shimmer" style={{ width: '100%', marginTop: 4 }}>
                <Shield size={16} strokeWidth={1.5} />
                Sign in
              </button>

              <button type="button" className="btn btn-quiet" style={{ width: '100%' }} onClick={onExit}>
                <ArrowLeft size={16} strokeWidth={1.5} />
                Return to workbench
              </button>
            </form>

            {usingDefaultCreds && (
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 16, lineHeight: 1.5 }}>
                Local dev default active. Set VITE_ADMIN_USERNAME and VITE_ADMIN_PASSWORD in .env before deploying.
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  const maxFeatureCount = Math.max(1, ...Object.values(summary.byFeature));
  const maxDailyRuns = Math.max(4, ...summary.dailySeries.map((d) => d.runs));

  // Build 7-day SVG coordinates
  const chartW = 640;
  const chartH = 190;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const dayPts = summary.dailySeries.map((d, i) => ({
    x: padL + (i / Math.max(1, summary.dailySeries.length - 1)) * plotW,
    y: padT + plotH - (d.runs / maxDailyRuns) * plotH,
    ...d,
  }));

  let linePath = '';
  if (dayPts.length > 0) {
    linePath = `M ${dayPts[0].x.toFixed(1)} ${dayPts[0].y.toFixed(1)}`;
    for (let i = 0; i < dayPts.length - 1; i++) {
      const cx = ((dayPts[i].x + dayPts[i + 1].x) / 2).toFixed(1);
      linePath += ` C ${cx} ${dayPts[i].y.toFixed(1)}, ${cx} ${dayPts[i + 1].y.toFixed(1)}, ${dayPts[i + 1].x.toFixed(1)} ${dayPts[i + 1].y.toFixed(1)}`;
    }
  }
  const areaPath =
    dayPts.length >= 2
      ? `${linePath} L ${dayPts[dayPts.length - 1].x.toFixed(1)} ${padT + plotH} L ${dayPts[0].x.toFixed(1)} ${padT + plotH} Z`
      : '';

  return (
    <>
      <AuroraCanvas />
      <div className="main-area" style={{ position: 'relative', zIndex: 1 }}>
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src="/assets/turnitout-logo-emblem.png"
              alt="Turnitout"
              style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.14)' }}
            />
            <div>
              <h1 className="page-title">
                Admin<span className="page-title-muted">Analytics & insights</span>
              </h1>
              <p className="page-sub">
                Live usage volume, AI-risk reduction performance, community growth, and Turnitin report orders
              </p>
            </div>
          </div>

          <div className="action-group">
            <div className="segmented" role="group" aria-label="Time range">
              {(['24h', '7d', '30d', 'all'] as TimeRangeFilter[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`seg-btn ${range === r ? 'active' : ''}`}
                  onClick={() => setRange(r)}
                >
                  {r === 'all' ? 'All time' : r}
                </button>
              ))}
            </div>

            <span className="tag">
              <span
                className="tag-dot"
                style={{
                  backgroundColor:
                    summary.source === 'firebase' ? 'var(--positive)' : 'var(--warning)',
                }}
              />
              {summary.source === 'firebase' ? 'Realtime DB live' : 'Local store'}
            </span>

            <button type="button" className="btn btn-secondary" onClick={loadData} disabled={loading}>
              <RefreshCw size={16} strokeWidth={1.5} />
              Refresh
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
              <Download size={16} strokeWidth={1.5} />
              CSV
            </button>
            <button type="button" className="btn btn-quiet" onClick={onExit}>
              <ArrowLeft size={16} strokeWidth={1.5} />
              Workbench
            </button>
            <button type="button" className="btn btn-quiet" onClick={handleLogout}>
              <LogOut size={16} strokeWidth={1.5} />
              Sign out
            </button>
          </div>
        </div>

        {!isFirebaseConfigured() && (
          <div className="card" style={{ marginBottom: 20, borderColor: 'rgba(217, 155, 38, 0.35)' }}>
            <div className="card-title" style={{ marginBottom: 4 }}>Firebase Realtime Database not yet configured</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Showing events stored in this browser. Add <code>VITE_FIREBASE_DATABASE_URL</code> and Firebase Web App keys to <code>.env</code> to sync live analytics across all users.
            </div>
          </div>
        )}

        <div className="section-stack">
          {/* 6-Card KPI Grid */}
          <div className="admin-kpi-grid">
            <SpotlightCard className="stat-card">
              <div className="stat-label">Total actions</div>
              <div className="stat-value"><AnimatedNumber value={summary.totalRuns} /></div>
              <div className="stat-delta">{summary.runsLast24h} in last 24h</div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Unique sessions</div>
              <div className="stat-value"><AnimatedNumber value={summary.uniqueSessions} /></div>
              <div className="stat-delta">{summary.avgRunsPerSession} actions / session</div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Words processed</div>
              <div className="stat-value"><AnimatedNumber value={summary.totalWords} /></div>
              <div className="stat-delta">Avg {summary.avgWordsPerRun.toLocaleString()} words / run</div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Avg risk drop</div>
              <div className="stat-value c-positive">-{summary.avgRiskDrop}%</div>
              <div className="stat-delta">
                {summary.avgRiskBefore}% → {summary.avgRiskAfter}% avg
              </div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Watermarks purged</div>
              <div className="stat-value"><AnimatedNumber value={summary.totalWatermarks} /></div>
              <div className="stat-delta">{summary.totalEdits.toLocaleString()} total rule edits</div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Turnitin orders</div>
              <div className="stat-value c-accent"><AnimatedNumber value={summary.turnitinOrders} /></div>
              <div className="stat-delta">
                {summary.turnitinTotalDocs} docs · PKR {summary.turnitinEstimatedPkr.toLocaleString()} (${summary.turnitinEstimatedUsd.toFixed(2)})
              </div>
            </SpotlightCard>
          </div>

          {/* 7-Day Activity Trend + Feature Distribution */}
          <div className="asymmetric-grid">
            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">7-day usage trend</div>
                  <div className="card-meta">Daily actions across all Turnitout modules</div>
                </div>
                {hoverDay !== null && dayPts[hoverDay] && (
                  <span className="tag tabular">
                    {dayPts[hoverDay].label} · {dayPts[hoverDay].runs} runs · {dayPts[hoverDay].words.toLocaleString()} words
                  </span>
                )}
              </div>

              <div style={{ width: '100%', overflowX: 'auto' }}>
                <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 'auto', minWidth: 380, display: 'block' }}>
                  <defs>
                    <linearGradient id="admin-area-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e11d48" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#e11d48" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {[0, 0.5, 1].map((frac, idx) => {
                    const y = padT + plotH * (1 - frac);
                    const val = Math.round(maxDailyRuns * frac);
                    return (
                      <g key={idx}>
                        <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="rgba(237,237,237,0.07)" />
                        <text x={padL - 8} y={y + 3} textAnchor="end" fill="#7e7e86" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                          {val}
                        </text>
                      </g>
                    );
                  })}
                  {areaPath && <path d={areaPath} fill="url(#admin-area-grad)" />}
                  {linePath && <path d={linePath} fill="none" stroke="#e11d48" strokeWidth="2" strokeLinecap="round" />}
                  {dayPts.map((pt, i) => (
                    <g
                      key={pt.dateKey}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoverDay(i)}
                      onMouseLeave={() => setHoverDay(null)}
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hoverDay === i ? 5 : 3}
                        fill="#ededed"
                        stroke="#e11d48"
                        strokeWidth="2"
                      />
                      <text x={pt.x} y={chartH - 6} textAnchor="middle" fill="#7e7e86" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <span className="card-title">Feature breakdown</span>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {summary.totalRuns} total
                </span>
              </div>
              <div className="section-stack" style={{ gap: 12 }}>
                {(Object.entries(summary.byFeature) as Array<[AnalyticsFeature, number]>).map(
                  ([key, count]) => (
                    <div key={key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>{FEATURE_LABELS[key]}</span>
                        <span className="mono tabular">{count}</span>
                      </div>
                      <div className="meter-track">
                        <div
                          className="meter-fill"
                          style={{
                            width: `${Math.round((count / maxFeatureCount) * 100)}%`,
                            backgroundColor: key === 'turnitin_order' ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Secondary Insights Row: Mode Breakdown, Community Attribution & Recent Turnitin Orders */}
          <div className="admin-three-col">
            <div className="card">
              <div className="card-head">
                <span className="card-title">Popular document modes</span>
              </div>
              {summary.modeBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No humanizer runs in this range</div>
              ) : (
                <table className="data-table">
                  <tbody>
                    {summary.modeBreakdown.map((m) => (
                      <tr key={m.label}>
                        <td style={{ color: 'var(--text-secondary)', padding: '8px 0' }}>{m.label}</td>
                        <td className="num mono" style={{ padding: '8px 0' }}>{m.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <span className="card-title">Community & social clicks</span>
              </div>
              {summary.socialBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No community clicks recorded yet</div>
              ) : (
                <table className="data-table">
                  <tbody>
                    {summary.socialBreakdown.map((s) => (
                      <tr key={s.label}>
                        <td style={{ color: 'var(--text-secondary)', padding: '8px 0' }}>{s.label}</td>
                        <td className="num mono" style={{ padding: '8px 0' }}>{s.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <span className="card-title">Recent Turnitin orders</span>
                <span className="tag tabular">{summary.turnitinOrders}</span>
              </div>
              {summary.recentOrders.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No Turnitin order clicks in this range</div>
              ) : (
                <table className="data-table">
                  <tbody>
                    {summary.recentOrders.slice(0, 6).map((ord, idx) => (
                      <tr key={ord.id ?? idx}>
                        <td style={{ color: 'var(--text-secondary)', padding: '8px 0', fontSize: 12 }}>
                          {ord.detail}
                        </td>
                        <td className="num mono c-positive" style={{ padding: '8px 0' }}>
                          PKR {(ord.orderTotalPkr || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Audience Context Row: Device/OS, Browsers & Top Timezones */}
          <div className="admin-three-col">
            <div className="card">
              <div className="card-head">
                <span className="card-title">Devices &amp; OS</span>
              </div>
              {summary.deviceBreakdown.length === 0 && summary.osBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>New events will populate device &amp; OS data</div>
              ) : (
                <table className="data-table">
                  <tbody>
                    {summary.deviceBreakdown.map((d) => (
                      <tr key={`dev-${d.label}`}>
                        <td style={{ color: 'var(--text-primary)', padding: '7px 0' }}>{d.label}</td>
                        <td className="num mono" style={{ padding: '7px 0' }}>{d.count}</td>
                      </tr>
                    ))}
                    {summary.osBreakdown.map((o) => (
                      <tr key={`os-${o.label}`}>
                        <td style={{ color: 'var(--text-secondary)', padding: '7px 0' }}>{o.label}</td>
                        <td className="num mono" style={{ padding: '7px 0' }}>{o.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <span className="card-title">Browsers</span>
              </div>
              {summary.browserBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No browser telemetry yet</div>
              ) : (
                <table className="data-table">
                  <tbody>
                    {summary.browserBreakdown.map((b) => (
                      <tr key={b.label}>
                        <td style={{ color: 'var(--text-secondary)', padding: '7px 0' }}>{b.label}</td>
                        <td className="num mono" style={{ padding: '7px 0' }}>{b.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <span className="card-title">Top timezones</span>
              </div>
              {summary.timezoneBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No timezone telemetry yet</div>
              ) : (
                <table className="data-table">
                  <tbody>
                    {summary.timezoneBreakdown.map((tz) => (
                      <tr key={tz.label}>
                        <td className="mono" style={{ color: 'var(--text-secondary)', padding: '7px 0', fontSize: 12 }}>{tz.label}</td>
                        <td className="num mono" style={{ padding: '7px 0' }}>{tz.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Full Filterable Activity Ledger */}
          <div className="card">
            <div className="card-head">
              <div className="action-group">
                <span className="card-title">Activity ledger</span>
                <select
                  className="select"
                  style={{ height: 30, fontSize: 12 }}
                  value={featureFilter}
                  onChange={(e) => setFeatureFilter(e.target.value as AnalyticsFeature | 'all')}
                >
                  <option value="all">All features ({summary.recentEvents.length})</option>
                  {(Object.entries(FEATURE_LABELS) as Array<[AnalyticsFeature, string]>).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {summary.source === 'local' && (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    clearLocalAnalytics();
                    void loadData();
                  }}
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                  Clear local store
                </button>
              )}
            </div>

            {filteredEvents.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                No activity matches the selected filters.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Session</th>
                      <th>Feature</th>
                      <th>Detail</th>
                      <th>Client</th>
                      <th className="num">Words</th>
                      <th className="num">Risk shift</th>
                      <th className="num">Edits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.map((ev, idx) => (
                      <tr key={ev.id ?? `${ev.createdAt}-${idx}`}>
                        <td className="mono" style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(ev.createdAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="mono" style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                          {ev.sessionId.slice(-6)}
                        </td>
                        <td>{FEATURE_LABELS[ev.feature]}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{ev.detail}</td>
                        <td className="mono" style={{ color: 'var(--text-muted)', fontSize: 11, whiteSpace: 'nowrap' }}>
                          {ev.device
                            ? `${ev.device} · ${ev.os || '?'} · ${ev.browser || '?'}${ev.timezone ? ` · ${ev.timezone}` : ''}`
                            : '—'}
                        </td>
                        <td className="num mono">{ev.wordCount ? ev.wordCount.toLocaleString() : '—'}</td>
                        <td className="num mono">
                          {typeof ev.riskBefore === 'number' && typeof ev.riskAfter === 'number'
                            ? `${ev.riskBefore}% → ${ev.riskAfter}%`
                            : '—'}
                        </td>
                        <td className="num mono">{ev.editsApplied ? ev.editsApplied.toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
