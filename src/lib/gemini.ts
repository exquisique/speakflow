import type {
  AccentPreference,
  ChatMessage,
  CoachingTip,
  FreeGeminiModel,
  SessionScorecard,
} from '../types';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface TurnResult {
  transcript: string;
  reply: string;
  tip?: CoachingTip;
  quickHints: string[];
  isDemo?: boolean;
}

interface RawTurnJson {
  transcript?: string;
  reply?: string;
  hasTip?: boolean;
  tip?: {
    original?: string;
    moreNatural?: string;
    why?: string;
    pronunciationNote?: string;
  };
  quickHints?: string[];
}

interface RawScorecardJson {
  fluencyScore?: number;
  clarityScore?: number;
  headline?: string;
  strengths?: string[];
  pronunciationAndTone?: string;
  grammarTakeaway?: string;
  topUpgrades?: Array<{
    original?: string;
    moreNatural?: string;
    why?: string;
    pronunciationNote?: string;
  }>;
}

function accentGuidance(accent: AccentPreference): string {
  switch (accent) {
    case 'us':
      return 'Prefer natural everyday American English phrasing.';
    case 'uk':
      return 'Prefer natural everyday British English phrasing.';
    case 'in':
      return 'Understand Indian everyday context warmly, and help polish phrasing into clear, confident global English without erasing personality.';
    default:
      return 'Use clear, warm international everyday English that sounds natural anywhere.';
  }
}

function extractResponseText(payload: unknown): string {
  const data = payload as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string; thought?: boolean }>;
      };
    }>;
  };
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  // Prefer non-thought text parts
  const textParts = parts.filter((p) => typeof p.text === 'string' && !p.thought);
  if (textParts.length > 0) {
    return textParts.map((p) => p.text).join('').trim();
  }
  const anyText = parts.find((p) => typeof p.text === 'string');
  return anyText?.text?.trim() ?? '';
}

function safeParseJson<T>(text: string): T {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function callGeminiJson<T>(params: {
  apiKey: string;
  model: FreeGeminiModel;
  systemInstruction: string;
  contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }>;
  responseSchema: Record<string, unknown>;
}): Promise<T> {
  const url = `${GEMINI_BASE}/${encodeURIComponent(params.model)}:generateContent`;

  const buildBody = (includeThinking: boolean) => ({
    systemInstruction: {
      parts: [{ text: params.systemInstruction }],
    },
    contents: params.contents,
    generationConfig: {
      temperature: 0.75,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
      ...(includeThinking
        ? {
            thinkingConfig: {
              thinkingLevel: 'low',
            },
          }
        : {}),
    },
  });

  const doFetch = async (includeThinking: boolean) =>
    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      body: JSON.stringify(buildBody(includeThinking)),
    });

  let res = await doFetch(true);
  if (res.status === 400) {
    // Retry without thinkingLevel in case a specific model variant rejects it
    const errText = await res.text();
    if (/thinking/i.test(errText)) {
      res = await doFetch(false);
    } else {
      throw parseGeminiError(res.status, errText);
    }
  }

  if (!res.ok) {
    const errText = await res.text();
    throw parseGeminiError(res.status, errText);
  }

  const json = await res.json();
  const rawText = extractResponseText(json);
  if (!rawText) {
    throw new Error('The model returned an empty response. Please try again.');
  }
  return safeParseJson<T>(rawText);
}

function parseGeminiError(status: number, bodyText: string): Error {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string } };
    detail = parsed?.error?.message ?? '';
  } catch {
    detail = bodyText.slice(0, 180);
  }
  if (status === 400 && /API key/i.test(detail)) {
    return new Error('Invalid Gemini API key. Check your key in Settings.');
  }
  if (status === 401 || status === 403) {
    return new Error('Your Gemini API key was rejected. Verify it in Google AI Studio.');
  }
  if (status === 429) {
    return new Error(
      'Free Tier rate limit reached for a moment. Wait 15–30 seconds or switch models in Settings.',
    );
  }
  if (status === 404) {
    return new Error(
      'Selected model was not found for this key. Try switching to another Free Tier model in Settings.',
    );
  }
  return new Error(detail || `Request failed (HTTP ${status}). Please try again.`);
}

export async function testApiKey(
  apiKey: string,
  model: FreeGeminiModel,
): Promise<{ ok: boolean; message: string }> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, message: 'Please paste your Google AI Studio API key first.' };
  }
  try {
    const res = await fetch(`${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with just: Ready!' }] }],
        generationConfig: { maxOutputTokens: 16 },
      }),
    });
    if (!res.ok) {
      const err = parseGeminiError(res.status, await res.text());
      return { ok: false, message: err.message };
    }
    return { ok: true, message: `Connected! ${model} is ready on your key.` };
  } catch {
    return { ok: false, message: 'Network error while testing your API key.' };
  }
}

export async function sendConversationTurn(params: {
  apiKey: string;
  model: FreeGeminiModel;
  accent: AccentPreference;
  scenarioTitle: string;
  scenarioRole: string;
  history: ChatMessage[];
  userText?: string;
  userAudio?: { base64: string; mimeType: string };
}): Promise<TurnResult> {
  if (!params.apiKey.trim()) {
    return buildDemoTurn(params.userText, Boolean(params.userAudio), params.history.length);
  }

  const systemInstruction = [
    `You are SpeakFlow, a warm, encouraging everyday English conversation partner and fluency coach for an Intermediate speaker.`,
    `Scenario: "${params.scenarioTitle}".`,
    params.scenarioRole,
    accentGuidance(params.accent),
    `Rules for every turn:`,
    `1. Keep "reply" conversational, warm, and concise (2 to 3 natural sentences) and end with a gentle question or hook that keeps the conversation moving.`,
    `2. If the user sent audio, accurately transcribe what they actually said into "transcript" (preserve their exact wording, even small mistakes, so the coaching tip matches what they said). If they sent text, echo their text in "transcript".`,
    `3. Coaching tip ("hasTip" + "tip"): Only set hasTip=true when there is a meaningful grammar fix, more natural everyday phrasing, or helpful audio/pronunciation observation. If their English was already smooth and natural, set hasTip=false.`,
    `4. When audio is provided and you notice pronunciation, word stress, pacing, or filler words (um/uh/like), add a friendly, specific 1-sentence note in "tip.pronunciationNote". Do not invent pronunciation notes for typed text.`,
    `5. Never scold or lecture. Keep "tip.why" to 1 short friendly sentence.`,
    `6. Provide 2 short, natural "quickHints" the user could say next if they feel stuck.`,
  ].join('\n');

  const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> = [];

  // Include up to last 14 messages for crisp context & low latency
  const recent = params.history.slice(-14);
  for (const msg of recent) {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  const currentParts: Array<Record<string, unknown>> = [];
  if (params.userAudio) {
    currentParts.push({
      inlineData: {
        mimeType: params.userAudio.mimeType,
        data: params.userAudio.base64,
      },
    });
    currentParts.push({
      text: 'The user spoke the attached audio clip in our conversation. Transcribe it faithfully, respond naturally in character, and include a gentle coaching tip (including pronunciation or pacing notes if helpful).',
    });
  } else {
    currentParts.push({
      text: params.userText ?? '',
    });
  }

  contents.push({ role: 'user', parts: currentParts });

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      transcript: { type: 'STRING' },
      reply: { type: 'STRING' },
      hasTip: { type: 'BOOLEAN' },
      tip: {
        type: 'OBJECT',
        properties: {
          original: { type: 'STRING' },
          moreNatural: { type: 'STRING' },
          why: { type: 'STRING' },
          pronunciationNote: { type: 'STRING' },
        },
      },
      quickHints: {
        type: 'ARRAY',
        items: { type: 'STRING' },
      },
    },
    required: ['transcript', 'reply', 'hasTip', 'quickHints'],
  };

  const data = await callGeminiJson<RawTurnJson>({
    apiKey: params.apiKey.trim(),
    model: params.model,
    systemInstruction,
    contents,
    responseSchema,
  });

  const transcript = (data.transcript || params.userText || '(Voice message)').trim();
  const reply = (
    data.reply || "That sounds really interesting! Tell me a little more about how that went."
  ).trim();

  let tip: CoachingTip | undefined;
  if (data.hasTip && data.tip?.moreNatural && data.tip?.why) {
    const cleanOrig = (data.tip.original || transcript).trim();
    const cleanBetter = data.tip.moreNatural.trim();
    if (cleanOrig.toLowerCase() !== cleanBetter.toLowerCase() || data.tip.pronunciationNote) {
      tip = {
        original: cleanOrig,
        moreNatural: cleanBetter,
        why: data.tip.why.trim(),
        pronunciationNote: params.userAudio
          ? data.tip.pronunciationNote?.trim() || undefined
          : undefined,
      };
    }
  }

  const quickHints = Array.isArray(data.quickHints)
    ? data.quickHints.filter((h): h is string => typeof h === 'string' && h.trim().length > 0).slice(0, 3)
    : [];

  return { transcript, reply, tip, quickHints };
}

export async function generateSessionScorecard(params: {
  apiKey: string;
  model: FreeGeminiModel;
  scenarioTitle: string;
  messages: ChatMessage[];
}): Promise<SessionScorecard> {
  const userMessages = params.messages.filter((m) => m.role === 'user');
  if (!params.apiKey.trim() || userMessages.length === 0) {
    return buildDemoScorecard(params.scenarioTitle, params.messages);
  }

  const transcriptLines = params.messages
    .map((m) => {
      const label = m.role === 'user' ? `Learner (${m.inputMode ?? 'text'})` : 'Partner';
      const tipNote = m.tip
        ? ` [Turn tip: "${m.tip.original}" -> "${m.tip.moreNatural}"${m.tip.pronunciationNote ? `; Voice: ${m.tip.pronunciationNote}` : ''}]`
        : '';
      return `${label}: ${m.text}${tipNote}`;
    })
    .join('\n');

  const systemInstruction = [
    'You are an encouraging, practical English fluency coach reviewing a completed everyday conversation.',
    'Generate a concise, high-value Session Scorecard in JSON.',
    'Scores are 1–10 (realistic and motivating for an intermediate learner).',
    'Include 2 concrete strengths, warm pronunciation/tone feedback (or note that it was a text session if no voice was used), 1 focused grammar takeaway, and up to 3 best "Original -> More natural" upgrades from the session.',
  ].join('\n');

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      fluencyScore: { type: 'INTEGER' },
      clarityScore: { type: 'INTEGER' },
      headline: { type: 'STRING' },
      strengths: { type: 'ARRAY', items: { type: 'STRING' } },
      pronunciationAndTone: { type: 'STRING' },
      grammarTakeaway: { type: 'STRING' },
      topUpgrades: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            original: { type: 'STRING' },
            moreNatural: { type: 'STRING' },
            why: { type: 'STRING' },
            pronunciationNote: { type: 'STRING' },
          },
          required: ['original', 'moreNatural', 'why'],
        },
      },
    },
    required: [
      'fluencyScore',
      'clarityScore',
      'headline',
      'strengths',
      'pronunciationAndTone',
      'grammarTakeaway',
      'topUpgrades',
    ],
  };

  const raw = await callGeminiJson<RawScorecardJson>({
    apiKey: params.apiKey.trim(),
    model: params.model,
    systemInstruction,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Scenario: ${params.scenarioTitle}\n\nConversation:\n${transcriptLines}`,
          },
        ],
      },
    ],
    responseSchema,
  });

  const clamp = (n: number | undefined, fallback: number) =>
    Math.max(1, Math.min(10, Math.round(typeof n === 'number' ? n : fallback)));

  return {
    fluencyScore: clamp(raw.fluencyScore, 7),
    clarityScore: clamp(raw.clarityScore, 8),
    headline: raw.headline?.trim() || 'Great practice session—you kept the conversation flowing naturally.',
    strengths:
      Array.isArray(raw.strengths) && raw.strengths.length > 0
        ? raw.strengths.slice(0, 3)
        : ['Kept the conversation natural and responsive', 'Expressed everyday ideas clearly'],
    pronunciationAndTone:
      raw.pronunciationAndTone?.trim() ||
      'Warm, approachable tone. Keep focusing on relaxed phrasing and steady pacing.',
    grammarTakeaway:
      raw.grammarTakeaway?.trim() ||
      'Use natural contractions ("I\'m", "it\'s been", "I\'d love to") to make everyday speech flow effortlessly.',
    topUpgrades: (raw.topUpgrades ?? [])
      .filter((u) => u.original && u.moreNatural && u.why)
      .slice(0, 3)
      .map((u) => ({
        original: u.original!.trim(),
        moreNatural: u.moreNatural!.trim(),
        why: u.why!.trim(),
        pronunciationNote: u.pronunciationNote?.trim() || undefined,
      })),
    generatedAt: new Date().toISOString(),
  };
}

// --- Built-in Try-Out Mode (before API key is added) ---

function buildDemoTurn(userText: string | undefined, isVoice: boolean, historyLen: number): TurnResult {
  const spoken =
    userText?.trim() ||
    'Today morning I went for a small walk and then I was working on my project.';

  const demoReplies = [
    {
      reply:
        "That sounds like a really refreshing start to the day! What kind of project have you been working on lately?",
      tip: {
        original: spoken,
        moreNatural: 'This morning I went for a quick walk and then worked on my project.',
        why: 'Use "This morning" instead of "Today morning", and "quick walk" feels more idiomatic than "small walk".',
        pronunciationNote: isVoice
          ? 'Preview tip: Connect your free Gemini API key in Settings for live feedback on your actual voice and pronunciation.'
          : undefined,
      },
      quickHints: [
        "I'm building a side project to practice my skills.",
        'Mostly catching up on tasks before the weekend.',
      ],
    },
    {
      reply:
        "Nice—it always feels good when you get into a steady rhythm. Are you planning to unwind a bit this evening?",
      tip: {
        original: spoken,
        moreNatural:
          spoken.length > 12
            ? spoken.replace(/very much/gi, 'really').replace(/today morning/gi, 'this morning')
            : "I'm hoping to relax and maybe watch a movie later.",
        why: 'Short, relaxed phrasing with contractions makes everyday speech sound much smoother.',
        pronunciationNote: isVoice
          ? 'Preview tip: Add your free Gemini API key in Settings so Gemini listens to your real audio clip.'
          : undefined,
      },
      quickHints: [
        'Yeah, I might cook dinner and relax for a bit.',
        'I was thinking about calling a friend later tonight.',
      ],
    },
  ];

  const chosen = demoReplies[Math.floor(historyLen / 2) % demoReplies.length];
  return {
    transcript: spoken,
    reply: chosen.reply,
    tip: chosen.tip,
    quickHints: chosen.quickHints,
    isDemo: true,
  };
}

function buildDemoScorecard(scenarioTitle: string, messages: ChatMessage[]): SessionScorecard {
  const tips = messages
    .map((m) => m.tip)
    .filter((t): t is CoachingTip => Boolean(t))
    .slice(0, 3);

  return {
    fluencyScore: 8,
    clarityScore: 8,
    headline: `Solid warm-up in "${scenarioTitle}" — your ideas came across naturally.`,
    strengths: [
      'Responded smoothly without overthinking every word',
      'Kept a friendly, natural everyday tone throughout the chat',
    ],
    pronunciationAndTone:
      'Add your free Gemini API key in Settings to unlock live voice analysis on your pronunciation, stress, and pacing.',
    grammarTakeaway:
      'Swap literal time phrases like "today morning" with natural pairings like "this morning" or "earlier today".',
    topUpgrades:
      tips.length > 0
        ? tips
        : [
            {
              original: 'Today morning I went for a small walk.',
              moreNatural: 'This morning I went for a quick walk.',
              why: '"This morning" and "quick walk" are the go-to everyday collocations.',
            },
          ],
    generatedAt: new Date().toISOString(),
  };
}
