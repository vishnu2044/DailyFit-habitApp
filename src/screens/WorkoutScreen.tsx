import { useState } from 'react';
import { Check, Dumbbell, Flame, Moon, Play, Plus, Trash2 } from 'lucide-react';
import type { ExerciseEntry, Habit, HabitLog, SleepLog, TimeFormatPref, WorkoutSession, WorkoutType } from '../types/models';
import {
  addDaysToIso,
  calculateExerciseStreak,
  calculateSleepDurationMinutes,
  formatDurationMinutes,
  formatMinutesOfDay,
  getSplitDayForDate,
  isRotatingWorkoutHabit,
  minutesToTimeInput,
  timeInputToMinutes,
  todayIsoDate
} from '../utils/calculations';

const WORKOUT_TYPES: WorkoutType[] = ['Strength', 'Walking', 'Running', 'Cycling', 'Mobility', 'Custom'];

interface Props {
  selectedDate: string;
  timeFormat: TimeFormatPref;
  workouts: WorkoutSession[];
  habits: Habit[];
  allHabitLogs: HabitLog[];
  sleepLogs: SleepLog[];
  onSaveWorkout: (w: {
    session_date: string;
    workout_type: WorkoutType;
    title: string;
    duration_minutes: number;
    is_rest_day: boolean;
    is_template: boolean;
    notes: string;
    perceived_effort: number | null;
    exercises: ExerciseEntry[];
  }) => Promise<void>;
  onCompleteSplitForDate: () => Promise<void>;
  onDeleteWorkout: (id: number) => Promise<void>;
  onAddSleep: (s: Omit<SleepLog, 'id'>) => Promise<void>;
  onDeleteSleep: (id: number) => Promise<void>;
}

export function WorkoutScreen({
  selectedDate,
  timeFormat,
  workouts,
  habits,
  allHabitLogs,
  sleepLogs,
  onSaveWorkout,
  onCompleteSplitForDate,
  onDeleteWorkout,
  onAddSleep,
  onDeleteSleep
}: Props) {
  const [subTab, setSubTab] = useState<'workout' | 'sleep'>('workout');
  const [addWorkoutOpen, setAddWorkoutOpen] = useState(false);
  const [addSleepOpen, setAddSleepOpen] = useState(false);

  const today = todayIsoDate();
  const history = workouts.filter((w) => !w.is_template);
  const templates = workouts.filter((w) => w.is_template);
  const streak = calculateExerciseStreak(history, today);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysToIso(today, i - 6));
  const isRestToday = history.some((w) => w.session_date === selectedDate && w.is_rest_day);
  const sessionsThisWeek = history.filter((w) => !w.is_rest_day && w.session_date >= weekDays[0]).length;

  const rotatingHabit = habits.find((h) => isRotatingWorkoutHabit(h) && h.is_active && !h.is_archived);
  const scheduledSplit = getSplitDayForDate(rotatingHabit?.id ?? null, allHabitLogs, history, selectedDate);
  const splitDoneOnSelected = history.some((w) => !w.is_rest_day && w.session_date === selectedDate);

  return (
    <div className="page">
      {/* Segmented Workout | Sleep toggle */}
      <div className="segmented">
        <button
          className={`segmented-btn ${subTab === 'workout' ? 'active' : ''}`}
          onClick={() => setSubTab('workout')}
        >
          <Dumbbell size={15} /> Workout
        </button>
        <button
          className={`segmented-btn ${subTab === 'sleep' ? 'active' : ''}`}
          onClick={() => setSubTab('sleep')}
        >
          <Moon size={15} /> Sleep
        </button>
      </div>

      {subTab === 'workout' ? (
        <>
          {/* Weekly Streak Card */}
          <div className="card card-emerald">
            <div className="space-between">
              <span className="pill pill-mint">
                <Flame size={12} style={{ verticalAlign: 'middle' }} /> Streak: {streak}d
              </span>
              <span className="muted">{sessionsThisWeek} sessions this week</span>
            </div>
            <div className="space-between">
              {weekDays.map((d) => {
                const dayList = history.filter((w) => w.session_date === d);
                const worked = dayList.some((w) => !w.is_rest_day);
                const rest = dayList.some((w) => w.is_rest_day);
                const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
                return (
                  <div key={d} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <span className="muted" style={{ fontSize: 11 }}>{label}</span>
                    <div className={`day-circle ${worked ? 'done' : rest ? 'rest' : ''}`}>
                      {worked ? <Check size={14} /> : rest ? 'R' : '·'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Planned Rest Day Toggle Card */}
          <div className="card">
            <div className="space-between">
              <div>
                <h2>Planned Rest Day</h2>
                <p className="muted">Active recovery — does not break your streak</p>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={isRestToday}
                  onChange={async (e) => {
                    if (e.target.checked) {
                      await onSaveWorkout({
                        session_date: selectedDate,
                        workout_type: 'Mobility',
                        title: 'Planned Rest Day',
                        duration_minutes: 0,
                        is_rest_day: true,
                        is_template: false,
                        notes: 'Planned recovery day',
                        perceived_effort: null,
                        exercises: []
                      });
                    } else {
                      const restItem = history.find((w) => w.session_date === selectedDate && w.is_rest_day);
                      if (restItem) await onDeleteWorkout(restItem.id);
                    }
                  }}
                />
                <span className="slider" />
              </label>
            </div>
          </div>

          {/* Scheduled Split Card for selectedDate */}
          <div className="card card-violet">
            <div className="space-between">
              <div>
                <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
                  SCHEDULED SPLIT ({selectedDate})
                </span>
                <h2>{scheduledSplit.title}</h2>
                <p className="muted">{scheduledSplit.subtitle} • {scheduledSplit.durationMinutes} min</p>
              </div>
              {splitDoneOnSelected && <span className="pill pill-completed">Done</span>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {scheduledSplit.exercises.map((ex, idx) => (
                <div className="soft-tile space-between" key={idx}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{idx + 1}. {ex.exercise_name}</span>
                  <span className="pill pill-mint">{ex.sets} × {ex.reps}</span>
                </div>
              ))}
            </div>
            {!splitDoneOnSelected && !isRestToday && (
              <button className="btn btn-primary" onClick={onCompleteSplitForDate}>
                <Check size={16} /> Complete Day {scheduledSplit.dayNumber} Workout
              </button>
            )}
          </div>

          <button className="btn btn-tonal" style={{ width: '100%', padding: '13px' }} onClick={() => setAddWorkoutOpen(true)}>
            <Play size={16} /> Log Custom Workout Session
          </button>

          {/* Templates 2x2 grid */}
          {templates.length > 0 && (
            <>
              <h2>Workout Templates</h2>
              <div className="grid-2">
                {templates.map((tpl) => (
                  <div className="card" key={`tpl-${tpl.id}`}>
                    <strong>{tpl.title}</strong>
                    <p className="muted" style={{ fontSize: 12 }}>
                      {tpl.workout_type} • {tpl.duration_minutes}m • {tpl.exercises.length} moves
                    </p>
                    <button
                      className="btn btn-tonal btn-sm"
                      onClick={() =>
                        onSaveWorkout({
                          session_date: selectedDate,
                          workout_type: tpl.workout_type,
                          title: tpl.title,
                          duration_minutes: tpl.duration_minutes,
                          is_rest_day: false,
                          is_template: false,
                          notes: tpl.notes,
                          perceived_effort: tpl.perceived_effort,
                          exercises: tpl.exercises
                        })
                      }
                    >
                      Use Template
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <h2>Workout History</h2>
          {history.length === 0 ? (
            <div className="card">
              <p className="muted">No workouts logged yet. Tap "Log Workout Session" above to record one.</p>
            </div>
          ) : (
            history.map((w) => (
              <div className="card" key={w.id}>
                <div className="space-between">
                  <div>
                    <strong>{w.title}</strong>
                    <p className="muted">
                      {w.is_rest_day
                        ? `${w.session_date} • Planned rest day`
                        : `${w.session_date} • ${w.workout_type} • ${w.duration_minutes} min`}
                    </p>
                  </div>
                  <button className="btn btn-outline btn-sm" onClick={() => onDeleteWorkout(w.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
                {w.exercises.map((ex, i) => (
                  <div className="soft-tile space-between" key={i}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{ex.exercise_name}</span>
                    <span className="pill pill-mint">
                      {ex.sets && ex.reps ? `${ex.sets} × ${ex.reps}` : ex.sets ? `${ex.sets} sets` : ''}
                      {ex.weight_kg ? ` • ${ex.weight_kg} kg` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ))
          )}
        </>
      ) : (
        <>
          <div className="card">
            <div className="space-between">
              <span className="muted" style={{ fontWeight: 700, fontSize: 11 }}>LAST NIGHT SLEEP</span>
              <span className="pill pill-mint">Midnight Crossing Supported</span>
            </div>
            {sleepLogs.length > 0 ? (
              <>
                <div style={{ fontSize: 30, fontWeight: 750 }}>{formatDurationMinutes(sleepLogs[0].duration_minutes)}</div>
                <p className="muted">
                  Bedtime: <strong>{formatMinutesOfDay(sleepLogs[0].bed_time_minutes, timeFormat)}</strong> → Wake:{' '}
                  <strong>{formatMinutesOfDay(sleepLogs[0].wake_time_minutes, timeFormat)}</strong>
                </p>
              </>
            ) : (
              <p className="muted">No sleep sessions logged yet.</p>
            )}
            <button className="btn btn-tonal" onClick={() => setAddSleepOpen(true)}>
              <Plus size={16} /> Log Sleep Session
            </button>
          </div>

          {sleepLogs.length > 0 && (
            <>
              <h2>Sleep History</h2>
              {sleepLogs.map((s) => (
                <div className="card" key={s.id}>
                  <div className="space-between">
                    <div>
                      <strong>{formatDurationMinutes(s.duration_minutes)}</strong>
                      <p className="muted">
                        {s.sleep_date} • {formatMinutesOfDay(s.bed_time_minutes, timeFormat)} →{' '}
                        {formatMinutesOfDay(s.wake_time_minutes, timeFormat)}
                      </p>
                    </div>
                    <button className="btn btn-outline btn-sm" onClick={() => onDeleteSleep(s.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {addWorkoutOpen && (
        <AddWorkoutModal
          selectedDate={selectedDate}
          onClose={() => setAddWorkoutOpen(false)}
          onSave={async (payload, saveAsTemplate) => {
            await onSaveWorkout({ ...payload, is_template: false });
            if (saveAsTemplate) {
              await onSaveWorkout({ ...payload, is_template: true });
            }
            setAddWorkoutOpen(false);
          }}
        />
      )}

      {addSleepOpen && (
        <AddSleepModal
          selectedDate={selectedDate}
          onClose={() => setAddSleepOpen(false)}
          onSave={async (bedMin, wakeMin, note) => {
            await onAddSleep({
              sleep_date: selectedDate,
              bed_time_minutes: bedMin,
              wake_time_minutes: wakeMin,
              duration_minutes: calculateSleepDurationMinutes(bedMin, wakeMin),
              sleep_quality: null,
              energy_level: null,
              note
            });
            setAddSleepOpen(false);
          }}
        />
      )}
    </div>
  );
}

function AddWorkoutModal({
  selectedDate,
  onClose,
  onSave
}: {
  selectedDate: string;
  onClose: () => void;
  onSave: (
    w: {
      session_date: string;
      workout_type: WorkoutType;
      title: string;
      duration_minutes: number;
      is_rest_day: boolean;
      notes: string;
      perceived_effort: number | null;
      exercises: ExerciseEntry[];
    },
    saveAsTemplate: boolean
  ) => Promise<void>;
}) {
  const [type, setType] = useState<WorkoutType>('Strength');
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('30');
  const [notes, setNotes] = useState('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);

  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('10');
  const [exWeight, setExWeight] = useState('');

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Log Workout ({selectedDate})</h2>
        <label className="field-label">Workout Category</label>
        <div className="row">
          {WORKOUT_TYPES.map((wt) => (
            <button type="button" key={wt} className={`chip ${type === wt ? 'active' : ''}`} onClick={() => setType(wt)}>
              {wt}
            </button>
          ))}
        </div>
        <div className="field">
          <label className="field-label">Session Title (optional)</label>
          <input className="input" placeholder="e.g. Upper Body Push" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">Duration (minutes)</label>
          <input className="input" type="number" placeholder="e.g. 30" value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>

        <label className="field-label">Exercises ({exercises.length} added)</label>
        {exercises.map((ex, idx) => (
          <p className="muted" key={idx}>• {ex.exercise_name} ({ex.sets ?? '-'}x{ex.reps ?? '-'})</p>
        ))}
        <div className="field">
          <label className="field-label">Exercise Name</label>
          <input className="input" placeholder="e.g. Dumbbell Shoulder Press" value={exName} onChange={(e) => setExName(e.target.value)} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label className="field-label">Sets</label>
            <input className="input" type="number" placeholder="e.g. 3" value={exSets} onChange={(e) => setExSets(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">Reps per Set</label>
            <input className="input" type="number" placeholder="e.g. 10" value={exReps} onChange={(e) => setExReps(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label className="field-label">Weight Used (kg, optional)</label>
          <input className="input" type="number" step="0.5" placeholder="e.g. 12.5" value={exWeight} onChange={(e) => setExWeight(e.target.value)} />
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={!exName.trim()}
          onClick={() => {
            setExercises([
              ...exercises,
              {
                exercise_name: exName.trim(),
                sets: exSets ? Number(exSets) : null,
                reps: exReps ? Number(exReps) : null,
                weight_kg: exWeight ? Number(exWeight) : null,
                duration_seconds: null,
                distance_meters: null
              }
            ]);
            setExName('');
          }}
        >
          + Add Exercise
        </button>

        <label className="row">
          <input type="checkbox" checked={saveAsTemplate} onChange={(e) => setSaveAsTemplate(e.target.checked)} />
          <span>Save as reusable template</span>
        </label>
        <div className="field">
          <label className="field-label">Workout Notes (optional)</label>
          <input className="input" placeholder="How did it feel?" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div className="space-between">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!Number(duration) || Number(duration) <= 0}
            onClick={() =>
              onSave(
                {
                  session_date: selectedDate,
                  workout_type: type,
                  title: title.trim() || type,
                  duration_minutes: Number(duration),
                  is_rest_day: false,
                  notes: notes.trim(),
                  perceived_effort: null,
                  exercises
                },
                saveAsTemplate
              )
            }
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function AddSleepModal({
  selectedDate,
  onClose,
  onSave
}: {
  selectedDate: string;
  onClose: () => void;
  onSave: (bedMin: number, wakeMin: number, note: string) => Promise<void>;
}) {
  const [bedStr, setBedStr] = useState(minutesToTimeInput(23 * 60 + 30));
  const [wakeStr, setWakeStr] = useState(minutesToTimeInput(7 * 60));
  const [note, setNote] = useState('');

  const bedMin = timeInputToMinutes(bedStr);
  const wakeMin = timeInputToMinutes(wakeStr);
  const dur = calculateSleepDurationMinutes(bedMin, wakeMin);

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Log Sleep ({selectedDate})</h2>
        <div className="field">
          <label className="field-label">Bedtime</label>
          <input className="input" type="time" value={bedStr} onChange={(e) => setBedStr(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">Wake Time</label>
          <input className="input" type="time" value={wakeStr} onChange={(e) => setWakeStr(e.target.value)} />
        </div>
        <p><strong>Calculated duration: {formatDurationMinutes(dur)}</strong></p>
        <div className="field">
          <label className="field-label">Sleep Note (optional)</label>
          <input className="input" placeholder="e.g. Slept well" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="space-between">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onSave(bedMin, wakeMin, note.trim())}>Save</button>
        </div>
      </div>
    </div>
  );
}
