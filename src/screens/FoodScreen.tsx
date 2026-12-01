import { useState } from 'react';
import { Droplets, Mic, Plus, RotateCcw, Trash2, Utensils } from 'lucide-react';
import type { MealType, MealWithFoods, TimeFormatPref, WaterLog } from '../types/models';
import { formatMinutesOfDay, minutesToTimeInput, timeInputToMinutes } from '../utils/calculations';
import { RingProgress } from '../components/RingProgress';

const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Evening snack', 'Dinner', 'Other snack'];

interface Props {
  selectedDate: string;
  timeFormat: TimeFormatPref;
  waterTargetMl: number;
  waterLogs: WaterLog[];
  meals: MealWithFoods[];
  onAddWater: (ml: number) => Promise<void>;
  onDeleteWater: (id: number) => Promise<void>;
  onSetWaterTarget: (ml: number) => Promise<void>;
  onAddMealFood: (
    mealType: MealType,
    consumedAtIso: string,
    note: string,
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null }
  ) => Promise<void>;
  onAddFoodToMeal: (
    mealId: number,
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null }
  ) => Promise<void>;
  onDeleteFood: (id: number) => Promise<void>;
  onDeleteMeal: (id: number) => Promise<void>;
  onOpenVoice: () => void;
}

export function FoodScreen(props: Props) {
  const {
    selectedDate, timeFormat, waterTargetMl, waterLogs, meals,
    onAddWater, onDeleteWater, onSetWaterTarget,
    onAddMealFood, onAddFoodToMeal, onDeleteFood, onDeleteMeal, onOpenVoice
  } = props;

  const waterTotal = waterLogs.reduce((acc, w) => acc + w.amount_ml, 0);
  const remaining = Math.max(0, waterTargetMl - waterTotal);
  const waterPct = Math.min(100, Math.round((waterTotal / Math.max(1, waterTargetMl)) * 100));

  const [customWaterOpen, setCustomWaterOpen] = useState(false);
  const [targetWaterOpen, setTargetWaterOpen] = useState(false);
  const [waterInput, setWaterInput] = useState('300');

  const [addMealOpen, setAddMealOpen] = useState(false);
  const [defaultMealType, setDefaultMealType] = useState<MealType>('Breakfast');
  const [existingMealId, setExistingMealId] = useState<number | null>(null);

  const approxCalTotal = meals
    .flatMap((m) => m.foods)
    .reduce((acc, f) => acc + (f.estimated_calories ?? 0), 0);

  return (
    <div className="page">
      {/* Daily Hydration Card with Ring */}
      <div className="card card-cyan">
        <div className="space-between">
          <div className="row">
            <div className="icon-box icon-cyan">
              <Droplets size={18} />
            </div>
            <h2>Daily Hydration</h2>
          </div>
          <div className="row">
            {waterLogs.length > 0 && (
              <button className="btn btn-outline btn-sm" onClick={() => onDeleteWater(waterLogs[0].id)}>
                <RotateCcw size={13} /> Undo
              </button>
            )}
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                setWaterInput(String(waterTargetMl));
                setTargetWaterOpen(true);
              }}
            >
              Target
            </button>
          </div>
        </div>

        <div className="space-between" style={{ gap: 14 }}>
          <RingProgress percent={waterPct} size={86} stroke={8} />
          <div style={{ flex: 1 }}>
            <span className="muted">Consumed Today</span>
            <div style={{ fontSize: 22, fontWeight: 750 }}>
              {waterTotal.toLocaleString()}{' '}
              <span className="muted" style={{ fontSize: 13 }}>/ {waterTargetMl.toLocaleString()} ml</span>
            </div>
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              {remaining > 0 ? `${remaining.toLocaleString()} ml remaining for today` : 'Daily hydration target reached!'}
            </p>
          </div>
          <button
            className="btn btn-tonal"
            style={{ flexDirection: 'column', padding: '10px 12px' }}
            onClick={() => {
              setWaterInput('300');
              setCustomWaterOpen(true);
            }}
          >
            <Droplets size={18} />
            <span style={{ fontSize: 11 }}>Custom</span>
          </button>
        </div>

        <div className="grid-3">
          {[200, 250, 500].map((ml) => (
            <button key={ml} className="btn btn-outline btn-sm" onClick={() => onAddWater(ml)}>
              +{ml} ml
            </button>
          ))}
        </div>
      </div>

      {/* Daily Fuel Summary Card */}
      <div className="card card-amber">
        <div className="space-between">
          <div className="row">
            <div className="icon-box icon-amber">
              <Utensils size={18} />
            </div>
            <h2>Daily Fuel</h2>
          </div>
          <span className="pill pill-amber">Approx. Estimate</span>
        </div>
        <div className="space-between">
          <div>
            <div style={{ fontSize: 22, fontWeight: 750 }}>
              {approxCalTotal > 0 ? `~${approxCalTotal.toLocaleString()} kcal` : `${meals.length} meals`}
            </div>
            <p className="muted">
              {approxCalTotal > 0
                ? 'Sum of user-entered approximate meal calories'
                : 'Manual food & quantity logging (calories optional)'}
            </p>
          </div>
        </div>
        <div className="grid-2">
          <button
            className="btn btn-primary"
            onClick={() => {
              setDefaultMealType('Breakfast');
              setAddMealOpen(true);
            }}
          >
            <Plus size={16} /> Log Food
          </button>
          <button className="btn btn-tonal" onClick={onOpenVoice}>
            <Mic size={16} /> Voice Log
          </button>
        </div>
      </div>

      {/* Meals Today */}
      <div className="space-between">
        <h2>Meals ({selectedDate})</h2>
        <span className="muted">{meals.length} recorded</span>
      </div>

      {meals.length === 0 ? (
        <div className="card" style={{ alignItems: 'center', textAlign: 'center', padding: '24px 16px' }}>
          <div className="brand-badge" style={{ width: 44, height: 44, borderRadius: 999 }}>
            <Utensils size={20} />
          </div>
          <h2>No meals logged yet</h2>
          <p className="muted">Record breakfast, lunch, dinner, or snacks with your real quantities.</p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setDefaultMealType('Breakfast');
              setAddMealOpen(true);
            }}
          >
            <Plus size={16} /> Log First Meal
          </button>
        </div>
      ) : (
        meals.map((m) => {
          const dt = new Date(m.consumed_at);
          const mins = dt.getHours() * 60 + dt.getMinutes();
          const mealCal = m.foods.reduce((acc, f) => acc + (f.estimated_calories ?? 0), 0);
          return (
            <div className="card" key={m.id}>
              <div className="space-between">
                <div>
                  <strong>{m.meal_type}</strong>
                  <p className="muted">{formatMinutesOfDay(mins, timeFormat)}</p>
                </div>
                <div className="row">
                  {mealCal > 0 && <span className="pill pill-mint">~{mealCal} kcal</span>}
                  <button className="btn btn-outline btn-sm" onClick={() => setExistingMealId(m.id)}>
                    + Food
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => onDeleteMeal(m.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              {m.foods.map((f) => (
                <div className="soft-tile space-between" key={f.id}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{f.food_name}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {f.quantity} {f.unit}
                      {f.estimated_calories != null ? ` • ~${f.estimated_calories} kcal (approx.)` : ''}
                    </div>
                  </div>
                  <button className="btn btn-outline btn-sm" onClick={() => onDeleteFood(f.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          );
        })
      )}

      {(customWaterOpen || targetWaterOpen) && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>{targetWaterOpen ? 'Daily Water Target' : 'Add Water'}</h2>
            <div className="field">
              <label className="field-label">{targetWaterOpen ? 'Target Amount (ml)' : 'Water Amount (ml)'}</label>
              <input className="input" type="number" value={waterInput} onChange={(e) => setWaterInput(e.target.value)} />
            </div>
            <div className="space-between">
              <button
                className="btn btn-outline"
                onClick={() => {
                  setCustomWaterOpen(false);
                  setTargetWaterOpen(false);
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={!Number(waterInput) || Number(waterInput) <= 0}
                onClick={async () => {
                  const val = Number(waterInput);
                  if (targetWaterOpen) await onSetWaterTarget(val);
                  else await onAddWater(val);
                  setCustomWaterOpen(false);
                  setTargetWaterOpen(false);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {(addMealOpen || existingMealId != null) && (
        <AddMealFoodModal
          selectedDate={selectedDate}
          initialMealType={defaultMealType}
          existingMealId={existingMealId}
          onClose={() => {
            setAddMealOpen(false);
            setExistingMealId(null);
          }}
          onSave={async (mealType, consumedAtIso, note, food) => {
            if (existingMealId != null) {
              await onAddFoodToMeal(existingMealId, food);
            } else {
              await onAddMealFood(mealType, consumedAtIso, note, food);
            }
            setAddMealOpen(false);
            setExistingMealId(null);
          }}
        />
      )}
    </div>
  );
}

function AddMealFoodModal({
  selectedDate,
  initialMealType,
  existingMealId,
  onClose,
  onSave
}: {
  selectedDate: string;
  initialMealType: MealType;
  existingMealId: number | null;
  onClose: () => void;
  onSave: (
    mealType: MealType,
    consumedAtIso: string,
    note: string,
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null }
  ) => Promise<void>;
}) {
  const now = new Date();
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [timeStr, setTimeStr] = useState(minutesToTimeInput(now.getHours() * 60 + now.getMinutes()));
  const [foodName, setFoodName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('serving');
  const [calories, setCalories] = useState('');
  const [note, setNote] = useState('');

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{existingMealId != null ? 'Add Food to Meal' : 'Log Meal & Food'}</h2>
        {existingMealId == null && (
          <>
            <label className="field-label">Meal Category</label>
            <div className="row">
              {MEAL_TYPES.map((t) => (
                <button type="button" key={t} className={`chip ${mealType === t ? 'active' : ''}`} onClick={() => setMealType(t)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="field">
              <label className="field-label">Time Consumed</label>
              <input className="input" type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} />
            </div>
          </>
        )}
        <div className="field">
          <label className="field-label">Food Name</label>
          <input className="input" placeholder="e.g. Dosa, Oats" value={foodName} onChange={(e) => setFoodName(e.target.value)} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label className="field-label">Quantity</label>
            <input className="input" type="number" step="0.1" placeholder="e.g. 2" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">Unit</label>
            <input className="input" placeholder="pieces, g, cup" value={unit} onChange={(e) => setUnit(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label className="field-label">Approx. Calories (optional)</label>
          <input className="input" type="number" placeholder="e.g. 320" value={calories} onChange={(e) => setCalories(e.target.value)} />
        </div>
        {existingMealId == null && (
          <div className="field">
            <label className="field-label">Meal Note (optional)</label>
            <input className="input" placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
        <div className="space-between">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!foodName.trim() || !Number(qty) || Number(qty) <= 0}
            onClick={() => {
              const mins = timeInputToMinutes(timeStr);
              const hh = String(Math.floor(mins / 60)).padStart(2, '0');
              const mm = String(mins % 60).padStart(2, '0');
              const consumedIso = new Date(`${selectedDate}T${hh}:${mm}:00`).toISOString();
              onSave(mealType, consumedIso, note.trim(), {
                food_name: foodName.trim(),
                quantity: Number(qty),
                unit: unit.trim() || 'serving',
                estimated_calories: calories ? Number(calories) : null
              });
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
