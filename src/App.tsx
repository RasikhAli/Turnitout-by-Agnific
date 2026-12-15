import React, { useState } from 'react';
import { PenLine, Activity, BookOpen, Info } from 'lucide-react';
import { HumanizerTab } from './components/HumanizerTab';
import { CheckerTab } from './components/CheckerTab';
import { CitationTab } from './components/CitationTab';
import { WorkflowTab } from './components/WorkflowTab';
import { DocumentMode } from './engine/masker';

type TabId = 'humanizer' | 'checker' | 'citations' | 'about';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('humanizer');
  const [selectedMode, setSelectedMode] = useState<DocumentMode>('text');
  const [checkerText, setCheckerText] = useState('');
  const [checkerRef, setCheckerRef] = useState('');
  const [citationText, setCitationText] = useState('');

  const handleSendToChecker = (outputText: string, originalText: string) => {
    setCheckerText(outputText);
    setCheckerRef(originalText);
    setActiveTab('checker');
  };

  const handleSendToCitations = (outputText: string) => {
    setCitationText(outputText);
    setActiveTab('citations');
  };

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
    <div className="workbench">
      <aside className="sidebar">
        <div>
          <a
            href="#top"
            className="brand-row"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('humanizer');
            }}
          >
            <img
              src="/assets/turnitout-mark-flat.svg"
              alt="Turnitout"
              className="brand-mark"
            />
            <div>
              <div className="brand-name">Turnitout</div>
              <div className="brand-by">by Agnific</div>
            </div>
          </a>

          <div className="nav-section">
            <div className="nav-section-label">Workbench</div>
            <nav className="nav-list" aria-label="Primary navigation">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="sidebar-modes">
            <div className="sidebar-divider" />
            <div className="nav-section" style={{ marginTop: 20 }}>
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
                    }}
                  >
                    <span className="mode-dot" style={{ backgroundColor: m.dot }} />
                    <span>{m.label}</span>
                    <span className="nav-meta">{m.ext}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="local-status">
            <span className="status-dot" aria-hidden="true" />
            <span>Local engine · Zero uploads</span>
          </div>
          <img
            src="/assets/agnific-sidelogo.png"
            alt="Agnific"
            className="agnific-sidebar-logo"
          />
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar-strip">
          <div className="topbar-crumb">
            <span className="nav-icon">{activeItem.icon}</span>
            <span>{activeItem.label}</span>
          </div>
          <div className="topbar-right">
            <span className="mono">Deterministic v1.0</span>
            <span className="keycap">Ctrl+↵</span>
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
    </div>
  );
};

export default App;
