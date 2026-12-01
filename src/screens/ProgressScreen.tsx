import { useState } from 'react';
import { Plus, Ruler, Scale, Trash2, TrendingDown } from 'lucide-react';
import type { BodyMeasurement, MeasurementType, UserProfile, WeightEntry, WeightUnit } from '../types/models';
import { addDaysToIso, displayToKg, formatWeight, kgToDisplay, todayIsoDate } from '../utils/calculations';

const RANGES: Array<{ label: string; days: number | null }> = [
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: '180D', days: 180 },
  { label: 'All-Time', days: null }
];

const MEASUREMENT_TYPES: MeasurementType[] = ['Waist', 'Chest', 'Hips', 'Arms', 'Thighs'];

interface Props {
  profile: UserProfile;
  weightEntries: WeightEntry[];
  measurements: BodyMeasurement[];
  onAddWeight: (weightKg: number, note: string) => Promise<void>;
  onDeleteWeight: (id: number) => Promise<void>;
  onAddMeasurement: (type: MeasurementType, valueCm: number, note: string) => Promise<void>;
  onDeleteMeasurement: (id: number) => Promise<void>;
}

export function ProgressScreen({
  profile,
  weightEntries,
  measurements,
  onAddWeight,
  onDeleteWeight,
  onAddMeasurement,
  onDeleteMeasurement
}: Props) {
  const unit = profile.preferred_weight_unit;
  const today = todayIsoDate();
  const [rangeDays, setRangeDays] = useState<number | null>(30);
  const [addWeightOpen, setAddWeightOpen] = useState(false);
  const [addMeasOpen, setAddMeasOpen] = useState(false);

  const filtered = rangeDays == null
    ? weightEntries
    : weightEntries.filter((w) => w.measured_date >= addDaysToIso(today, -rangeDays));

  const startKg = profile.starting_weight_kg;
  const latestKg = weightEntries[0]?.weight_kg ?? profile.current_weight_kg;
  const targetKg = profile.target_weight_kg;
  const changeKg = latestKg - startKg;
  const remainingKg = Math.abs(latestKg - targetKg);

  const totalToLose = Math.abs(startKg - targetKg);
  const progressPct = totalToLose > 0
    ? Math.min(100, Math.max(0, Math.round((Math.abs(startKg - latestKg) / totalToLose) * 100)))
    : 0;

  const weekCutoff = addDaysToIso(today, -6);
  const weekWeights = weightEntries.filter((w) => w.measured_date >= weekCutoff);
  const weeklyAvg = weekWeights.length > 0
    ? weekWeights.reduce((a, b) => a + b.weight_kg, 0) / weekWeights.length
    : null;

  return (
    <div className="page">
      {/* Range Pills */}
      <div className="row">
        {RANGES.map((r) => (
          <button
            key={r.label}
            className={`chip ${rangeDays === r.days ? 'active' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setRangeDays(r.days)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Weight Trajectory Card */}
      <div className="card card-rose">
        <div className="space-between">
          <div className="row">
            <div className="icon-box icon-rose">
              <Scale size={18} />
            </div>
            <h2>Weight Trajectory</h2>
          </div>
          <span className="pill pill-mint">
            {changeKg > 0 ? '+' : ''}{formatWeight(changeKg, unit)} net
          </span>
        </div>

        <div className="grid-3">
          <div className="soft-tile">
            <div className="muted" style={{ fontSize: 11 }}>Starting</div>
            <div style={{ fontWeight: 750, fontSize: 15 }}>{formatWeight(startKg, unit)}</div>
          </div>
          <div className="mint-tile">
            <div className="muted" style={{ fontSize: 11 }}>Current</div>
            <div style={{ fontWeight: 750, fontSize: 15, color: 'var(--primary)' }}>{formatWeight(latestKg, unit)}</div>
          </div>
          <div className="soft-tile">
            <div className="muted" style={{ fontSize: 11 }}>Target</div>
            <div style={{ fontWeight: 750, fontSize: 15 }}>{formatWeight(targetKg, unit)}</div>
          </div>
        </div>

        <div className="space-between">
          <span className="muted">Progress to Goal</span>
          <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 12 }}>
            {formatWeight(remainingKg, unit)} to go ({progressPct}%)
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        {weeklyAvg != null && (
          <div className="mint-tile row">
            <TrendingDown size={16} color="var(--primary)" />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                7-Day Rolling Average: {formatWeight(weeklyAvg, unit)}
              </div>
              <div className="muted" style={{ fontSize: 11 }}>
                Weekly averages are more reliable than daily fluctuations.
              </div>
            </div>
          </div>
        )}

        <button className="btn btn-primary" onClick={() => setAddWeightOpen(true)}>
          <Plus size={16} /> Log Weight
        </button>
      </div>

      {/* Trend Chart Card */}
      <div className="card">
        <div className="space-between">
          <div>
            <h2>Trend &amp; Milestones</h2>
            <p className="muted">Historical entries are never overwritten</p>
          </div>
        </div>
        <WeightAreaChart entries={filtered} targetKg={targetKg} unit={unit} />
      </div>

      {/* Body Measurements 2x2 */}
      <div className="card">
        <div className="space-between">
          <div className="row">
            <Ruler size={18} color="var(--primary)" />
            <h2>Body Measurements</h2>
          </div>
        </div>
        {measurements.length === 0 ? (
          <p className="muted">Optional waist, chest, hips, arms, or thighs measurements will appear here.</p>
        ) : (
          <div className="grid-2">
            {measurements.slice(0, 4).map((m) => (
              <div className="soft-tile" key={`bm-${m.id}`}>
                <div className="space-between">
                  <span className="muted" style={{ fontSize: 12 }}>{m.measurement_type}</span>
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ padding: '2px 5px' }}
                    onClick={() => onDeleteMeasurement(m.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <div style={{ fontSize: 20, fontWeight: 750 }}>
                  {m.value_cm} <span className="muted" style={{ fontSize: 12 }}>cm</span>
                </div>
                <span className="muted" style={{ fontSize: 11 }}>{m.measured_date}</span>
              </div>
            ))}
          </div>
        )}
        <button className="btn btn-tonal" onClick={() => setAddMeasOpen(true)}>
          <Plus size={16} /> Log New Measurement
        </button>
      </div>

      {/* Weight History */}
      <h2>Weight History</h2>
      {weightEntries.map((w) => (
        <div className="card" key={`w-${w.id}`}>
          <div className="space-between">
            <div>
              <strong>{formatWeight(w.weight_kg, unit)}</strong>
              <p className="muted">{w.measured_date}{w.note ? ` • ${w.note}` : ''}</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onDeleteWeight(w.id)}>
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}

      {addWeightOpen && (
        <AddWeightModal
          defaultDisplay={kgToDisplay(latestKg, unit).toFixed(1)}
          unit={unit}
          onClose={() => setAddWeightOpen(false)}
          onSave={async (valDisp, note) => {
            await onAddWeight(displayToKg(valDisp, unit), note);
            setAddWeightOpen(false);
          }}
        />
      )}

      {addMeasOpen && (
        <AddMeasurementModal
          onClose={() => setAddMeasOpen(false)}
          onSave={async (t, cm, note) => {
            await onAddMeasurement(t, cm, note);
            setAddMeasOpen(false);
          }}
        />
      )}
    </div>
  );
}

function WeightAreaChart({
  entries,
  targetKg,
  unit
}: {
  entries: WeightEntry[];
  targetKg: number;
  unit: WeightUnit;
}) {
  if (entries.length === 0) {
    return <p className="muted">Log weight entries to see your trend chart.</p>;
  }
  const sorted = [...entries].sort((a, b) => a.measured_date.localeCompare(b.measured_date));
  const vals = sorted.map((e) => kgToDisplay(e.weight_kg, unit));
  const targetVal = kgToDisplay(targetKg, unit);
  const all = [...vals, targetVal];
  const rawMin = Math.min(...all);
  const rawMax = Math.max(...all);
  const span = Math.max(4, rawMax - rawMin);
  const center = (rawMin + rawMax) / 2;
  const minV = center - span * 0.6;
  const maxV = center + span * 0.6;

  const W = 340;
  const H = 150;
  const pad = 16;
  const yFor = (v: number) => H - pad - ((v - minV) / (maxV - minV)) * (H - 2 * pad);
  const xFor = (i: number) =>
    sorted.length === 1 ? W / 2 : pad + (i / (sorted.length - 1)) * (W - 2 * pad);

  const points = vals.map((v, i) => `${xFor(i)},${yFor(v)}`).join(' ');
  const areaPoints = sorted.length > 1
    ? `${xFor(0)},${H - pad} ${points} ${xFor(vals.length - 1)},${H - pad}`
    : '';
  const ty = yFor(targetVal);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 160, background: 'var(--surface-soft)', borderRadius: 14 }}>
        <defs>
          <linearGradient id="wtGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={pad} y1={ty} x2={W - pad} y2={ty} stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 4" />
        {areaPoints && <polygon points={areaPoints} fill="url(#wtGrad)" />}
        {vals.length > 1 && <polyline fill="none" stroke="#10b981" strokeWidth="2.8" strokeLinecap="round" points={points} />}
        {vals.map((v, i) => (
          <circle key={i} cx={xFor(i)} cy={yFor(v)} r="4.5" fill="#0f1d28" stroke="#10b981" strokeWidth="2.5" />
        ))}
      </svg>
      <div className="space-between muted" style={{ marginTop: 6 }}>
        <span>{sorted[0].measured_date}</span>
        <span style={{ color: 'var(--accent)' }}>Target: {formatWeight(targetKg, unit)}</span>
        <span>{sorted[sorted.length - 1].measured_date}</span>
      </div>
    </div>
  );
}

function AddWeightModal({
  defaultDisplay,
  unit,
  onClose,
  onSave
}: {
  defaultDisplay: string;
  unit: WeightUnit;
  onClose: () => void;
  onSave: (val: number, note: string) => Promise<void>;
}) {
  const [weight, setWeight] = useState(defaultDisplay);
  const [note, setNote] = useState('');

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Log Body Weight</h2>
        <div className="field">
          <label className="field-label">Weight ({unit})</label>
          <input className="input" type="number" step="0.1" placeholder={`e.g. 74.5`} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">Note (optional)</label>
          <input className="input" placeholder="e.g. Morning weigh-in" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="space-between">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!Number(weight) || Number(weight) <= 0}
            onClick={() => onSave(Number(weight), note.trim())}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function AddMeasurementModal({
  onClose,
  onSave
}: {
  onClose: () => void;
  onSave: (t: MeasurementType, cm: number, note: string) => Promise<void>;
}) {
  const [type, setType] = useState<MeasurementType>('Waist');
  const [val, setVal] = useState('');
  const [note, setNote] = useState('');

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Log Body Measurement</h2>
        <label className="field-label">Body Area</label>
        <div className="row">
          {MEASUREMENT_TYPES.map((t) => (
            <button type="button" key={t} className={`chip ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="field">
          <label className="field-label">Measurement (cm)</label>
          <input className="input" type="number" step="0.1" placeholder="e.g. 84.5" value={val} onChange={(e) => setVal(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">Note (optional)</label>
          <input className="input" placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="space-between">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!Number(val) || Number(val) <= 0}
            onClick={() => onSave(type, Number(val), note.trim())}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
