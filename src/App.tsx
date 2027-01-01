import { useEffect, useState } from 'react';
import {
  AudioLines,
  BookMarked,
  Clock,
  MessageCircle,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { ConversationView } from './components/ConversationView';
import { HistoryTab } from './components/HistoryTab';
import { PhrasebookTab } from './components/PhrasebookTab';
import { PracticeHome } from './components/PracticeHome';
import { ScorecardModal } from './components/ScorecardModal';
import { SettingsTab } from './components/SettingsTab';
import {
  clearAllData,
  loadApiKey,
  loadPhrases,
  loadSessions,
  loadSettings,
  restoreBackupPayload,
  saveApiKey,
  savePhrases,
  saveSessions,
  saveSettings,
} from './lib/storage';
import type {
  AppSettings,
  CoachingTip,
  PhraseItem,
  PracticeSession,
  Scenario,
  SessionScorecard,
  TabId,
} from './types';

export default function App() {
  const [tab, setTab] = useState<TabId>('practice');
  const [apiKey, setApiKey] = useState<string>(() => loadApiKey());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<PracticeSession[]>(() => loadSessions());
  const [phrases, setPhrases] = useState<PhraseItem[]>(() => loadPhrases());

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [scorecardView, setScorecardView] = useState<{
    scorecard: SessionScorecard;
    scenarioTitle: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#111418' : '#F9F8F5');
    }
  }, [settings.theme]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  };

  const handleSaveApiKey = (nextKey: string) => {
    setApiKey(nextKey);
    saveApiKey(nextKey);
  };

  const startScenario = (scenario: Scenario) => {
    const now = new Date().toISOString();
    const newSession: PracticeSession = {
      id: `sess-${Date.now()}`,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      scenarioRole: scenario.roleInstruction,
      messages: [
        {
          id: `open-${Date.now()}`,
          role: 'assistant',
          text: scenario.openingMessage,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
      status: 'active',
    };

    setSessions((prev) => {
      const next = [newSession, ...prev];
      saveSessions(next);
      return next;
    });
    setActiveSessionId(newSession.id);
  };

  const updateSession = (updated: PracticeSession) => {
    setSessions((prev) => {
      const next = prev.map((s) => (s.id === updated.id ? updated : s));
      saveSessions(next);
      return next;
    });
  };

  const deleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveSessions(next);
      return next;
    });
    if (activeSessionId === id) setActiveSessionId(null);
  };

  const isPhraseSaved = (original: string, moreNatural: string): boolean => {
    const o = original.trim().toLowerCase();
    const m = moreNatural.trim().toLowerCase();
    return phrases.some(
      (p) => p.original.trim().toLowerCase() === o && p.moreNatural.trim().toLowerCase() === m,
    );
  };

  const handleSavePhrase = (tip: CoachingTip, scenarioTitle: string) => {
    if (isPhraseSaved(tip.original, tip.moreNatural)) return;
    const item: PhraseItem = {
      id: `phr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      original: tip.original,
      moreNatural: tip.moreNatural,
      why: tip.why,
      pronunciationNote: tip.pronunciationNote,
      scenarioTitle,
      mastered: false,
      savedAt: new Date().toISOString(),
    };
    setPhrases((prev) => {
      const next = [item, ...prev];
      savePhrases(next);
      return next;
    });
  };

  const handleToggleMastered = (id: string) => {
    setPhrases((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, mastered: !p.mastered } : p));
      savePhrases(next);
      return next;
    });
  };

  const handleDeletePhrase = (id: string) => {
    setPhrases((prev) => {
      const next = prev.filter((p) => p.id !== id);
      savePhrases(next);
      return next;
    });
  };

  const handleImportBackup = (json: string) => {
    const restored = restoreBackupPayload(json);
    setSettings(restored.settings);
    setSessions(restored.sessions);
    setPhrases(restored.phrases);
  };

  const handleClearData = () => {
    clearAllData();
    setSessions([]);
    setPhrases([]);
    setActiveSessionId(null);
  };

  const unmasteredCount = phrases.filter((p) => !p.mastered).length;

  return (
    <div className="app-outer">
      <div className="app-shell">
        {activeSession ? (
          <ConversationView
            session={activeSession}
            settings={settings}
            apiKey={apiKey}
            isPhraseSaved={isPhraseSaved}
            onSavePhrase={handleSavePhrase}
            onUpdateSession={updateSession}
            onUpdateSettings={updateSettings}
            onBack={() => setActiveSessionId(null)}
            onOpenScorecard={(scorecard) =>
              setScorecardView({ scorecard, scenarioTitle: activeSession.scenarioTitle })
            }
          />
        ) : (
          <>
            <header className="top-header">
              <div className="brand-mark">
                <div className="brand-badge" aria-hidden="true">
                  <AudioLines size={18} />
                </div>
                <span className="brand-title">SpeakFlow</span>
              </div>
              <div className="header-actions">
                <button
                  id="btn-header-theme"
                  type="button"
                  className="icon-btn"
                  aria-label="Toggle dark mode"
                  onClick={() =>
                    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                  }
                >
                  {settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
                </button>
              </div>
            </header>

            {tab === 'practice' && (
              <PracticeHome
                hasApiKey={Boolean(apiKey)}
                onSelectScenario={startScenario}
                onOpenSettings={() => setTab('settings')}
              />
            )}

            {tab === 'phrasebook' && (
              <PhrasebookTab
                phrases={phrases}
                settings={settings}
                onToggleMastered={handleToggleMastered}
                onDeletePhrase={handleDeletePhrase}
              />
            )}

            {tab === 'history' && (
              <HistoryTab
                sessions={sessions}
                onResumeSession={(s) => setActiveSessionId(s.id)}
                onViewScorecard={(s) =>
                  s.scorecard &&
                  setScorecardView({ scorecard: s.scorecard, scenarioTitle: s.scenarioTitle })
                }
                onDeleteSession={deleteSession}
              />
            )}

            {tab === 'settings' && (
              <SettingsTab
                apiKey={apiKey}
                settings={settings}
                onSaveApiKey={handleSaveApiKey}
                onUpdateSettings={updateSettings}
                onImportBackup={handleImportBackup}
                onClearData={handleClearData}
              />
            )}

            <nav className="bottom-nav" aria-label="Main navigation">
              <button
                id="nav-practice"
                type="button"
                className={`nav-item ${tab === 'practice' ? 'active' : ''}`}
                onClick={() => setTab('practice')}
              >
                <MessageCircle size={20} />
                <span>Practice</span>
              </button>
              <button
                id="nav-phrasebook"
                type="button"
                className={`nav-item ${tab === 'phrasebook' ? 'active' : ''}`}
                onClick={() => setTab('phrasebook')}
              >
                <BookMarked size={20} />
                <span>Phrases</span>
                {unmasteredCount > 0 && <span className="nav-badge">{unmasteredCount}</span>}
              </button>
              <button
                id="nav-history"
                type="button"
                className={`nav-item ${tab === 'history' ? 'active' : ''}`}
                onClick={() => setTab('history')}
              >
                <Clock size={20} />
                <span>History</span>
              </button>
              <button
                id="nav-settings"
                type="button"
                className={`nav-item ${tab === 'settings' ? 'active' : ''}`}
                onClick={() => setTab('settings')}
              >
                <Settings size={20} />
                <span>Settings</span>
              </button>
            </nav>
          </>
        )}

        {scorecardView && (
          <ScorecardModal
            scorecard={scorecardView.scorecard}
            scenarioTitle={scorecardView.scenarioTitle}
            settings={settings}
            isPhraseSaved={isPhraseSaved}
            onSavePhrase={handleSavePhrase}
            onClose={() => setScorecardView(null)}
            onDone={() => {
              setScorecardView(null);
              setActiveSessionId(null);
              setTab('practice');
            }}
          />
        )}
      </div>
    </div>
  );
}
