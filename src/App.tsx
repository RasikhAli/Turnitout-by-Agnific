import React, { useEffect, useState } from 'react';
import {
  PenLine,
  Activity,
  BookOpen,
  Info,
  FileCheck2,
  Github,
  Star,
  Linkedin,
  Globe,
  Menu,
  X,
} from 'lucide-react';
import { HumanizerTab } from './components/HumanizerTab';
import { CheckerTab } from './components/CheckerTab';
import { CitationTab } from './components/CitationTab';
import { WorkflowTab } from './components/WorkflowTab';
import { WelcomeModal, SOCIAL_LINKS } from './components/WelcomeModal';
import { TurnitinReportModal } from './components/TurnitinReportModal';
import { AdminPage } from './components/AdminPage';
import { AuroraCanvas } from './components/AuroraCanvas';
import { DocumentMode } from './engine/masker';
import { trackEvent } from './lib/analytics';

type TabId = 'humanizer' | 'checker' | 'citations' | 'about';

const WELCOME_SEEN_KEY = 'turnitout_welcome_seen_v1';

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/admin';
}

export const App: React.FC = () => {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(isAdminPath);
  const [activeTab, setActiveTab] = useState<TabId>('humanizer');
  const [selectedMode, setSelectedMode] = useState<DocumentMode>('text');
  const [checkerText, setCheckerText] = useState('');
  const [checkerRef, setCheckerRef] = useState('');
  const [citationText, setCitationText] = useState('');

  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    if (isAdminPath()) return false;
    try {
      return localStorage.getItem(WELCOME_SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [turnitinOpen, setTurnitinOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const onPop = () => setIsAdminRoute(isAdminPath());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const exitAdmin = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
  };

  const closeWelcome = () => {
    setWelcomeOpen(false);
    try {
      localStorage.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
      // Ignore storage error
    }
  };

  const handleSendToChecker = (outputText: string, originalText: string) => {
    setCheckerText(outputText);
    setCheckerRef(originalText);
    setActiveTab('checker');
  };

  const handleSendToCitations = (outputText: string) => {
    setCitationText(outputText);
    setActiveTab('citations');
  };

  const logSocial = (label: string) => {
    void trackEvent({
      feature: 'social_click',
      detail: `sidebar:${label}`,
      wordCount: 0,
      editsApplied: 0,
    });
  };

  if (isAdminRoute) {
    return <AdminPage onExit={exitAdmin} />;
  }

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'humanizer', label: 'Humanizer', icon: <PenLine size={16} strokeWidth={1.5} /> },
    { id: 'checker', label: 'Entropy checker', icon: <Activity size={16} strokeWidth={1.5} /> },
    { id: 'citations', label: 'Citations', icon: <BookOpen size={16} strokeWidth={1.5} /> },
    { id: 'about', label: 'About', icon: <Info size={16} strokeWidth={1.5} /> },
  ];

  const modeShortcuts: Array<{ id: DocumentMode; label: string; ext: string; dot: string }> = [
    { id: 'text', label: 'Prose & essays', ext: '.docx', dot: '#4cc38a' },
    { id: 'latex', label: 'LaTeX manuscript', ext: '.tex', dot: '#e11d48' },
    { id: 'code', label: 'Source comments', ext: '.py/.ts', dot: '#d99b26' },
  ];

  const activeItem = navItems.find((n) => n.id === activeTab)!;

  return (
    <>
      <AuroraCanvas />
      <div className="workbench">
      {mobileMenuOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-scroll">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <a
              href="#top"
              className="brand-row"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('humanizer');
                setMobileMenuOpen(false);
              }}
            >
              <img
                src="/assets/turnitout-logo-emblem.png"
                alt="Turnitout"
                className="brand-mark-img"
              />
              <div>
                <div className="brand-name">Turnitout</div>
                <div className="brand-by">by Agnific</div>
              </div>
            </a>
            <button
              type="button"
              className="btn btn-quiet mobile-only-btn"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          <div className="nav-section">
            <div className="nav-section-label">Workbench</div>
            <nav className="nav-list" aria-label="Primary navigation">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  setTurnitinOpen(true);
                  setMobileMenuOpen(false);
                }}
              >
                <span className="nav-icon">
                  <FileCheck2 size={16} strokeWidth={1.5} />
                </span>
                <span>Turnitin report</span>
                <span className="tag-dot" style={{ marginLeft: 'auto', backgroundColor: 'var(--accent)' }} />
              </button>
            </nav>
          </div>

          <div className="sidebar-modes">
            <div className="sidebar-divider" />
            <div className="nav-section" style={{ marginTop: 16 }}>
              <div className="nav-section-label">Document modes</div>
              <div className="nav-list">
                {modeShortcuts.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`mode-row ${selectedMode === m.id && activeTab === 'humanizer' ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedMode(m.id);
                      setActiveTab('humanizer');
                      setMobileMenuOpen(false);
                    }}
                  >
                    <span className="mode-dot" style={{ backgroundColor: m.dot }} />
                    <span>{m.label}</span>
                    <span className="nav-meta">{m.ext}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="sidebar-divider" />
            <div className="nav-section" style={{ marginTop: 16 }}>
              <div className="nav-section-label">Community</div>
              <div className="nav-list">
                <a
                  href={SOCIAL_LINKS.githubRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mode-row"
                  onClick={() => logSocial('Star on GitHub')}
                >
                  <span className="nav-icon"><Star size={16} strokeWidth={1.5} /></span>
                  <span>Star on GitHub</span>
                </a>
                <a
                  href={SOCIAL_LINKS.githubProfile}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mode-row"
                  onClick={() => logSocial('Follow on GitHub')}
                >
                  <span className="nav-icon"><Github size={16} strokeWidth={1.5} /></span>
                  <span>Follow on GitHub</span>
                </a>
                <a
                  href={SOCIAL_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mode-row"
                  onClick={() => logSocial('Connect on LinkedIn')}
                >
                  <span className="nav-icon"><Linkedin size={16} strokeWidth={1.5} /></span>
                  <span>Connect on LinkedIn</span>
                </a>
                <a
                  href={SOCIAL_LINKS.organization}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mode-row"
                  onClick={() => logSocial('Checkout Organization')}
                >
                  <span className="nav-icon"><Globe size={16} strokeWidth={1.5} /></span>
                  <span>Checkout Organization</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="local-status">
            <span className="status-dot" aria-hidden="true" />
            <span>Local engine · Zero uploads</span>
          </div>
          <a
            href={SOCIAL_LINKS.organization}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => logSocial('Agnific Footer Logo')}
            style={{ alignSelf: 'flex-start' }}
          >
            <img
              src="/assets/agnific-sidelogo.png"
              alt="Agnific"
              className="agnific-sidebar-logo"
            />
          </a>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar-strip">
          <div className="topbar-crumb">
            <button
              type="button"
              className="btn btn-quiet mobile-only-btn"
              style={{ padding: '0 6px', marginLeft: -6 }}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} strokeWidth={1.5} />
            </button>
            <span className="nav-icon">{activeItem.icon}</span>
            <span>{activeItem.label}</span>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-quiet hide-xs"
              onClick={() => setWelcomeOpen(true)}
            >
              Author&apos;s note
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ height: 32, padding: '0 12px', fontSize: 12 }}
              onClick={() => setTurnitinOpen(true)}
            >
              <FileCheck2 size={16} strokeWidth={1.5} />
              <span className="hide-xs">Official </span>Turnitin report
            </button>
            <span className="keycap hide-sm">Ctrl+↵</span>
          </div>
        </header>

        <main className="main-area" key={activeTab}>
          {activeTab === 'humanizer' && (
            <HumanizerTab
              externalMode={selectedMode}
              onModeChange={setSelectedMode}
              onSendToChecker={handleSendToChecker}
              onSendToCitations={handleSendToCitations}
            />
          )}
          {activeTab === 'checker' && (
            <CheckerTab initialText={checkerText} initialReference={checkerRef} />
          )}
          {activeTab === 'citations' && <CitationTab initialText={citationText} />}
          {activeTab === 'about' && <WorkflowTab />}
        </main>
      </div>

      <WelcomeModal open={welcomeOpen} onClose={closeWelcome} />
      <TurnitinReportModal open={turnitinOpen} onClose={() => setTurnitinOpen(false)} />
    </div>
    </>
  );
};

export default App;
