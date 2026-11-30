import { Activity, ArrowLeft, Mic } from 'lucide-react';

interface Props {
  title: string;
  userName?: string;
  showBack?: boolean;
  onBack?: () => void;
  onVoiceClick: () => void;
  onProfileClick: () => void;
}

export function AppHeader({
  title,
  userName,
  showBack,
  onBack,
  onVoiceClick,
  onProfileClick
}: Props) {
  const initials = (userName?.trim()?.[0] ?? 'D').toUpperCase();

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        {showBack && onBack && (
          <button
            className="btn btn-outline btn-sm"
            style={{ padding: '6px 8px' }}
            onClick={onBack}
            aria-label="Back"
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <div className="brand-badge">
          <Activity size={18} />
        </div>
        <div>
          <div className="top-bar-title-sub">DailyFit</div>
          <div className="top-bar-title-main">{title}</div>
        </div>
      </div>
      <div className="top-bar-right">
        <button className="voice-pill" onClick={onVoiceClick}>
          <Mic size={14} /> Voice
        </button>
        <button className="avatar-btn" onClick={onProfileClick} title="Profile & Settings">
          {initials}
        </button>
      </div>
    </header>
  );
}
