import { useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Droplets,
  Dumbbell,
  Footprints,
  Mic,
  Plus,
  Scale,
  Utensils,
  X
} from 'lucide-react';
import type {
  Habit,
  HabitLog,
  MealWithFoods,
  RoutineDisplayStatus,
  SkipReason,
  StepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
  WorkoutSession
} from '../types/models';
import {
  addDaysToIso,
  computeRoutineStatus,
  computeTimeDeltaMinutes,
  displayToKg,
  formatMinutesOfDay,
  formatTimeDelta,
  formatWeight,
  getSplitDayForDate,
  getWeeklyFrequencyProgress,
  isHabitScheduledOn,
  isRotatingWorkoutHabit,
  kgToDisplay,
  minutesToTimeInput,
  timeInputToMinutes,
  todayIsoDate
} from '../utils/calculations';
import { RingProgress } from '../components/RingProgress';

const SKIP_REASONS: SkipReason[] = [
  "Didn't have time",
  'Felt tired',
  'Forgot',
  'Not feeling well',
  'Other'
];

interface Props {
  selectedDate: string;
  onDateChange: (d: string) => void;
  profile: UserProfile;
  habits: Habit[];
  habitLogs: HabitLog[];
  allHabitLogs: HabitLog[];
  meals: MealWithFoods[];
  waterLogs: WaterLog[];
  workouts: WorkoutSession[];
  latestWeight: WeightEntry | undefined;
  stepLog: StepLog;
  sensorActive: boolean;
  sensorMessage: string;
  onToggleSensor: () => void;
  onUpdateSteps: (steps: number, source: 'sensor' | 'motion' | 'manual') => Promise<void>;
  onCompleteHabit: (habitId: number, actualMin: number | null, numericVal: number | null, note: string) => Promise<void>;
  onIncrementHabitQuantity: (habit: Habit, existingLog: HabitLog | undefined, delta: number, actualMin: number) => Promise<void>;
  onSkipHabit: (habitId: number, reason: SkipReason | null, note: string) => Promise<void>;
  onClearHabitLog: (habitId: number) => Promise<void>;
  onQuickWater: (ml: number) => Promise<void>;
  onQuickWeight: (weightKg: number, note: string) => Promise<void>;
  onOpenVoice: () => void;
  onNavigate: (tab: 'food' | 'workout' | 'progress' | 'habits') => void;
}

function pillClass(status: RoutineDisplayStatus): string {
  switch (status) {
    case 'Completed': return 'pill pill-completed';
    case 'Skipped': return 'pill pill-skipped';
    case 'Missed': return 'pill pill-missed';
    default: return 'pill pill-pending';
  }
}

export function TodayScreen(props: Props) {
  const {
    selectedDate, onDateChange, profile, habits, habitLogs, allHabitLogs, meals, waterLogs,
    workouts, latestWeight, stepLog, sensorActive, sensorMessage, onToggleSensor,
    onUpdateSteps, onCompleteHabit, onIncrementHabitQuantity, onSkipHabit, onClearHabitLog, onQuickWater,
    onQuickWeight, onOpenVoice, onNavigate
  } = props;

  const today = todayIsoDate();
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysToIso(today, i - 6));
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const logsByHabit = new Map(habitLogs.map((l) => [l.habit_id, l]));
  const scheduled = habits.filter((h) => isHabitScheduledOn(h, selectedDate));
  const rows = scheduled.map((h) => {
    const log = logsByHabit.get(h.id);
    const status = computeRoutineStatus(h, log, selectedDate, today, nowMinutes);
    return { habit: h, log, status };
  });

  const statusPriority: Record<RoutineDisplayStatus, number> = {
    Missed: 0,
    Pending: 1,
    Skipped: 2,
    Completed: 3,
    'Not scheduled': 4
  };

  const activeRows = rows
    .filter((r) => r.status !== 'Completed')
    .sort((a, b) => {
      const pDiff = statusPriority[a.status] - statusPriority[b.status];
      if (pDiff !== 0) return pDiff;
      return (a.habit.planned_time_minutes ?? 9999) - (b.habit.planned_time_minutes ?? 9999);
    });

  const completedRows = rows.filter((r) => r.status === 'Completed');
  const nextUpcoming = activeRows.find((r) => r.status === 'Pending' && r.habit.planned_time_minutes != null);

  const completedCount = completedRows.length;
  const pct = rows.length > 0 ? Math.round((completedCount / rows.length) * 100) : 0;

  const waterTotal = waterLogs.reduce((acc, w) => acc + w.amount_ml, 0);
  const waterPct = Math.min(100, Math.round((waterTotal / Math.max(1, profile.water_target_ml)) * 100));
  const foodCount = meals.reduce((acc, m) => acc + m.foods.length, 0);
  const approxCal = meals.flatMap((m) => m.foods).reduce((acc, f) => acc + (f.estimated_calories ?? 0), 0);

  const dayWorkouts = workouts.filter((w) => !w.is_template && w.session_date === selectedDate);
  const latestDayWorkout = dayWorkouts[0];

  const stepsGoal = stepLog.goal_steps || 10000;
  const stepsPct = Math.min(100, Math.round((stepLog.steps / Math.max(1, stepsGoal)) * 100));

  const [showCompleted, setShowCompleted] = useState(false);
  const [completing, setCompleting] = useState<Habit | null>(null);
  const [actualTimeStr, setActualTimeStr] = useState('07:00');
  const [numVal, setNumVal] = useState('');
  const [completeNote, setCompleteNote] = useState('');

  const [skipping, setSkipping] = useState<Habit | null>(null);
  const [skipReason, setSkipReason] = useState<SkipReason>("Didn't have time");
  const [skipNote, setSkipNote] = useState('');

  const [editStepsOpen, setEditStepsOpen] = useState(false);
  const [stepsInput, setStepsInput] = useState(String(stepLog.steps));

  const [quickWeightOpen, setQuickWeightOpen] = useState(false);
  const unit = profile.preferred_weight_unit;
  const [weightInput, setWeightInput] = useState(
    kgToDisplay(latestWeight?.weight_kg ?? profile.current_weight_kg, unit).toFixed(1)
  );
  const [weightNote, setWeightNote] = useState('');

  const openCompleteModal = (h: Habit) => {
    setCompleting(h);
    setActualTimeStr(minutesToTimeInput(h.planned_time_minutes ?? nowMinutes));
    setNumVal(h.target_value != null ? String(h.target_value) : '');
    setCompleteNote('');
  };

  const handleOneTapDone = async (h: Habit, currentStatus: RoutineDisplayStatus) => {
    if ((h.tracking_type === 'yes_no' || isRotatingWorkoutHabit(h)) && currentStatus !== 'Completed') {
      await onCompleteHabit(h.id, nowMinutes, null, '');
    } else {
      openCompleteModal(h);
    }
  };

  return (
    <div className="page">
      {/* Greeting */}
      <div className="space-between">
        <div>
          <h1>{profile.display_name ? `Hi, ${profile.display_name} 👋` : 'Welcome back 👋'}</h1>
          <p className="muted">Record your real day, one step at a time</p>
        </div>
        <span className="pill pill-mint">• {completedCount}/{rows.length} Done</span>
      </div>

      {/* Date switcher */}
      <div className="card" style={{ padding: '10px 14px' }}>
        <div className="space-between">
          <button className="btn btn-outline btn-sm" onClick={() => onDateChange(addDaysToIso(selectedDate, -1))}>
            <ChevronLeft size={16} />
          </button>
          <div className="row" style={{ fontWeight: 600, fontSize: 14 }}>
            <Calendar size={15} color="var(--primary)" />
            <span>{selectedDate === today ? `Today (${selectedDate})` : selectedDate}</span>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => onDateChange(addDaysToIso(selectedDate, 1))}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Quick Action Pills */}
      <div className="row-scroll">
        <button className="chip chip-cyan" onClick={() => onQuickWater(250)}>
          <Droplets size={14} /> +250ml Water
        </button>
        <button className="chip chip-amber" onClick={() => onNavigate('food')}>
          <Utensils size={14} /> + Add Meal
        </button>
        <button className="chip chip-mint" onClick={() => onNavigate('workout')}>
          <Dumbbell size={14} /> + Activity
        </button>
        <button className="chip chip-cyan" onClick={() => onUpdateSteps(stepLog.steps + 500, 'manual')}>
          <Footprints size={14} /> +500 Steps
        </button>
        <button
          className="chip chip-rose"
          onClick={() => {
            setWeightInput(kgToDisplay(latestWeight?.weight_kg ?? profile.current_weight_kg, unit).toFixed(1));
            setWeightNote('');
            setQuickWeightOpen(true);
          }}
        >
          <Scale size={14} /> + Weight
        </button>
        <button className="chip chip-mint" onClick={onOpenVoice}>
          <Mic size={14} /> Voice
        </button>
      </div>

      {/* Daily Routine Card */}
      <div className="card card-emerald">
        <div className="space-between">
          <div className="row">
            <div className="icon-box icon-emerald">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <h2>Daily Routine</h2>
              <p className="muted">{completedCount} of {rows.length} completed</p>
            </div>
          </div>
          <RingProgress percent={pct} size={56} stroke={6} />
        </div>

        {nextUpcoming && (
          <div className="mint-tile space-between">
            <div className="row">
              <Clock size={15} color="var(--primary)" />
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                Next: {nextUpcoming.habit.name}
              </span>
            </div>
            <span className="pill pill-mint">
              {formatMinutesOfDay(nextUpcoming.habit.planned_time_minutes!, profile.preferred_time_format)}
            </span>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="soft-tile row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">No habits scheduled today.</span>
            <button className="btn btn-tonal btn-sm" onClick={() => onNavigate('habits')}>
              <Plus size={14} /> Add Habit
            </button>
          </div>
        ) : (
          <>
            {activeRows.map(({ habit, log, status }) => {
              const sched = habit.schedule_type ?? 'fixed';
              const splitPlan = isRotatingWorkoutHabit(habit)
                ? getSplitDayForDate(habit.id, allHabitLogs, workouts, selectedDate)
                : null;
              const displayTitle = splitPlan ? splitPlan.title : habit.name;
              const plannedStr = habit.planned_time_minutes != null
                ? formatMinutesOfDay(habit.planned_time_minutes, profile.preferred_time_format)
                : sched === 'unscheduled'
                  ? 'Unscheduled'
                  : sched === 'weekly_frequency'
                    ? 'Weekly goal'
                    : 'Anytime';
              const weeklyProg = sched === 'weekly_frequency'
                ? getWeeklyFrequencyProgress(habit, allHabitLogs, weekDays)
                : null;
              const isQtyHabit = !splitPlan && (habit.tracking_type === 'numeric' || sched === 'daily_quantity');
              const currentQty = log?.numeric_value ?? 0;
              const targetQty = habit.target_value ?? 1;
              const stepIncrement = habit.target_unit.toLowerCase() === 'ml' ? 250 : 1;

              return (
                <div className="soft-tile" key={habit.id}>
                  <div className="space-between">
                    <div
                      className="row"
                      style={{ flex: 1, cursor: 'pointer' }}
                      onClick={() => handleOneTapDone(habit, status)}
                    >
                      <Circle size={19} color={status === 'Missed' ? '#c27a18' : '#94a39e'} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{displayTitle}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {plannedStr}
                          {splitPlan ? ` • ${splitPlan.subtitle}` : ''}
                          {weeklyProg ? ` • ${weeklyProg.done}/${weeklyProg.target} this wk` : ''}
                          {isQtyHabit ? ` • ${currentQty}/${targetQty} ${habit.target_unit}` : ''}
                          {log?.skip_reason ? ` • ${log.skip_reason}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className={pillClass(status)}>{status}</span>
                  </div>
                  {isQtyHabit && (
                    <div className="progress-track" style={{ marginTop: 6 }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, Math.round((currentQty / Math.max(1, targetQty)) * 100))}%` }}
                      />
                    </div>
                  )}
                  <div className="row" style={{ marginTop: 8 }}>
                    {isQtyHabit && (
                      <button
                        className="btn btn-tonal btn-sm"
                        onClick={() => onIncrementHabitQuantity(habit, log, stepIncrement, nowMinutes)}
                      >
                        +{stepIncrement} {habit.target_unit}
                      </button>
                    )}
                    <button className="btn btn-primary btn-sm" onClick={() => handleOneTapDone(habit, status)}>
                      <Check size={13} /> Done
                    </button>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setSkipping(habit);
                        setSkipReason("Didn't have time");
                        setSkipNote('');
                      }}
                    >
                      <X size={13} /> Skip
                    </button>
                    {log && (
                      <button className="btn btn-outline btn-sm" onClick={() => onClearHabitLog(habit.id)}>
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {completedRows.length > 0 && (
              <div>
                <button
                  className="btn btn-outline btn-sm"
                  style={{ width: '100%', justifyContent: 'space-between' }}
                  onClick={() => setShowCompleted(!showCompleted)}
                >
                  <span>Completed ({completedRows.length})</span>
                  {showCompleted ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {showCompleted && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                    {completedRows.map(({ habit, log }) => {
                      const splitPlan = isRotatingWorkoutHabit(habit)
                        ? getSplitDayForDate(habit.id, allHabitLogs, workouts, selectedDate)
                        : null;
                      const plannedStr = habit.planned_time_minutes != null
                        ? formatMinutesOfDay(habit.planned_time_minutes, profile.preferred_time_format)
                        : 'Anytime';
                      const actualStr = log?.actual_time_minutes != null
                        ? ` → ${formatMinutesOfDay(log.actual_time_minutes, profile.preferred_time_format)}`
                        : '';
                      const delta = formatTimeDelta(
                        computeTimeDeltaMinutes(habit.planned_time_minutes, log?.actual_time_minutes ?? null)
                      );
                      return (
                        <div className="mint-tile space-between" key={habit.id}>
                          <div className="row" style={{ flex: 1 }}>
                            <CheckCircle2 size={17} color="var(--primary)" />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                                {splitPlan ? splitPlan.title : habit.name}
                              </div>
                              <div className="muted" style={{ fontSize: 11.5 }}>
                                {plannedStr}{actualStr}{delta ? ` (${delta})` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="row">
                            <button className="btn btn-outline btn-sm" onClick={() => openCompleteModal(habit)}>
                              Edit
                            </button>
                            <button className="btn btn-outline btn-sm" onClick={() => onClearHabitLog(habit.id)}>
                              Undo
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Live Phone Steps Card */}
      <div className="card card-cyan">
        <div className="space-between">
          <div className="row">
            <div className="icon-box icon-cyan">
              <Footprints size={18} />
            </div>
            <div>
              <h2>Daily Steps</h2>
              <p className="muted">
                {stepLog.steps.toLocaleString()} / {stepsGoal.toLocaleString()} steps ({stepsPct}%)
              </p>
            </div>
          </div>
          <button
            className={`btn btn-sm ${sensorActive ? 'btn-primary' : 'btn-tonal'}`}
            onClick={onToggleSensor}
          >
            {sensorActive ? 'Sensor Live' : 'Start Sensor'}
          </button>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${stepsPct}%` }} />
        </div>
        {sensorMessage && <p className="muted" style={{ fontSize: 12 }}>{sensorMessage}</p>}
        <div className="row">
          <button className="btn btn-outline btn-sm" onClick={() => onUpdateSteps(stepLog.steps + 500, 'manual')}>
            +500
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => onUpdateSteps(stepLog.steps + 1000, 'manual')}>
            +1,000
          </button>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => {
              setStepsInput(String(stepLog.steps));
              setEditStepsOpen(true);
            }}
          >
            Set Steps
          </button>
        </div>
      </div>

      {/* 2x2 Metric Grid */}
      <div className="grid-2">
        <div className="card card-cyan" onClick={() => onNavigate('food')} style={{ cursor: 'pointer' }}>
          <div className="space-between">
            <span className="row muted" style={{ fontWeight: 600 }}>
              <Droplets size={15} color="var(--cyan)" /> Water
            </span>
            <span style={{ color: 'var(--cyan)', fontWeight: 700, fontSize: 12 }}>{waterPct}%</span>
          </div>
          <div style={{ fontSize: 22, fontWeight: 750 }}>{waterTotal.toLocaleString()}</div>
          <span className="muted">Target: {profile.water_target_ml.toLocaleString()} ml</span>
          <div className="progress-track">
            <div className="progress-fill progress-fill-cyan" style={{ width: `${waterPct}%` }} />
          </div>
        </div>

        <div className="card card-amber" onClick={() => onNavigate('food')} style={{ cursor: 'pointer' }}>
          <div className="space-between">
            <span className="row muted" style={{ fontWeight: 600 }}>
              <Utensils size={15} color="var(--amber)" /> Food
            </span>
            <span className="pill pill-amber">{meals.length} meals</span>
          </div>
          <div style={{ fontSize: 22, fontWeight: 750 }}>
            {approxCal > 0 ? `${approxCal.toLocaleString()} kcal` : `${foodCount} items`}
          </div>
          <span className="muted">
            {approxCal > 0 ? 'Approx. logged today' : 'Tap to log meals'}
          </span>
        </div>

        <div className="card card-emerald" onClick={() => onNavigate('workout')} style={{ cursor: 'pointer' }}>
          <div className="space-between">
            <span className="row muted" style={{ fontWeight: 600 }}>
              <Dumbbell size={15} color="var(--primary)" /> Activity
            </span>
            {latestDayWorkout && <CheckCircle2 size={16} color="var(--primary)" />}
          </div>
          <div style={{ fontSize: 17, fontWeight: 750 }}>
            {latestDayWorkout ? latestDayWorkout.title : 'Not logged'}
          </div>
          <span className="muted">
            {latestDayWorkout
              ? latestDayWorkout.is_rest_day
                ? 'Planned rest day'
                : `${latestDayWorkout.duration_minutes} min • ${latestDayWorkout.workout_type}`
              : 'Tap to log session'}
          </span>
        </div>

        <div className="card card-rose" onClick={() => onNavigate('progress')} style={{ cursor: 'pointer' }}>
          <div className="space-between">
            <span className="row muted" style={{ fontWeight: 600 }}>
              <Scale size={15} color="var(--rose)" /> Weight
            </span>
            <span className="muted" style={{ fontSize: 11 }}>Latest</span>
          </div>
          <div style={{ fontSize: 22, fontWeight: 750 }}>
            {latestWeight ? formatWeight(latestWeight.weight_kg, profile.preferred_weight_unit) : '—'}
          </div>
          <span className="muted">
            Goal: {formatWeight(profile.target_weight_kg, profile.preferred_weight_unit)}
          </span>
        </div>
      </div>

      {/* Complete Habit Modal */}
      {completing && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Complete: {completing.name}</h2>
            <div className="field">
              <label className="field-label">Actual Time</label>
              <input className="input" type="time" value={actualTimeStr} onChange={(e) => setActualTimeStr(e.target.value)} />
            </div>
            {completing.tracking_type !== 'yes_no' && (
              <div className="field">
                <label className="field-label">Recorded Value ({completing.target_unit || 'amount'})</label>
                <input
                  className="input"
                  type="number"
                  step="0.1"
                  placeholder="Enter value"
                  value={numVal}
                  onChange={(e) => setNumVal(e.target.value)}
                />
              </div>
            )}
            <div className="field">
              <label className="field-label">Note (optional)</label>
              <input className="input" placeholder="Add a note" value={completeNote} onChange={(e) => setCompleteNote(e.target.value)} />
            </div>
            <div className="space-between">
              <button className="btn btn-outline" onClick={() => setCompleting(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  await onCompleteHabit(
                    completing.id,
                    timeInputToMinutes(actualTimeStr),
                    numVal ? Number(numVal) : null,
                    completeNote
                  );
                  setCompleting(null);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Skip Habit Modal */}
      {skipping && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Skip: {skipping.name}</h2>
            <label className="field-label">Reason (optional)</label>
            {SKIP_REASONS.map((r) => (
              <label key={r} className="row" style={{ cursor: 'pointer' }}>
                <input type="radio" checked={skipReason === r} onChange={() => setSkipReason(r)} />
                <span>{r}</span>
              </label>
            ))}
            <div className="field">
              <label className="field-label">Note (optional)</label>
              <input className="input" placeholder="Add a note" value={skipNote} onChange={(e) => setSkipNote(e.target.value)} />
            </div>
            <div className="space-between">
              <button className="btn btn-outline" onClick={() => setSkipping(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  await onSkipHabit(skipping.id, skipReason, skipNote);
                  setSkipping(null);
                }}
              >
                Mark Skipped
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Steps Modal */}
      {editStepsOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Set Steps for {selectedDate}</h2>
            <div className="field">
              <label className="field-label">Step Count</label>
              <input
                className="input"
                type="number"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
              />
            </div>
            <div className="space-between">
              <button className="btn btn-outline" onClick={() => setEditStepsOpen(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  await onUpdateSteps(Math.max(0, Number(stepsInput) || 0), 'manual');
                  setEditStepsOpen(false);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Weight Modal */}
      {quickWeightOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Log Weight</h2>
            <div className="field">
              <label className="field-label">Body Weight ({unit})</label>
              <input
                className="input"
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Note (optional)</label>
              <input
                className="input"
                placeholder="e.g. Morning weigh-in"
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
              />
            </div>
            <div className="space-between">
              <button className="btn btn-outline" onClick={() => setQuickWeightOpen(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={!Number(weightInput) || Number(weightInput) <= 0}
                onClick={async () => {
                  await onQuickWeight(displayToKg(Number(weightInput), unit), weightNote.trim());
                  setQuickWeightOpen(false);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
