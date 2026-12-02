import { useState } from 'react';
import type { TimeFormatPref, UserProfile, WeightUnit } from '../types/models';
import { displayToKg } from '../utils/calculations';

interface Props {
  initialDisplayName?: string;
  onComplete: (profile: Partial<UserProfile>, initialWeightKg: number) => Promise<void>;
}

export function OnboardingScreen({ initialDisplayName = '', onComplete }: Props) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [age, setAge] = useState('');
  const [heightCm, setHeightCm] = useState('170');
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [currentWeight, setCurrentWeight] = useState('75.0');
  const [targetWeight, setTargetWeight] = useState('70.0');
  const [timeFormat, setTimeFormat] = useState<TimeFormatPref>('12h');
  const [language, setLanguage] = useState('en');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(heightCm);
    const cur = Number(currentWeight);
    const tgt = Number(targetWeight);
    if (!h || h <= 0 || !cur || cur <= 0 || !tgt || tgt <= 0) {
      setError('Please enter valid positive numbers for height and weights.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const curKg = displayToKg(cur, unit);
      const tgtKg = displayToKg(tgt, unit);
      await onComplete(
        {
          display_name: displayName.trim(),
          age: age ? Number(age) : null,
          height_cm: h,
          starting_weight_kg: curKg,
          current_weight_kg: curKg,
          target_weight_kg: tgtKg,
          preferred_weight_unit: unit,
          preferred_time_format: timeFormat,
          preferred_language: language,
          water_target_ml: 2500,
          reminders_json: {}
        },
        curKg
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-shell">
      <form className="page" onSubmit={handleSubmit}>
        <h1>Welcome to DailyFit</h1>
        <p className="muted">
          Record what you actually do each day—habits, meals, water, workouts, and weight—without judgment.
        </p>

        <div className="card">
          <h2>Profile</h2>
          <div className="field">
            <label className="field-label">Display Name (optional)</label>
            <input
              className="input"
              placeholder="e.g. Vishnu"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label className="field-label">Age (optional)</label>
              <input
                className="input"
                type="number"
                placeholder="e.g. 26"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Height (cm)</label>
              <input
                className="input"
                type="number"
                step="0.1"
                placeholder="e.g. 170"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Goals &amp; Preferences</h2>
          <p className="muted">Weight unit</p>
          <div className="row">
            {(['kg', 'lb'] as WeightUnit[]).map((u) => (
              <button
                type="button"
                key={u}
                className={`chip ${unit === u ? 'active' : ''}`}
                onClick={() => setUnit(u)}
              >
                {u}
              </button>
            ))}
          </div>

          <div className="grid-2">
            <div>
              <p className="muted">Current ({unit})</p>
              <input
                className="input"
                type="number"
                step="0.1"
                value={currentWeight}
                onChange={(e) => setCurrentWeight(e.target.value)}
              />
            </div>
            <div>
              <p className="muted">Target ({unit})</p>
              <input
                className="input"
                type="number"
                step="0.1"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
              />
            </div>
          </div>

          <p className="muted">Time format</p>
          <div className="row">
            {(['12h', '24h'] as TimeFormatPref[]).map((tf) => (
              <button
                type="button"
                key={tf}
                className={`chip ${timeFormat === tf ? 'active' : ''}`}
                onClick={() => setTimeFormat(tf)}
              >
                {tf === '12h' ? '12-hour' : '24-hour'}
              </button>
            ))}
          </div>

          <p className="muted">Language</p>
          <div className="row">
            <button type="button" className={`chip ${language === 'en' ? 'active' : ''}`} onClick={() => setLanguage('en')}>
              English
            </button>
            <button type="button" className={`chip ${language === 'ml' ? 'active' : ''}`} onClick={() => setLanguage('ml')}>
              Malayalam
            </button>
          </div>
        </div>

        {error && <p style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}

        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Start Tracking'}
        </button>
      </form>
    </div>
  );
}

