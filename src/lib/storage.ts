import type { AppSettings, PhraseItem, PracticeSession } from '../types';

const KEYS = {
  apiKey: 'speakflow_gemini_api_key',
  settings: 'speakflow_settings_v1',
  sessions: 'speakflow_sessions_v1',
  phrases: 'speakflow_phrases_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  autoPlayReplies: true,
  speechSpeed: 1,
  accent: 'neutral',
  preferredVoiceURI: '',
  model: 'gemini-helium',
  defaultViewMode: 'chat',
};

const SEED_PHRASES: PhraseItem[] = [
  {
    id: 'seed-1',
    original: 'I am having a busy day since morning.',
    moreNatural: "It's been a really busy day since this morning.",
    why: 'Native speakers usually use "It\'s been..." for ongoing time periods starting earlier today.',
    scenarioTitle: 'Chat about my day',
    mastered: false,
    savedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
  {
    id: 'seed-2',
    original: 'Can you give me one coffee with less sugar?',
    moreNatural: 'Could I get a coffee, lightly sweetened please?',
    why: '"Could I get..." sounds warmer and more natural at a cafe than "Can you give me...".',
    pronunciationNote: 'Link "Could I" smoothly like "Cuh-dai" for an effortless rhythm.',
    scenarioTitle: 'Coffee shop & ordering',
    mastered: false,
    savedAt: new Date(Date.now() - 86400_000).toISOString(),
  },
];

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadApiKey(): string {
  try {
    return localStorage.getItem(KEYS.apiKey) ?? '';
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(KEYS.apiKey, trimmed);
    } else {
      localStorage.removeItem(KEYS.apiKey);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): AppSettings {
  try {
    const stored = safeParse<Partial<AppSettings>>(
      localStorage.getItem(KEYS.settings),
      {},
    );
    return { ...DEFAULT_SETTINGS, ...stored };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSessions(): PracticeSession[] {
  try {
    return safeParse<PracticeSession[]>(localStorage.getItem(KEYS.sessions), []);
  } catch {
    return [];
  }
}

export function saveSessions(sessions: PracticeSession[]): void {
  try {
    localStorage.setItem(KEYS.sessions, JSON.stringify(sessions.slice(0, 80)));
  } catch {
    // ignore
  }
}

export function loadPhrases(): PhraseItem[] {
  try {
    const raw = localStorage.getItem(KEYS.phrases);
    if (raw === null) {
      localStorage.setItem(KEYS.phrases, JSON.stringify(SEED_PHRASES));
      return SEED_PHRASES;
    }
    return safeParse<PhraseItem[]>(raw, []);
  } catch {
    return [];
  }
}

export function savePhrases(phrases: PhraseItem[]): void {
  try {
    localStorage.setItem(KEYS.phrases, JSON.stringify(phrases));
  } catch {
    // ignore
  }
}

export interface SpeakFlowBackup {
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  sessions: PracticeSession[];
  phrases: PhraseItem[];
}

export function createBackupPayload(): SpeakFlowBackup {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    sessions: loadSessions(),
    phrases: loadPhrases(),
  };
}

export function restoreBackupPayload(rawJson: string): {
  settings: AppSettings;
  sessions: PracticeSession[];
  phrases: PhraseItem[];
} {
  const parsed = JSON.parse(rawJson) as Partial<SpeakFlowBackup>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const settings = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) };
  const sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  const phrases = Array.isArray(parsed.phrases) ? parsed.phrases : [];
  saveSettings(settings);
  saveSessions(sessions);
  savePhrases(phrases);
  return { settings, sessions, phrases };
}

export function clearAllData(): void {
  try {
    localStorage.removeItem(KEYS.sessions);
    localStorage.removeItem(KEYS.phrases);
  } catch {
    // ignore
  }
}
