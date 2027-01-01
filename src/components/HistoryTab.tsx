import { Award, Clock, MessageSquare, Play, Trash2 } from 'lucide-react';
import type { PracticeSession } from '../types';

interface HistoryTabProps {
  sessions: PracticeSession[];
  onResumeSession: (session: PracticeSession) => void;
  onViewScorecard: (session: PracticeSession) => void;
  onDeleteSession: (id: string) => void;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function HistoryTab({
  sessions,
  onResumeSession,
  onViewScorecard,
  onDeleteSession,
}: HistoryTabProps) {
  return (
    <div className="main-scroll">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: '1.35rem', letterSpacing: '-0.02em' }}>History</h1>
        <p className="setting-desc">
          Review past conversations, revisit scorecards, or pick up where you left off.
        </p>
      </div>

      {sessions.length === 0 ? (
        <div className="empty-state">
          <Clock size={34} color="var(--text-muted)" />
          <p style={{ margin: 0, fontWeight: 600, color: 'var(--text)' }}>No sessions yet</p>
          <p style={{ margin: 0, fontSize: '0.86rem' }}>
            Start any conversation in Practice and your chats and scorecards will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="scenario-list">
          {sessions.map((session) => {
            const userTurns = session.messages.filter((m) => m.role === 'user').length;
            const lastSnippet =
              [...session.messages].reverse().find((m) => m.role === 'user')?.text ??
              session.messages[0]?.text ??
              '';

            return (
              <article key={session.id} className="history-card">
                <div className="setting-row">
                  <div style={{ minWidth: 0 }}>
                    <p className="scenario-title" style={{ margin: 0 }}>
                      {session.scenarioTitle}
                    </p>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {formatDate(session.updatedAt)} · {userTurns}{' '}
                      {userTurns === 1 ? 'turn' : 'turns'}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete session"
                    onClick={() => onDeleteSession(session.id)}
                    style={{ color: 'var(--text-muted)', padding: 4 }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {lastSnippet && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.83rem',
                      color: 'var(--text-secondary)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    “{lastSnippet}”
                  </p>
                )}

                {session.scorecard && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="score-pill">
                      <Award size={13} />
                      Fluency {session.scorecard.fluencyScore}/10
                    </span>
                    <span className="score-pill">
                      Clarity {session.scorecard.clarityScore}/10
                    </span>
                  </div>
                )}

                <div className="tip-actions">
                  <button
                    type="button"
                    className="pill-btn primary"
                    onClick={() => onResumeSession(session)}
                  >
                    <Play size={13} />
                    {session.status === 'completed' ? 'Continue chat' : 'Resume'}
                  </button>
                  {session.scorecard && (
                    <button
                      type="button"
                      className="pill-btn secondary"
                      onClick={() => onViewScorecard(session)}
                    >
                      <MessageSquare size={13} />
                      Scorecard
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
