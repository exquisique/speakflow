import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AudioLines,
  BookMarked,
  Clock,
  Cloud,
  MessageCircle,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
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
import {
  ALLOWED_EMAIL,
  clearCloudData,
  deletePhraseCloud,
  deleteSessionCloud,
  fetchCloudState,
  isAllowedEmail,
  supabase,
  upsertPhraseCloud,
  upsertSessionCloud,
  upsertSettingsCloud,
} from './lib/supabase';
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
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState('');
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error'>('synced');
  const [syncError, setSyncError] = useState('');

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

  const syncFromCloud = useCallback(async (userId: string) => {
    setSyncStatus('syncing');
    setSyncError('');
    try {
      const cloud = await fetchCloudState(userId);
      const localSessions = loadSessions();
      const localPhrases = loadPhrases();
      const localSettings = loadSettings();

      // If cloud is brand-new and user has local data on this device, migrate it up once
      if (cloud.sessions.length === 0 && localSessions.length > 0) {
        await Promise.all(localSessions.map((s) => upsertSessionCloud(userId, s)));
        setSessions(localSessions);
      } else {
        setSessions(cloud.sessions);
        saveSessions(cloud.sessions);
      }

      if (cloud.phrases.length === 0 && localPhrases.length > 0) {
        await Promise.all(localPhrases.map((p) => upsertPhraseCloud(userId, p)));
        setPhrases(localPhrases);
      } else {
        setPhrases(cloud.phrases);
        savePhrases(cloud.phrases);
      }

      if (cloud.settings) {
        setSettings(cloud.settings);
        saveSettings(cloud.settings);
      } else {
        await upsertSettingsCloud(userId, localSettings);
      }

      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Could not sync with cloud.');
    }
  }, []);

  useEffect(() => {
    let active = true;

    const handleSessionUser = async (nextUser: User | null) => {
      if (!active) return;
      if (nextUser && !isAllowedEmail(nextUser.email)) {
        await supabase.auth.signOut();
        if (!active) return;
        setUser(null);
        setBlockedNotice(
          `Access denied. This private SpeakFlow space is locked to ${ALLOWED_EMAIL}.`,
        );
        setAuthLoading(false);
        return;
      }

      setBlockedNotice('');
      setUser(nextUser);
      setAuthLoading(false);

      if (nextUser) {
        void syncFromCloud(nextUser.id);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      void handleSessionUser(data.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
      }
      void handleSessionUser(session?.user ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [syncFromCloud]);

  const runCloudWrite = (task: () => Promise<void>) => {
    if (!user) return;
    setSyncStatus('syncing');
    task()
      .then(() => {
        setSyncStatus('synced');
        setSyncError('');
      })
      .catch((err) => {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Cloud sync failed.');
      });
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      if (user) {
        runCloudWrite(() => upsertSettingsCloud(user.id, next));
      }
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
    if (user) {
      runCloudWrite(() => upsertSessionCloud(user.id, newSession));
    }
    setActiveSessionId(newSession.id);
  };

  const updateSession = (updated: PracticeSession) => {
    setSessions((prev) => {
      const next = prev.map((s) => (s.id === updated.id ? updated : s));
      saveSessions(next);
      return next;
    });
    if (user) {
      runCloudWrite(() => upsertSessionCloud(user.id, updated));
    }
  };

  const deleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveSessions(next);
      return next;
    });
    if (user) {
      runCloudWrite(() => deleteSessionCloud(user.id, id));
    }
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
    if (user) {
      runCloudWrite(() => upsertPhraseCloud(user.id, item));
    }
  };

  const handleToggleMastered = (id: string) => {
    let updatedItem: PhraseItem | null = null;
    setPhrases((prev) => {
      const next = prev.map((p) => {
        if (p.id === id) {
          updatedItem = { ...p, mastered: !p.mastered };
          return updatedItem;
        }
        return p;
      });
      savePhrases(next);
      return next;
    });
    if (user && updatedItem) {
      const itemToSync = updatedItem;
      runCloudWrite(() => upsertPhraseCloud(user.id, itemToSync));
    }
  };

  const handleDeletePhrase = (id: string) => {
    setPhrases((prev) => {
      const next = prev.filter((p) => p.id !== id);
      savePhrases(next);
      return next;
    });
    if (user) {
      runCloudWrite(() => deletePhraseCloud(user.id, id));
    }
  };

  const handleImportBackup = (json: string) => {
    const restored = restoreBackupPayload(json);
    setSettings(restored.settings);
    setSessions(restored.sessions);
    setPhrases(restored.phrases);
    if (user) {
      runCloudWrite(async () => {
        await upsertSettingsCloud(user.id, restored.settings);
        await Promise.all(restored.sessions.map((s) => upsertSessionCloud(user.id, s)));
        await Promise.all(restored.phrases.map((p) => upsertPhraseCloud(user.id, p)));
      });
    }
  };

  const handleClearData = () => {
    clearAllData();
    setSessions([]);
    setPhrases([]);
    setActiveSessionId(null);
    if (user) {
      runCloudWrite(() => clearCloudData(user.id));
    }
  };

  const handleSignOut = async () => {
    setActiveSessionId(null);
    setScorecardView(null);
    await supabase.auth.signOut();
  };

  const unmasteredCount = phrases.filter((p) => !p.mastered).length;

  return (
    <div className="app-outer">
      <div className="app-shell">
        {authLoading ? (
          <div className="auth-stage">
            <div className="empty-state">
              <div className="brand-badge" style={{ width: 44, height: 44, borderRadius: 14 }}>
                <AudioLines size={22} />
              </div>
              <p style={{ margin: 0, fontWeight: 600 }}>Checking your account…</p>
            </div>
          </div>
        ) : recoveryMode ? (
          <AuthGate
            recoveryMode
            onRecoveryComplete={() => setRecoveryMode(false)}
          />
        ) : !user ? (
          <AuthGate blockedNotice={blockedNotice} />
        ) : activeSession ? (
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
                <span
                  className="chip-btn"
                  title={`Synced to ${user.email ?? ALLOWED_EMAIL}`}
                  style={{
                    color: syncStatus === 'error' ? 'var(--danger)' : 'var(--accent)',
                    borderColor: 'transparent',
                    background: syncStatus === 'error' ? 'var(--danger-soft)' : 'var(--accent-soft)',
                  }}
                >
                  <Cloud size={13} />
                  {syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'error' ? 'Offline' : 'Synced'}
                </span>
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
                accountEmail={user.email ?? ALLOWED_EMAIL}
                syncStatus={syncStatus}
                syncError={syncError}
                apiKey={apiKey}
                settings={settings}
                onSaveApiKey={handleSaveApiKey}
                onUpdateSettings={updateSettings}
                onImportBackup={handleImportBackup}
                onClearData={handleClearData}
                onSyncNow={() => void syncFromCloud(user.id)}
                onSignOut={() => void handleSignOut()}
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
