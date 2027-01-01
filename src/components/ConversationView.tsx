import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Flag,
  Lightbulb,
  MessageSquare,
  Mic,
  Radio,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VoiceRecorder, speakText, stopSpeaking } from '../lib/audio';
import { generateSessionScorecard, sendConversationTurn } from '../lib/gemini';
import type {
  AppSettings,
  ChatMessage,
  CoachingTip,
  ConversationViewMode,
  PracticeSession,
  SessionScorecard,
  SpeechSpeed,
} from '../types';

interface ConversationViewProps {
  session: PracticeSession;
  settings: AppSettings;
  apiKey: string;
  isPhraseSaved: (original: string, moreNatural: string) => boolean;
  onSavePhrase: (tip: CoachingTip, scenarioTitle: string) => void;
  onUpdateSession: (updated: PracticeSession) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onBack: () => void;
  onOpenScorecard: (scorecard: SessionScorecard) => void;
}

const SPEED_CYCLE: SpeechSpeed[] = [0.85, 1, 1.15];

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function ConversationView({
  session,
  settings,
  apiKey,
  isPhraseSaved,
  onSavePhrase,
  onUpdateSession,
  onUpdateSettings,
  onBack,
  onOpenScorecard,
}: ConversationViewProps) {
  const [viewMode, setViewMode] = useState<ConversationViewMode>(settings.defaultViewMode);
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [waveBars, setWaveBars] = useState<number[]>(Array(12).fill(0.2));
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [expandedTips, setExpandedTips] = useState<Record<string, boolean>>({});
  const [showHints, setShowHints] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Clean up audio & timers on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      stopSpeaking();
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  // Auto-scroll to latest message in chat mode
  useEffect(() => {
    if (viewMode === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [session.messages.length, isThinking, viewMode]);

  const playReplyAudio = (text: string) => {
    speakText(text, {
      speed: settings.speechSpeed,
      accent: settings.accent,
      preferredVoiceURI: settings.preferredVoiceURI,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  // Speak opening message on brand-new session if autoPlay is on
  const spokenInitialRef = useRef<string>('');
  useEffect(() => {
    if (
      settings.autoPlayReplies &&
      session.messages.length === 1 &&
      session.messages[0].role === 'assistant' &&
      spokenInitialRef.current !== session.id
    ) {
      spokenInitialRef.current = session.id;
      playReplyAudio(session.messages[0].text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  const toggleViewMode = (mode: ConversationViewMode) => {
    setViewMode(mode);
    onUpdateSettings({ defaultViewMode: mode });
  };

  const cycleSpeed = () => {
    const idx = SPEED_CYCLE.indexOf(settings.speechSpeed);
    const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
    onUpdateSettings({ speechSpeed: next });
  };

  const toggleAutoPlay = () => {
    const next = !settings.autoPlayReplies;
    if (!next) {
      stopSpeaking();
      setIsSpeaking(false);
    }
    onUpdateSettings({ autoPlayReplies: next });
  };

  const startRecording = async () => {
    if (isThinking || isEnding) return;
    setErrorMsg('');
    stopSpeaking();
    setIsSpeaking(false);

    const recorder = new VoiceRecorder();
    recorderRef.current = recorder;

    try {
      await recorder.start((level, bars) => {
        setAudioLevel(level);
        setWaveBars(bars);
      });
      setIsRecording(true);
      setRecSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      recorderRef.current = null;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start microphone.');
    }
  };

  const cancelRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current?.cancel();
    recorderRef.current = null;
    setIsRecording(false);
    setRecSeconds(0);
    setAudioLevel(0);
    setWaveBars(Array(12).fill(0.2));
  };

  const stopAndSendRecording = async () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    setAudioLevel(0);
    setWaveBars(Array(12).fill(0.2));

    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder) return;

    try {
      const recorded = await recorder.stop();
      if (!recorded) {
        setErrorMsg('Recording was too short—tap the mic and speak for a second or two.');
        return;
      }
      await processTurn({
        audio: { base64: recorded.base64, mimeType: recorded.mimeType },
        durationSec: recorded.durationSec,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process voice clip.');
    }
  };

  const handleSendText = async (overrideText?: string) => {
    const content = (overrideText ?? textInput).trim();
    if (!content || isThinking || isEnding) return;
    setTextInput('');
    setShowHints(false);
    stopSpeaking();
    setIsSpeaking(false);
    await processTurn({ text: content });
  };

  const processTurn = async (input: {
    text?: string;
    audio?: { base64: string; mimeType: string };
    durationSec?: number;
  }) => {
    setErrorMsg('');
    setIsThinking(true);
    setShowHints(false);

    const priorHistory = session.messages;
    const optimisticUserId = `u-${Date.now()}`;
    const optimisticUserMsg: ChatMessage = {
      id: optimisticUserId,
      role: 'user',
      text: input.text ?? 'Listening to your voice note…',
      inputMode: input.audio ? 'voice' : 'text',
      audioDurationSec: input.durationSec,
      createdAt: new Date().toISOString(),
    };

    const withOptimistic: PracticeSession = {
      ...session,
      messages: [...priorHistory, optimisticUserMsg],
      updatedAt: new Date().toISOString(),
    };
    onUpdateSession(withOptimistic);

    try {
      const result = await sendConversationTurn({
        apiKey,
        model: settings.model,
        accent: settings.accent,
        scenarioTitle: session.scenarioTitle,
        scenarioRole: session.scenarioRole,
        history: priorHistory,
        userText: input.text,
        userAudio: input.audio,
      });

      const finalizedUserMsg: ChatMessage = {
        ...optimisticUserMsg,
        text: result.transcript,
        tip: result.tip,
      };

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: result.reply,
        quickHints: result.quickHints,
        createdAt: new Date().toISOString(),
      };

      const finalizedSession: PracticeSession = {
        ...session,
        messages: [...priorHistory, finalizedUserMsg, assistantMsg],
        updatedAt: new Date().toISOString(),
      };
      onUpdateSession(finalizedSession);

      if (settings.autoPlayReplies) {
        playReplyAudio(result.reply);
      }
    } catch (err) {
      // Revert optimistic message on error
      onUpdateSession({ ...session, messages: priorHistory });
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsThinking(false);
    }
  };

  const handleEndSession = async () => {
    if (isEnding || isThinking) return;
    cancelRecording();
    stopSpeaking();
    setIsSpeaking(false);

    const userTurns = session.messages.filter((m) => m.role === 'user');
    if (userTurns.length === 0) {
      onBack();
      return;
    }

    setIsEnding(true);
    setErrorMsg('');
    try {
      const scorecard = await generateSessionScorecard({
        apiKey,
        model: settings.model,
        scenarioTitle: session.scenarioTitle,
        messages: session.messages,
      });
      const completed: PracticeSession = {
        ...session,
        status: 'completed',
        scorecard,
        updatedAt: new Date().toISOString(),
      };
      onUpdateSession(completed);
      onOpenScorecard(scorecard);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not build scorecard.');
    } finally {
      setIsEnding(false);
    }
  };

  const toggleTip = (msgId: string) => {
    setExpandedTips((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const latestAssistant = [...session.messages].reverse().find((m) => m.role === 'assistant');
  const latestUser = [...session.messages].reverse().find((m) => m.role === 'user');
  const latestHints = latestAssistant?.quickHints ?? [];
  const hasUserTurns = session.messages.some((m) => m.role === 'user');

  return (
    <>
      <header className="conv-header">
        <div className="conv-header-left">
          <button
            id="btn-conv-back"
            type="button"
            className="icon-btn"
            aria-label="Back to Practice"
            onClick={() => {
              cancelRecording();
              stopSpeaking();
              onBack();
            }}
          >
            <ArrowLeft size={18} />
          </button>
          <div className="conv-title-wrap">
            <p className="conv-title">{session.scenarioTitle}</p>
            <p className="conv-status">
              {apiKey ? 'Live voice & text' : 'Preview mode'}
            </p>
          </div>
        </div>

        <button
          id="btn-end-session"
          type="button"
          className="pill-btn accent"
          disabled={isEnding || isThinking}
          onClick={handleEndSession}
        >
          <Flag size={14} />
          {isEnding ? 'Scoring…' : hasUserTurns ? 'End' : 'Exit'}
        </button>
      </header>

      <div className="conv-subbar">
        <div className="segmented" role="tablist" aria-label="Conversation view mode">
          <button
            id="toggle-mode-chat"
            type="button"
            role="tab"
            aria-selected={viewMode === 'chat'}
            className={`seg-btn ${viewMode === 'chat' ? 'active' : ''}`}
            onClick={() => toggleViewMode('chat')}
          >
            <MessageSquare size={14} />
            Chat
          </button>
          <button
            id="toggle-mode-orb"
            type="button"
            role="tab"
            aria-selected={viewMode === 'orb'}
            className={`seg-btn ${viewMode === 'orb' ? 'active' : ''}`}
            onClick={() => toggleViewMode('orb')}
          >
            <Radio size={14} />
            Voice Orb
          </button>
        </div>

        <div className="speed-controls">
          <button
            id="btn-speed-cycle"
            type="button"
            className="chip-btn"
            onClick={cycleSpeed}
            title="Change playback speed"
          >
            {settings.speechSpeed}x
          </button>
          <button
            id="btn-mute-toggle"
            type="button"
            className={`chip-btn ${settings.autoPlayReplies ? 'active' : ''}`}
            onClick={toggleAutoPlay}
            aria-label={settings.autoPlayReplies ? 'Mute auto-play' : 'Unmute auto-play'}
          >
            {settings.autoPlayReplies ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: '10px 14px 0' }}>
          <div className="error-banner" role="alert">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg('')} aria-label="Dismiss error">
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {viewMode === 'chat' ? (
        <>
          <div className="chat-stream">
            {session.messages.map((msg) => {
              const isOpen = Boolean(expandedTips[msg.id]);
              const saved = msg.tip
                ? isPhraseSaved(msg.tip.original, msg.tip.moreNatural)
                : false;

              return (
                <div key={msg.id} className={`msg-group ${msg.role}`}>
                  <div className={`msg-bubble ${msg.role}`}>
                    <div>{msg.text}</div>
                    {msg.role === 'user' && msg.inputMode === 'voice' && (
                      <div className="msg-meta-row">
                        <Mic size={12} />
                        <span>
                          Voice{msg.audioDurationSec ? ` · ${msg.audioDurationSec}s` : ''}
                        </span>
                      </div>
                    )}
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        className="replay-btn"
                        onClick={() => playReplyAudio(msg.text)}
                      >
                        <Volume2 size={13} />
                        Listen
                      </button>
                    )}
                  </div>

                  {msg.role === 'user' && msg.tip && (
                    <>
                      <button
                        type="button"
                        className="tip-trigger"
                        onClick={() => toggleTip(msg.id)}
                        aria-expanded={isOpen}
                      >
                        <Sparkles size={13} />
                        More natural way
                        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      {isOpen && (
                        <div className="tip-card">
                          <span className="tip-label">Natural upgrade</span>
                          <p className="tip-original">{msg.tip.original}</p>
                          <p className="tip-better">{msg.tip.moreNatural}</p>
                          <p className="tip-why">{msg.tip.why}</p>
                          {msg.tip.pronunciationNote && (
                            <div className="tip-voice-note">
                              <Mic size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                              <span>{msg.tip.pronunciationNote}</span>
                            </div>
                          )}
                          <div className="tip-actions">
                            <button
                              type="button"
                              className="pill-btn secondary"
                              onClick={() => playReplyAudio(msg.tip!.moreNatural)}
                            >
                              <Volume2 size={13} />
                              Hear it
                            </button>
                            <button
                              type="button"
                              className={`pill-btn ${saved ? 'accent' : 'primary'}`}
                              onClick={() => onSavePhrase(msg.tip!, session.scenarioTitle)}
                            >
                              {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                              {saved ? 'Saved' : 'Save phrase'}
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {isThinking && (
              <div className="msg-group assistant">
                <div className="msg-bubble assistant">
                  <div className="typing-dots" aria-label="Partner is thinking">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {latestHints.length > 0 && !isRecording && !isThinking && (
            <div className="hints-bar">
              <div>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setShowHints((s) => !s)}
                >
                  <Lightbulb size={13} />
                  {showHints ? 'Hide reply ideas' : 'Need a reply idea?'}
                </button>
              </div>
              {showHints && (
                <div className="hints-list">
                  {latestHints.map((hint, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="hint-chip"
                      onClick={() => handleSendText(hint)}
                    >
                      “{hint}”
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="composer-wrap">
            {isRecording ? (
              <div className="recording-bar">
                <button
                  id="btn-rec-cancel"
                  type="button"
                  className="icon-btn"
                  onClick={cancelRecording}
                  aria-label="Cancel recording"
                >
                  <X size={16} />
                </button>
                <span className="rec-dot" />
                <span className="rec-timer">{formatTimer(recSeconds)}</span>
                <div className="waveform" aria-hidden="true">
                  {waveBars.map((bar, i) => (
                    <span
                      key={i}
                      className="wave-bar"
                      style={{ height: `${Math.round(bar * 24)}px` }}
                    />
                  ))}
                </div>
                <button
                  id="btn-rec-send"
                  type="button"
                  className="rec-send-btn"
                  onClick={stopAndSendRecording}
                >
                  <Send size={14} />
                  Send
                </button>
              </div>
            ) : (
              <form
                className="composer-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendText();
                }}
              >
                <input
                  id="input-chat-message"
                  type="text"
                  className="composer-input"
                  placeholder="Type a reply or tap mic…"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={isThinking}
                />
                {textInput.trim() ? (
                  <button
                    id="btn-send-text"
                    type="submit"
                    className="mic-btn-round send-text"
                    aria-label="Send message"
                    disabled={isThinking}
                  >
                    <Send size={19} />
                  </button>
                ) : (
                  <button
                    id="btn-tap-record"
                    type="button"
                    className="mic-btn-round"
                    aria-label="Tap to speak"
                    disabled={isThinking}
                    onClick={startRecording}
                  >
                    <Mic size={21} />
                  </button>
                )}
              </form>
            )}
          </div>
        </>
      ) : (
        <div className="orb-stage">
          <div className="orb-caption-box">
            <div className="orb-caption-label">
              <span>Partner</span>
              {latestAssistant && (
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => playReplyAudio(latestAssistant.text)}
                >
                  <Volume2 size={13} />
                  Replay
                </button>
              )}
            </div>
            <p className="orb-caption-text">
              {isThinking
                ? 'Listening and thinking…'
                : latestAssistant?.text ?? 'Tap the orb below to start speaking.'}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div className="orb-visual-wrap">
              <div
                className={`orb-ring ${
                  isRecording ? 'recording' : isSpeaking ? 'speaking' : ''
                }`}
                style={
                  isRecording
                    ? { transform: `scale(${1 + audioLevel * 0.28})` }
                    : undefined
                }
              />
              <button
                id="btn-orb-mic"
                type="button"
                className={`orb-core ${
                  isRecording
                    ? 'recording'
                    : isSpeaking
                      ? 'speaking'
                      : isThinking
                        ? 'thinking'
                        : ''
                }`}
                disabled={isThinking}
                onClick={() => {
                  if (isRecording) {
                    stopAndSendRecording();
                  } else if (isSpeaking) {
                    stopSpeaking();
                    setIsSpeaking(false);
                    startRecording();
                  } else {
                    startRecording();
                  }
                }}
              >
                {isRecording ? <Square size={28} /> : <Mic size={32} />}
                <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                  {isRecording
                    ? formatTimer(recSeconds)
                    : isThinking
                      ? 'Thinking'
                      : isSpeaking
                        ? 'Interrupt'
                        : 'Speak'}
                </span>
              </button>
            </div>

            <p className="orb-state-label">
              {isRecording
                ? 'Listening… tap orb to send'
                : isThinking
                  ? 'Crafting your reply & coaching tip…'
                  : isSpeaking
                    ? 'Speaking reply aloud'
                    : 'Tap once to start speaking'}
            </p>

            {isRecording && (
              <button
                type="button"
                className="pill-btn secondary"
                onClick={cancelRecording}
              >
                <X size={14} />
                Cancel recording
              </button>
            )}
          </div>

          {latestUser?.tip ? (
            <div className="tip-card" style={{ width: '100%', maxWidth: 380, textAlign: 'left' }}>
              <span className="tip-label">Last turn — more natural way</span>
              <p className="tip-original">{latestUser.tip.original}</p>
              <p className="tip-better">{latestUser.tip.moreNatural}</p>
              <p className="tip-why">{latestUser.tip.why}</p>
              {latestUser.tip.pronunciationNote && (
                <div className="tip-voice-note">
                  <Mic size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{latestUser.tip.pronunciationNote}</span>
                </div>
              )}
              <div className="tip-actions">
                <button
                  type="button"
                  className="pill-btn secondary"
                  onClick={() => playReplyAudio(latestUser.tip!.moreNatural)}
                >
                  <Volume2 size={13} />
                  Hear it
                </button>
                <button
                  type="button"
                  className={`pill-btn ${
                    isPhraseSaved(latestUser.tip.original, latestUser.tip.moreNatural)
                      ? 'accent'
                      : 'primary'
                  }`}
                  onClick={() => onSavePhrase(latestUser.tip!, session.scenarioTitle)}
                >
                  {isPhraseSaved(latestUser.tip.original, latestUser.tip.moreNatural) ? (
                    <BookmarkCheck size={14} />
                  ) : (
                    <Bookmark size={14} />
                  )}
                  {isPhraseSaved(latestUser.tip.original, latestUser.tip.moreNatural)
                    ? 'Saved'
                    : 'Save phrase'}
                </button>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {latestUser
                ? `You said: “${latestUser.text}”`
                : 'Switch to Chat anytime to type or read full history.'}
            </div>
          )}
        </div>
      )}
    </>
  );
}
