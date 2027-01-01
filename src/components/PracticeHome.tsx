import { useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Coffee,
  Heart,
  KeyRound,
  PenLine,
  Plane,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react';
import { SCENARIOS, createCustomScenario } from '../data/scenarios';
import type { Scenario } from '../types';

interface PracticeHomeProps {
  hasApiKey: boolean;
  onSelectScenario: (scenario: Scenario) => void;
  onOpenSettings: () => void;
}

function ScenarioIcon({ name }: { name: Scenario['iconName'] }) {
  switch (name) {
    case 'coffee':
      return <Coffee size={20} />;
    case 'users':
      return <Users size={20} />;
    case 'stethoscope':
      return <Stethoscope size={20} />;
    case 'plane':
      return <Plane size={20} />;
    case 'heart':
      return <Heart size={20} />;
    case 'shopping-bag':
      return <ShoppingBag size={20} />;
    case 'pen-line':
      return <PenLine size={20} />;
    default:
      return <Sparkles size={20} />;
  }
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function PracticeHome({
  hasApiKey,
  onSelectScenario,
  onOpenSettings,
}: PracticeHomeProps) {
  const [customTopic, setCustomTopic] = useState('');
  const freeTalk = SCENARIOS[0];
  const everyday = SCENARIOS.slice(1);

  const handleStartCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim()) return;
    onSelectScenario(createCustomScenario(customTopic));
    setCustomTopic('');
  };

  return (
    <div className="main-scroll">
      <h1 className="hero-greeting">{getGreeting()}</h1>
      <p className="hero-sub">
        Pick a quick everyday conversation and speak at your own pace.
      </p>

      {!hasApiKey && (
        <div className="setup-banner" role="status">
          <div className="setup-banner-text">
            <strong>Preview mode active</strong>
            Add your free Google AI Studio key for live voice coaching.
          </div>
          <button
            id="btn-connect-key-banner"
            type="button"
            className="pill-btn primary"
            onClick={onOpenSettings}
          >
            <KeyRound size={14} />
            Add Key
          </button>
        </div>
      )}

      <button
        id="btn-start-free-talk"
        type="button"
        className="featured-card"
        onClick={() => onSelectScenario(freeTalk)}
      >
        <div className="featured-top">
          <span className="featured-tag">Free-talk · {freeTalk.estimatedMinutes} min</span>
          <Sparkles size={20} />
        </div>
        <h2>{freeTalk.title}</h2>
        <p>{freeTalk.subtitle}</p>
        <span className="featured-cta">
          Start speaking <ArrowRight size={16} />
        </span>
      </button>

      <div className="section-row">
        <h2 className="section-title">Everyday Roleplays</h2>
      </div>

      <div className="scenario-list">
        {everyday.map((scenario) => (
          <button
            key={scenario.id}
            id={`scenario-${scenario.id}`}
            type="button"
            className="scenario-card"
            onClick={() => onSelectScenario(scenario)}
          >
            <div className="scenario-icon">
              <ScenarioIcon name={scenario.iconName} />
            </div>
            <div className="scenario-body">
              <p className="scenario-title">{scenario.title}</p>
              <p className="scenario-sub">{scenario.subtitle}</p>
            </div>
            <ChevronRight size={18} color="var(--text-muted)" />
          </button>
        ))}
      </div>

      <div className="custom-topic-box">
        <h2 className="section-title">Custom Everyday Topic</h2>
        <form className="custom-topic-form" onSubmit={handleStartCustom}>
          <input
            id="input-custom-topic"
            type="text"
            className="text-input"
            placeholder="e.g., Calling my landlord about a repair"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            maxLength={120}
          />
          <button
            id="btn-start-custom-topic"
            type="submit"
            className="pill-btn primary"
            disabled={!customTopic.trim()}
          >
            Go
          </button>
        </form>
      </div>
    </div>
  );
}
