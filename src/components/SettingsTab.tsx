import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { getEnglishVoices, speakText } from '../lib/audio';
import { testApiKey } from '../lib/gemini';
import { createBackupPayload } from '../lib/storage';
import { supabase } from '../lib/supabase';
import type { AccentPreference, AppSettings, FreeGeminiModel, SpeechSpeed } from '../types';

interface SettingsTabProps {
  accountEmail: string;
  syncStatus: 'synced' | 'syncing' | 'error';
  syncError: string;
  apiKey: string;
  settings: AppSettings;
  onSaveApiKey: (key: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onImportBackup: (json: string) => void;
  onClearData: () => void;
  onSyncNow: () => void;
  onSignOut: () => void;
}

export function SettingsTab({
  accountEmail,
  syncStatus,
  syncError,
  apiKey,
  settings,
  onSaveApiKey,
  onUpdateSettings,
  onImportBackup,
  onClearData,
  onSyncNow,
  onSignOut,
}: SettingsTabProps) {
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [backupNotice, setBackupNotice] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [showPwForm, setShowPwForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwNotice, setPwNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const refresh = () => setVoices(getEnglishVoices());
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refresh;
    }
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPwNotice({ ok: false, message: 'Password must be at least 8 characters.' });
      return;
    }
    setPwBusy(true);
    setPwNotice(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwBusy(false);
    if (error) {
      setPwNotice({ ok: false, message: error.message });
    } else {
      setNewPassword('');
      setShowPwForm(false);
      setPwNotice({ ok: true, message: 'Password updated! Use your new password next time.' });
    }
  };

  const handleSaveAndTest = async () => {
    const cleaned = keyDraft.trim();
    onSaveApiKey(cleaned);
    if (!cleaned) {
      setTestResult({ ok: true, message: 'API key cleared. Preview mode is active.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const res = await testApiKey(cleaned, settings.model);
    setTestResult(res);
    setTesting(false);
  };

  const handleExport = () => {
    const payload = createBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `speakflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice('Backup downloaded to your device.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportBackup(text);
      setBackupNotice('Backup restored and synced to your account.');
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'Could not import backup.');
    } finally {
      e.target.value = '';
    }
  };

  const handleTestVoice = () => {
    speakText("Hi! It's great to practice everyday English with you today.", {
      speed: settings.speechSpeed,
      accent: settings.accent,
      preferredVoiceURI: settings.preferredVoiceURI,
    });
  };

  return (
    <div className="main-scroll">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: '1.35rem', letterSpacing: '-0.02em' }}>Settings</h1>
        <p className="setting-desc">
          History and phrasebook sync privately to your account across devices.
        </p>
      </div>

      {/* Private Account & Cloud Sync */}
      <div className="settings-group">
        <span className="section-title">Account &amp; Cloud Sync</span>
        <div className="settings-card">
          <div className="setting-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Cloud size={17} color="var(--accent)" style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <p
                  className="setting-label"
                  style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {accountEmail}
                </p>
                <p className="setting-desc">
                  {syncStatus === 'syncing'
                    ? 'Syncing with your account…'
                    : syncStatus === 'error'
                      ? 'Sync paused — saved locally'
                      : 'All history & phrases synced'}
                </p>
              </div>
            </div>
            <span className="score-pill">
              {syncStatus === 'syncing' ? 'Syncing' : syncStatus === 'error' ? 'Offline' : 'Synced'}
            </span>
          </div>

          {syncError && (
            <div className="error-banner" role="alert">
              <span>{syncError}</span>
            </div>
          )}

          {pwNotice && (
            <div className={pwNotice.ok ? 'success-banner' : 'error-banner'} role="status">
              {pwNotice.message}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="btn-sync-now"
              type="button"
              className="pill-btn secondary"
              disabled={syncStatus === 'syncing'}
              onClick={onSyncNow}
            >
              <RefreshCw size={14} />
              Sync Now
            </button>
            <button
              id="btn-toggle-change-pw"
              type="button"
              className="pill-btn secondary"
              onClick={() => {
                setShowPwForm((s) => !s);
                setPwNotice(null);
              }}
            >
              <Lock size={14} />
              {showPwForm ? 'Cancel' : 'Change Password'}
            </button>
            <button
              id="btn-sign-out"
              type="button"
              className="pill-btn danger"
              onClick={onSignOut}
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>

          {showPwForm && (
            <form
              onSubmit={handleChangePassword}
              style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}
            >
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="input-change-password"
                  type={showNewPw ? 'text' : 'password'}
                  className="text-input"
                  placeholder="New password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowNewPw((s) => !s)}
                  aria-label={showNewPw ? 'Hide password' : 'Show password'}
                >
                  {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div>
                <button
                  id="btn-save-changed-pw"
                  type="submit"
                  className="pill-btn primary"
                  disabled={pwBusy}
                >
                  {pwBusy ? 'Updating…' : 'Save New Password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Free Gemini API Key */}
      <div className="settings-group">
        <span className="section-title">Free AI Connection</span>
        <div className="settings-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <KeyRound size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
              <p className="setting-label">Google AI Studio Key</p>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--primary)',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              Get free key <ExternalLink size={12} />
            </a>
          </div>

          <p className="setting-desc" style={{ margin: 0 }}>
            Saved only in your browser&apos;s local storage and sent directly to Google&apos;s free Gemini endpoint.
          </p>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="input-gemini-api-key"
              type={showKey ? 'text' : 'password'}
              className="text-input"
              placeholder="Paste AIza... key here"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              autoComplete="off"
            />
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Hide key' : 'Show key'}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              id="btn-save-test-key"
              type="button"
              className="pill-btn primary"
              disabled={testing}
              onClick={handleSaveAndTest}
            >
              <CheckCircle2 size={14} />
              {testing ? 'Testing…' : 'Save & Test Key'}
            </button>
            {apiKey && (
              <button
                type="button"
                className="pill-btn secondary"
                onClick={() => {
                  setKeyDraft('');
                  onSaveApiKey('');
                  setTestResult({ ok: true, message: 'Key removed from this browser.' });
                }}
              >
                Remove
              </button>
            )}
          </div>

          {testResult && (
            <div className={testResult.ok ? 'success-banner' : 'error-banner'} role="status">
              {testResult.message}
            </div>
          )}

          <div>
            <label htmlFor="select-model" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
              Free Tier Model
            </label>
            <select
              id="select-model"
              className="select-input"
              value={settings.model}
              onChange={(e) => onUpdateSettings({ model: e.target.value as FreeGeminiModel })}
            >
              <option value="gemini-helium">Gemini Helium — Fast &amp; Natural (Free)</option>
              <option value="gemini-4-hydrogen">Gemini Hydrogen — Balanced (Free)</option>
              <option value="gemini-3.8-flash">Gemini 3.8 Flash — Lightweight (Free)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Voice & Playback */}
      <div className="settings-group">
        <span className="section-title">Voice & Playback</span>
        <div className="settings-card">
          <div className="setting-row">
            <div>
              <p className="setting-label">Auto-play AI replies</p>
              <p className="setting-desc">Speak partner responses aloud automatically</p>
            </div>
            <button
              id="toggle-autoplay"
              type="button"
              role="switch"
              aria-checked={settings.autoPlayReplies}
              className={`toggle ${settings.autoPlayReplies ? 'on' : ''}`}
              onClick={() => onUpdateSettings({ autoPlayReplies: !settings.autoPlayReplies })}
            >
              <span className="toggle-knob" />
            </button>
          </div>

          <div className="setting-row">
            <div>
              <p className="setting-label">Speaking speed</p>
              <p className="setting-desc">Adjust how fast replies are spoken</p>
            </div>
            <div className="segmented">
              {([0.85, 1, 1.15] as SpeechSpeed[]).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  className={`seg-btn ${settings.speechSpeed === spd ? 'active' : ''}`}
                  onClick={() => onUpdateSettings({ speechSpeed: spd })}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="select-accent" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
              English Style & Accent
            </label>
            <select
              id="select-accent"
              className="select-input"
              value={settings.accent}
              onChange={(e) =>
                onUpdateSettings({
                  accent: e.target.value as AccentPreference,
                  preferredVoiceURI: '',
                })
              }
            >
              <option value="neutral">Global / Neutral Everyday English</option>
              <option value="us">American English (US)</option>
              <option value="uk">British English (UK)</option>
              <option value="in">Indian English-friendly (Clear Global)</option>
            </select>
          </div>

          {voices.length > 0 && (
            <div>
              <label htmlFor="select-voice" className="setting-label" style={{ display: 'block', marginBottom: 6 }}>
                Phone / Browser Voice
              </label>
              <select
                id="select-voice"
                className="select-input"
                value={settings.preferredVoiceURI}
                onChange={(e) => onUpdateSettings({ preferredVoiceURI: e.target.value })}
              >
                <option value="">Automatic (matches accent above)</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <button
              id="btn-test-voice"
              type="button"
              className="pill-btn secondary"
              onClick={handleTestVoice}
            >
              <Volume2 size={14} />
              Test Voice
            </button>
          </div>
        </div>
      </div>

      {/* Appearance */}
      <div className="settings-group">
        <span className="section-title">Appearance</span>
        <div className="settings-card">
          <div className="setting-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {settings.theme === 'dark' ? <Moon size={17} /> : <Sun size={17} />}
              <div>
                <p className="setting-label">Dark Mode</p>
                <p className="setting-desc">Switch between warm light and low-glare dark</p>
              </div>
            </div>
            <button
              id="toggle-dark-mode"
              type="button"
              role="switch"
              aria-checked={settings.theme === 'dark'}
              className={`toggle ${settings.theme === 'dark' ? 'on' : ''}`}
              onClick={() =>
                onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
            >
              <span className="toggle-knob" />
            </button>
          </div>
        </div>
      </div>

      {/* Backup & Local Data */}
      <div className="settings-group">
        <span className="section-title">Backup & Device Transfer</span>
        <div className="settings-card">
          <p className="setting-desc" style={{ margin: 0 }}>
            Export your chat history and phrasebook as a JSON file to keep a backup or move between devices.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="pill-btn secondary" onClick={handleExport}>
              <Download size={14} />
              Export Backup
            </button>
            <button
              type="button"
              className="pill-btn secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              Import Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>
          {backupNotice && <div className="success-banner">{backupNotice}</div>}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            {!confirmClear ? (
              <button
                type="button"
                className="pill-btn danger"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={14} />
                Clear History & Phrasebook
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--danger)', fontWeight: 600 }}>
                  Erase all saved chats & phrases?
                </span>
                <button
                  type="button"
                  className="pill-btn danger"
                  onClick={() => {
                    onClearData();
                    setConfirmClear(false);
                    setBackupNotice('Cleared all sessions and phrases.');
                  }}
                >
                  Yes, clear
                </button>
                <button
                  type="button"
                  className="pill-btn secondary"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
