import { Bookmark, BookmarkCheck, CheckCircle2, Mic, Sparkles, Volume2, X } from 'lucide-react';
import { speakText } from '../lib/audio';
import type { AppSettings, CoachingTip, SessionScorecard } from '../types';

interface ScorecardModalProps {
  scorecard: SessionScorecard;
  scenarioTitle: string;
  settings: AppSettings;
  isPhraseSaved: (original: string, moreNatural: string) => boolean;
  onSavePhrase: (tip: CoachingTip, scenarioTitle: string) => void;
  onClose: () => void;
  onDone: () => void;
}

export function ScorecardModal({
  scorecard,
  scenarioTitle,
  settings,
  isPhraseSaved,
  onSavePhrase,
  onClose,
  onDone,
}: ScorecardModalProps) {
  const hear = (text: string) => {
    speakText(text, {
      speed: settings.speechSpeed,
      accent: settings.accent,
      preferredVoiceURI: settings.preferredVoiceURI,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Session Scorecard">
      <div className="modal-sheet">
        <div className="setting-row">
          <div>
            <span className="tip-label">Session Scorecard</span>
            <h2 style={{ margin: '2px 0 0', fontSize: '1.22rem', letterSpacing: '-0.02em' }}>
              {scenarioTitle}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close scorecard">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-secondary)' }}>
          {scorecard.headline}
        </p>

        <div className="score-grid">
          <div className="score-tile">
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Fluency Flow
            </div>
            <div className="score-number">
              {scorecard.fluencyScore}
              <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>/10</span>
            </div>
            <div className="score-meter">
              <div
                className="score-meter-fill"
                style={{ width: `${scorecard.fluencyScore * 10}%` }}
              />
            </div>
          </div>
          <div className="score-tile">
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Clarity & Naturalness
            </div>
            <div className="score-number">
              {scorecard.clarityScore}
              <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>/10</span>
            </div>
            <div className="score-meter">
              <div
                className="score-meter-fill"
                style={{ width: `${scorecard.clarityScore * 10}%` }}
              />
            </div>
          </div>
        </div>

        <div className="settings-card">
          <span className="section-title">What went well</span>
          {scorecard.strengths.map((item, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <CheckCircle2 size={16} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: '0.88rem' }}>{item}</span>
            </div>
          ))}
        </div>

        <div className="settings-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Mic size={15} color="var(--primary)" />
            <span className="section-title">Pronunciation & Tone</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {scorecard.pronunciationAndTone}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <Sparkles size={15} color="var(--accent)" />
            <span className="section-title">Grammar Takeaway</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {scorecard.grammarTakeaway}
          </p>
        </div>

        {scorecard.topUpgrades.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="section-title">Top Phrase Upgrades</span>
            {scorecard.topUpgrades.map((up, idx) => {
              const saved = isPhraseSaved(up.original, up.moreNatural);
              return (
                <div key={idx} className="tip-card" style={{ width: '100%' }}>
                  <p className="tip-original">{up.original}</p>
                  <p className="tip-better">{up.moreNatural}</p>
                  <p className="tip-why">{up.why}</p>
                  <div className="tip-actions">
                    <button
                      type="button"
                      className="pill-btn secondary"
                      onClick={() => hear(up.moreNatural)}
                    >
                      <Volume2 size={13} />
                      Hear it
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${saved ? 'accent' : 'primary'}`}
                      onClick={() => onSavePhrase(up, scenarioTitle)}
                    >
                      {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                      {saved ? 'Saved' : 'Save phrase'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button
            id="btn-scorecard-done"
            type="button"
            className="pill-btn primary"
            style={{ flex: 1, padding: '12px 16px' }}
            onClick={onDone}
          >
            Back to Practice
          </button>
        </div>
      </div>
    </div>
  );
}
