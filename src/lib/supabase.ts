import { createClient } from '@supabase/supabase-js';
import type { AppSettings, ChatMessage, PhraseItem, PracticeSession, SessionScorecard } from '../types';
import { DEFAULT_SETTINGS } from './storage';

export const SUPABASE_URL = 'https://tmitpopwdvndzlubdyuw.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_jjDVf1HaEdKtWN1EXanbeQ_CL6h7Ysn';
export const ALLOWED_EMAIL = 'iampanky01@gmail.com';

export function isAllowedEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === ALLOWED_EMAIL;
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

interface SessionRow {
  id: string;
  user_id: string;
  scenario_id: string;
  scenario_title: string;
  scenario_role: string;
  messages: ChatMessage[];
  scorecard: SessionScorecard | null;
  status: 'active' | 'completed';
  created_at: string;
  updated_at: string;
}

interface PhraseRow {
  id: string;
  user_id: string;
  original: string;
  more_natural: string;
  why: string;
  pronunciation_note: string | null;
  scenario_title: string;
  mastered: boolean;
  saved_at: string;
}

interface SettingsRow {
  user_id: string;
  theme: 'light' | 'dark';
  auto_play_replies: boolean;
  speech_speed: number;
  accent: AppSettings['accent'];
  preferred_voice_uri: string;
  model: AppSettings['model'];
  default_view_mode: AppSettings['defaultViewMode'];
  updated_at: string;
}

function rowToSession(row: SessionRow): PracticeSession {
  return {
    id: row.id,
    scenarioId: row.scenario_id,
    scenarioTitle: row.scenario_title,
    scenarioRole: row.scenario_role,
    messages: Array.isArray(row.messages) ? row.messages : [],
    scorecard: row.scorecard ?? undefined,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPhrase(row: PhraseRow): PhraseItem {
  return {
    id: row.id,
    original: row.original,
    moreNatural: row.more_natural,
    why: row.why,
    pronunciationNote: row.pronunciation_note ?? undefined,
    scenarioTitle: row.scenario_title,
    mastered: Boolean(row.mastered),
    savedAt: row.saved_at,
  };
}

function rowToSettings(row: SettingsRow): AppSettings {
  const speed = Number(row.speech_speed);
  const safeSpeed: AppSettings['speechSpeed'] =
    speed === 0.85 || speed === 1.15 ? speed : 1;
  return {
    ...DEFAULT_SETTINGS,
    theme: row.theme === 'dark' ? 'dark' : 'light',
    autoPlayReplies: Boolean(row.auto_play_replies),
    speechSpeed: safeSpeed,
    accent: row.accent ?? 'neutral',
    preferredVoiceURI: row.preferred_voice_uri ?? '',
    model: row.model ?? 'gemini-helium',
    defaultViewMode: row.default_view_mode === 'orb' ? 'orb' : 'chat',
  };
}

export async function fetchCloudState(userId: string): Promise<{
  sessions: PracticeSession[];
  phrases: PhraseItem[];
  settings: AppSettings | null;
}> {
  const [sessionsRes, phrasesRes, settingsRes] = await Promise.all([
    supabase
      .from('practice_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(80),
    supabase
      .from('phrases')
      .select('*')
      .eq('user_id', userId)
      .order('saved_at', { ascending: false })
      .limit(200),
    supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  if (sessionsRes.error) throw new Error(sessionsRes.error.message);
  if (phrasesRes.error) throw new Error(phrasesRes.error.message);
  if (settingsRes.error) throw new Error(settingsRes.error.message);

  return {
    sessions: ((sessionsRes.data ?? []) as SessionRow[]).map(rowToSession),
    phrases: ((phrasesRes.data ?? []) as PhraseRow[]).map(rowToPhrase),
    settings: settingsRes.data ? rowToSettings(settingsRes.data as SettingsRow) : null,
  };
}

export async function upsertSessionCloud(
  userId: string,
  session: PracticeSession,
): Promise<void> {
  const { error } = await supabase.from('practice_sessions').upsert(
    {
      id: session.id,
      user_id: userId,
      scenario_id: session.scenarioId,
      scenario_title: session.scenarioTitle,
      scenario_role: session.scenarioRole,
      messages: session.messages,
      scorecard: session.scorecard ?? null,
      status: session.status,
      created_at: session.createdAt,
      updated_at: session.updatedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteSessionCloud(userId: string, sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('practice_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function upsertPhraseCloud(userId: string, phrase: PhraseItem): Promise<void> {
  const { error } = await supabase.from('phrases').upsert(
    {
      id: phrase.id,
      user_id: userId,
      original: phrase.original,
      more_natural: phrase.moreNatural,
      why: phrase.why,
      pronunciation_note: phrase.pronunciationNote ?? null,
      scenario_title: phrase.scenarioTitle,
      mastered: phrase.mastered,
      saved_at: phrase.savedAt,
    },
    { onConflict: 'id' },
  );
  if (error) throw new Error(error.message);
}

export async function deletePhraseCloud(userId: string, phraseId: string): Promise<void> {
  const { error } = await supabase
    .from('phrases')
    .delete()
    .eq('id', phraseId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function upsertSettingsCloud(
  userId: string,
  settings: AppSettings,
): Promise<void> {
  const { error } = await supabase.from('user_settings').upsert(
    {
      user_id: userId,
      theme: settings.theme,
      auto_play_replies: settings.autoPlayReplies,
      speech_speed: settings.speechSpeed,
      accent: settings.accent,
      preferred_voice_uri: settings.preferredVoiceURI,
      model: settings.model,
      default_view_mode: settings.defaultViewMode,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(error.message);
}

export async function clearCloudData(userId: string): Promise<void> {
  const [sRes, pRes] = await Promise.all([
    supabase.from('practice_sessions').delete().eq('user_id', userId),
    supabase.from('phrases').delete().eq('user_id', userId),
  ]);
  if (sRes.error) throw new Error(sRes.error.message);
  if (pRes.error) throw new Error(pRes.error.message);
}
