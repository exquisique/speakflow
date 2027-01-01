import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Eye,
  Layers,
  RotateCcw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { speakText } from '../lib/audio';
import type { AppSettings, PhraseItem } from '../types';

interface PhrasebookTabProps {
  phrases: PhraseItem[];
  settings: AppSettings;
  onToggleMastered: (id: string) => void;
  onDeletePhrase: (id: string) => void;
}

type FilterMode = 'all' | 'practice' | 'mastered';

export function PhrasebookTab({
  phrases,
  settings,
  onToggleMastered,
  onDeletePhrase,
}: PhrasebookTabProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [reviewMode, setReviewMode] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return phrases.filter((p) => {
      if (filter === 'practice' && p.mastered) return false;
      if (filter === 'mastered' && !p.mastered) return false;
      if (!q) return true;
      return (
        p.original.toLowerCase().includes(q) ||
        p.moreNatural.toLowerCase().includes(q) ||
        p.scenarioTitle.toLowerCase().includes(q)
      );
    });
  }, [phrases, filter, search]);

  const practiceDeck = useMemo(() => {
    const unmastered = phrases.filter((p) => !p.mastered);
    return unmastered.length > 0 ? unmastered : phrases;
  }, [phrases]);

  const hear = (text: string) => {
    speakText(text, {
      speed: settings.speechSpeed,
      accent: settings.accent,
      preferredVoiceURI: settings.preferredVoiceURI,
    });
  };

  if (reviewMode && practiceDeck.length > 0) {
    const safeIdx = cardIndex % practiceDeck.length;
    const current = practiceDeck[safeIdx];

    const goNext = () => {
      setRevealed(false);
      setCardIndex((prev) => (prev + 1) % practiceDeck.length);
    };

    return (
      <div className="main-scroll">
        <div className="setting-row" style={{ marginBottom: 16 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', letterSpacing: '-0.02em' }}>
              Speak-Aloud Review
            </h1>
            <p className="setting-desc">
              Card {safeIdx + 1} of {practiceDeck.length} · Say the natural version out loud first
            </p>
          </div>
          <button
            id="btn-exit-flashcards"
            type="button"
            className="pill-btn secondary"
            onClick={() => {
              setReviewMode(false);
              setRevealed(false);
            }}
          >
            Done
          </button>
        </div>

        <div className="flashcard-box">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="section-title">How would you say this more naturally?</span>
            <p className="flashcard-prompt">“{current.original}”</p>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              From: {current.scenarioTitle}
            </span>
          </div>

          {revealed ? (
            <div className="flashcard-answer">
              <span className="tip-label">Natural English</span>
              <p className="tip-better" style={{ marginTop: 4 }}>
                {current.moreNatural}
              </p>
              <p className="tip-why" style={{ marginTop: 6 }}>
                {current.why}
              </p>
              {current.pronunciationNote && (
                <p className="tip-why" style={{ marginTop: 6, fontStyle: 'italic' }}>
                  Voice tip: {current.pronunciationNote}
                </p>
              )}
              <div className="tip-actions" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="pill-btn secondary"
                  onClick={() => hear(current.moreNatural)}
                >
                  <Volume2 size={14} />
                  Listen & Shadow
                </button>
                <button
                  type="button"
                  className="pill-btn accent"
                  onClick={() => {
                    if (!current.mastered) onToggleMastered(current.id);
                    goNext();
                  }}
                >
                  <CheckCircle2 size={14} />
                  Got it!
                </button>
              </div>
            </div>
          ) : (
            <button
              id="btn-reveal-flashcard"
              type="button"
              className="pill-btn primary"
              style={{ width: '100%', padding: '13px 16px' }}
              onClick={() => {
                setRevealed(true);
                hear(current.moreNatural);
              }}
            >
              <Eye size={16} />
              Reveal & Listen
            </button>
          )}

          <div className="setting-row">
            <button
              type="button"
              className="pill-btn secondary"
              onClick={() => {
                setRevealed(false);
                setCardIndex((prev) => (prev - 1 + practiceDeck.length) % practiceDeck.length);
              }}
            >
              <RotateCcw size={14} />
              Previous
            </button>
            <button type="button" className="pill-btn primary" onClick={goNext}>
              Next card
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-scroll">
      <div className="setting-row" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.35rem', letterSpacing: '-0.02em' }}>Phrasebook</h1>
          <p className="setting-desc">
            {phrases.filter((p) => !p.mastered).length} to practice ·{' '}
            {phrases.filter((p) => p.mastered).length} mastered
          </p>
        </div>
        {phrases.length > 0 && (
          <button
            id="btn-start-flashcards"
            type="button"
            className="pill-btn primary"
            onClick={() => {
              setCardIndex(0);
              setRevealed(false);
              setReviewMode(true);
            }}
          >
            <Layers size={14} />
            Flashcards
          </button>
        )}
      </div>

      {phrases.length > 0 && (
        <>
          <input
            id="input-phrase-search"
            type="search"
            className="text-input"
            style={{ width: '100%', marginBottom: 12 }}
            placeholder="Search saved phrases…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="filter-row">
            {(['all', 'practice', 'mastered'] as FilterMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`chip-btn ${filter === mode ? 'active' : ''}`}
                onClick={() => setFilter(mode)}
              >
                {mode === 'all' ? 'All' : mode === 'practice' ? 'To Practice' : 'Mastered'}
              </button>
            ))}
          </div>
        </>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <BookOpen size={34} color="var(--text-muted)" />
          <p style={{ margin: 0, fontWeight: 600, color: 'var(--text)' }}>
            {phrases.length === 0 ? 'No saved phrases yet' : 'No matching phrases'}
          </p>
          <p style={{ margin: 0, fontSize: '0.86rem' }}>
            Tap “Save phrase” on any coaching tip or Session Scorecard to collect natural expressions here.
          </p>
        </div>
      ) : (
        <div className="scenario-list">
          {filtered.map((item) => (
            <article key={item.id} className={`phrase-card ${item.mastered ? 'mastered' : ''}`}>
              <div className="setting-row">
                <span className="tip-label">{item.scenarioTitle}</span>
                <button
                  type="button"
                  onClick={() => onDeletePhrase(item.id)}
                  aria-label="Delete phrase"
                  style={{ color: 'var(--text-muted)', padding: 4 }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <p className="tip-original">{item.original}</p>
              <p className="tip-better">{item.moreNatural}</p>
              <p className="tip-why">{item.why}</p>
              <div className="tip-actions">
                <button
                  type="button"
                  className="pill-btn secondary"
                  onClick={() => hear(item.moreNatural)}
                >
                  <Volume2 size={13} />
                  Listen
                </button>
                <button
                  type="button"
                  className={`pill-btn ${item.mastered ? 'accent' : 'secondary'}`}
                  onClick={() => onToggleMastered(item.id)}
                >
                  {item.mastered ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                  {item.mastered ? 'Mastered' : 'Mark mastered'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
