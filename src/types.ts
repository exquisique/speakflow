export type TabId = 'practice' | 'phrasebook' | 'history' | 'settings';

export type ConversationViewMode = 'chat' | 'orb';

export type SpeechSpeed = 0.85 | 1 | 1.15;

export type AccentPreference = 'neutral' | 'us' | 'uk' | 'in';

export type FreeGeminiModel =
  | 'gemini-helium'
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash';

export interface Scenario {
  id: string;
  title: string;
  subtitle: string;
  category: 'free-talk' | 'everyday' | 'custom';
  starterPrompt: string;
  openingMessage: string;
  roleInstruction: string;
  iconName:
    | 'sparkles'
    | 'coffee'
    | 'users'
    | 'stethoscope'
    | 'plane'
    | 'heart'
    | 'shopping-bag'
    | 'pen-line';
  estimatedMinutes: number;
}

export interface CoachingTip {
  original: string;
  moreNatural: string;
  why: string;
  pronunciationNote?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  inputMode?: 'voice' | 'text';
  audioDurationSec?: number;
  tip?: CoachingTip;
  quickHints?: string[];
  createdAt: string;
}

export interface SessionScorecard {
  fluencyScore: number; // 1-10
  clarityScore: number; // 1-10
  headline: string;
  strengths: string[];
  pronunciationAndTone: string;
  grammarTakeaway: string;
  topUpgrades: CoachingTip[];
  generatedAt: string;
}

export interface PracticeSession {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  scenarioRole: string;
  messages: ChatMessage[];
  scorecard?: SessionScorecard;
  createdAt: string;
  updatedAt: string;
  status: 'active' | 'completed';
}

export interface PhraseItem {
  id: string;
  original: string;
  moreNatural: string;
  why: string;
  pronunciationNote?: string;
  scenarioTitle: string;
  mastered: boolean;
  savedAt: string;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  autoPlayReplies: boolean;
  speechSpeed: SpeechSpeed;
  accent: AccentPreference;
  preferredVoiceURI: string;
  model: FreeGeminiModel;
  defaultViewMode: ConversationViewMode;
}
