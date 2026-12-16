import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, LogOut, RefreshCw, Shield, Trash2 } from 'lucide-react';
import {
  AdminSummary,
  AnalyticsFeature,
  clearLocalAnalytics,
  fetchAnalyticsSummary,
  isFirebaseConfigured,
} from '../lib/analytics';
import { triggerDownload } from '../engine/docProcessor';

const ADMIN_SESSION_KEY = 'turnitout_admin_auth_v1';

const FEATURE_LABELS: Record<AnalyticsFeature, string> = {
  humanizer: 'Humanizer runs',
  entropy_checker: 'Entropy checks',
  citations: 'Citation generations',
  batch_files: 'Batch file runs',
  turnitin_order: 'Turnitin report orders',
  social_click: 'Community link clicks',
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
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchAnalyticsSummary();
    setSummary(data);
    setLoading(false);
  };

  useEffect(() => {
    if (authed) {
      void loadData();
    }
  }, [authed]);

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
    if (!summary) return;
    const header = 'timestamp,session,feature,detail,words,edits,risk_before,risk_after,order_docs,order_pkr\n';
    const rows = summary.recentEvents
      .map((ev) =>
        [
          new Date(ev.createdAt).toISOString(),
          ev.sessionId,
          ev.feature,
          `"${(ev.detail || '').replace(/"/g, '""')}"`,
          ev.wordCount ?? 0,
          ev.editsApplied ?? 0,
          ev.riskBefore ?? '',
          ev.riskAfter ?? '',
          ev.orderDocs ?? '',
          ev.orderTotalPkr ?? '',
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
      <div className="admin-gate-shell">
        <div className="card admin-gate-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <img src="/assets/turnitout-logo-emblem.png" alt="Turnitout" style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover' }} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>Turnitout Admin</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Analytics & usage console</div>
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

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 4 }}>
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
    );
  }

  const maxFeatureCount = summary
    ? Math.max(1, ...Object.values(summary.byFeature))
    : 1;

  return (
    <div className="main-area" style={{ margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Admin<span className="page-title-muted">Usage analytics</span>
          </h1>
          <p className="page-sub">
            Feature usage, risk-reduction outcomes, and Turnitin report order activity
          </p>
        </div>

        <div className="action-group">
          <span className="tag">
            <span
              className="tag-dot"
              style={{
                backgroundColor:
                  summary?.source === 'firebase' ? 'var(--positive)' : 'var(--warning)',
              }}
            />
            {summary?.source === 'firebase' ? 'Firebase connected' : 'Local store (set .env for Firebase)'}
          </span>
          <button type="button" className="btn btn-secondary" onClick={loadData} disabled={loading}>
            <RefreshCw size={16} strokeWidth={1.5} />
            Refresh
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleExportCsv} disabled={!summary}>
            <Download size={16} strokeWidth={1.5} />
            Export CSV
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
            Showing events stored in this browser. Copy <code>.env.example</code> to <code>.env</code> and add your <code>VITE_FIREBASE_DATABASE_URL</code> and Firebase Web App keys to sync live analytics across all users.
          </div>
        </div>
      )}

      {summary && (
        <div className="section-stack">
          <div className="stat-row">
            <div className="stat-card">
              <div className="stat-label">Total actions</div>
              <div className="stat-value">{summary.totalRuns.toLocaleString()}</div>
              <div className="stat-delta">{summary.uniqueSessions} unique sessions</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">Words processed</div>
              <div className="stat-value">{summary.totalWords.toLocaleString()}</div>
              <div className="stat-delta">Across all runs</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">Avg risk drop</div>
              <div className="stat-value c-positive">-{summary.avgRiskDrop}%</div>
              <div className="stat-delta">Before vs after humanizer</div>
            </div>

            <div className="stat-card">
              <div className="stat-label">Turnitin orders</div>
              <div className="stat-value">{summary.turnitinOrders}</div>
              <div className="stat-delta">PKR {summary.turnitinEstimatedPkr.toLocaleString()} est.</div>
            </div>
          </div>

          <div className="asymmetric-grid">
            <div className="card">
              <div className="card-head">
                <span className="card-title">Recent activity ledger</span>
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
                    Clear local
                  </button>
                )}
              </div>
              {summary.recentEvents.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  No activity recorded yet. Run the Humanizer, Checker, or Citations to see live entries here.
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Feature</th>
                        <th>Detail</th>
                        <th className="num">Words</th>
                        <th className="num">Risk shift</th>
                        <th className="num">Edits</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentEvents.map((ev, idx) => (
                        <tr key={ev.id ?? `${ev.createdAt}-${idx}`}>
                          <td className="mono" style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {new Date(ev.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td>{FEATURE_LABELS[ev.feature]}</td>
                          <td style={{ color: 'var(--text-secondary)' }}>{ev.detail}</td>
                          <td className="num mono">{ev.wordCount || '—'}</td>
                          <td className="num mono">
                            {typeof ev.riskBefore === 'number' && typeof ev.riskAfter === 'number'
                              ? `${ev.riskBefore}% → ${ev.riskAfter}%`
                              : '—'}
                          </td>
                          <td className="num mono">{ev.editsApplied || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <span className="card-title">Feature breakdown</span>
              </div>
              <div className="section-stack" style={{ gap: 14 }}>
                {(Object.entries(summary.byFeature) as Array<[AnalyticsFeature, number]>).map(
                  ([key, count]) => (
                    <div key={key}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 13,
                          marginBottom: 6,
                        }}
                      >
                        <span style={{ color: 'var(--text-secondary)' }}>{FEATURE_LABELS[key]}</span>
                        <span className="mono tabular">{count}</span>
                      </div>
                      <div className="meter-track">
                        <div
                          className="meter-fill"
                          style={{
                            width: `${Math.round((count / maxFeatureCount) * 100)}%`,
                            backgroundColor:
                              key === 'turnitin_order' ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
