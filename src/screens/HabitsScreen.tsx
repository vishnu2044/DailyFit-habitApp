import { useState } from 'react';
import { Archive, Bell, CalendarDays, Check, Copy, Edit2, Flame, LayoutList, Pause, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import type {
  Habit,
  HabitCategory,
  HabitLog,
  HabitScheduleType,
  HabitTrackingType,
  TimeFormatPref,
  WorkoutSession
} from '../types/models';
import {
  addDaysToIso,
  calculateHabitStreak,
  calculateWeeklyCompletionPct,
  formatMinutesOfDay,
  getSplitDayForDate,
  getWeeklyFrequencyProgress,
  isHabitScheduledOn,
  isRotatingWorkoutHabit,
  minutesToTimeInput,
  timeInputToMinutes,
  todayIsoDate
} from '../utils/calculations';
import { ROUTINE_TEMPLATE_PACKS } from '../utils/habitTemplates';

const CATEGORIES: HabitCategory[] = [
  'Morning routine',
  'Health',
  'Fitness',
  'Nutrition',
  'Personal development',
  'Sleep',
  'Other'
];
const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const SCHEDULE_LABELS: Record<HabitScheduleType, string> = {
  fixed: 'Fixed schedule',
  weekly_frequency: 'Weekly frequency',
  daily_quantity: 'Daily quantity',
  unscheduled: 'Unscheduled',
  rotating_split: 'Day-by-day split'
};

interface Props {
  habits: Habit[];
  allLogs: HabitLog[];
  workouts: WorkoutSession[];
  timeFormat: TimeFormatPref;
  onCreateHabit: (h: Omit<Habit, 'id'>) => Promise<void>;
  onUpdateHabit: (id: number, h: Partial<Habit>) => Promise<void>;
  onDeleteHabit: (id: number) => Promise<void>;
}

export function HabitsScreen({
  habits,
  allLogs,
  workouts,
  timeFormat,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit
}: Props) {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [filter, setFilter] = useState<'today' | 'all' | 'active' | 'paused' | 'archived'>('today');
  const [editing, setEditing] = useState<Habit | null>(null);
  const [creating, setCreating] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const today = todayIsoDate();
  const tomorrow = addDaysToIso(today, 1);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysToIso(today, i - 6));
  const calendarDays = Array.from({ length: 28 }, (_, i) => addDaysToIso(today, i - 27));
  const weeklyPct = calculateWeeklyCompletionPct(habits, allLogs, weekDays);

  const filtered = habits.filter((h) => {
    if (filter === 'today') return isHabitScheduledOn(h, today);
    if (filter === 'archived') return h.is_archived;
    if (filter === 'paused') return !h.is_archived && !h.is_active;
    if (filter === 'active') return !h.is_archived && h.is_active;
    return !h.is_archived;
  });

  const logsForHabit = (habitId: number) => {
    const map = new Map<string, HabitLog>();
    for (const l of allLogs) {
      if (l.habit_id === habitId) map.set(l.log_date, l);
    }
    return map;
  };

  const bestStreak = habits.reduce(
    (max, h) => Math.max(max, calculateHabitStreak(h, logsForHabit(h.id), today)),
    0
  );

  return (
    <div className="page">
      {/* Weekly Habit Streak & Completion % */}
      <div className="card card-amber">
        <div className="space-between">
          <div className="row">
            <div className="icon-box icon-amber">
              <Flame size={20} />
            </div>
            <div>
              <h2>Habit Consistency</h2>
              <p className="muted">Weekly completion: <strong style={{ color: 'var(--amber)' }}>{weeklyPct}%</strong></p>
            </div>
          </div>
          <span className="pill pill-amber">Best: {bestStreak}d</span>
        </div>
        <div className="space-between">
          {weekDays.map((d) => {
            const anyCompleted = allLogs.some((l) => l.log_date === d && l.status === 'completed');
            const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
            return (
              <div key={d} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <span className="muted" style={{ fontSize: 11 }}>{label}</span>
                <div className={`day-circle ${anyCompleted ? 'done' : ''}`}>
                  {anyCompleted ? <Check size={14} /> : '·'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* View Mode Segmented Control */}
      <div className="segmented">
        <button
          className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
          onClick={() => setViewMode('list')}
        >
          <LayoutList size={15} /> Habits List
        </button>
        <button
          className={`segmented-btn ${viewMode === 'calendar' ? 'active' : ''}`}
          onClick={() => setViewMode('calendar')}
        >
          <CalendarDays size={15} /> Calendar (28d)
        </button>
      </div>

      {viewMode === 'calendar' ? (
        <div className="card">
          <h2>Last 28 Days</h2>
          <p className="muted">Darker green means more habits completed on that day.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
            {calendarDays.map((d) => {
              const completedCount = allLogs.filter((l) => l.log_date === d && l.status === 'completed').length;
              const bg =
                completedCount === 0
                  ? 'var(--surface-soft)'
                  : completedCount === 1
                    ? '#134e3e'
                    : completedCount === 2
                      ? '#0d8a66'
                      : 'var(--primary)';
              const fg = completedCount >= 1 ? '#ffffff' : 'var(--text-muted)';
              return (
                <div
                  key={d}
                  title={`${d}: ${completedCount} completed`}
                  style={{
                    background: bg,
                    color: fg,
                    borderRadius: 10,
                    padding: '8px 4px',
                    textAlign: 'center',
                    fontSize: 12,
                    fontWeight: 600
                  }}
                >
                  {d.slice(8)}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Filter Pills */}
          <div className="row-scroll">
            <button className={`chip ${filter === 'today' ? 'active' : ''}`} onClick={() => setFilter('today')}>
              Today ({habits.filter((h) => isHabitScheduledOn(h, today)).length})
            </button>
            <button className={`chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
              All ({habits.filter((h) => !h.is_archived).length})
            </button>
            <button className={`chip ${filter === 'active' ? 'active' : ''}`} onClick={() => setFilter('active')}>
              Active
            </button>
            <button className={`chip ${filter === 'paused' ? 'active' : ''}`} onClick={() => setFilter('paused')}>
              Paused
            </button>
            <button className={`chip ${filter === 'archived' ? 'active' : ''}`} onClick={() => setFilter('archived')}>
              <Archive size={13} /> Archived
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="card">
              <p className="muted">
                {filter === 'archived'
                  ? 'No archived habits.'
                  : filter === 'today'
                    ? 'No habits scheduled for today. Tap "Routine Templates" or "Create Habit".'
                    : 'No habits in this view. Add a custom habit or pick a ready-made routine template.'}
              </p>
            </div>
          ) : (
            filtered.map((h) => {
              const streak = calculateHabitStreak(h, logsForHabit(h.id), today);
              const sched = h.schedule_type ?? 'fixed';
              const planned = h.planned_time_minutes != null
                ? formatMinutesOfDay(h.planned_time_minutes, timeFormat)
                : SCHEDULE_LABELS[sched];
              const weeklyProg = sched === 'weekly_frequency'
                ? getWeeklyFrequencyProgress(h, allLogs, weekDays)
                : null;
              const isSplit = isRotatingWorkoutHabit(h);
              const todaySplit = isSplit ? getSplitDayForDate(h.id, allLogs, workouts, today) : null;
              const tomorrowSplit = isSplit ? getSplitDayForDate(h.id, allLogs, workouts, tomorrow) : null;
              const reminderLabel = h.reminder_enabled && h.reminder_time_minutes != null
                ? ` • 🔔 ${formatMinutesOfDay(h.reminder_time_minutes, timeFormat)}`
                : '';

              return (
                <div className="card" key={h.id}>
                  <div className="space-between">
                    <div>
                      <strong style={{ fontSize: 15 }}>
                        {todaySplit ? todaySplit.title : h.name}
                      </strong>
                      <p className="muted">
                        🔥 {streak}d streak • {h.category} • {planned}
                        {weeklyProg ? ` • ${weeklyProg.done}/${weeklyProg.target} this wk` : ''}
                        {reminderLabel}
                      </p>
                    </div>
                    <span className={`pill ${h.is_active ? 'pill-completed' : 'pill-skipped'}`}>
                      {h.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  {todaySplit && tomorrowSplit ? (
                    <div className="mint-tile" style={{ fontSize: 12 }}>
                      <div><strong>Today:</strong> {todaySplit.subtitle}</div>
                      <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                        <strong>Tomorrow:</strong> {tomorrowSplit.title}
                      </div>
                    </div>
                  ) : (
                    h.description && <p className="muted">{h.description}</p>
                  )}
                  <div className="row">
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => onUpdateHabit(h.id, { ...h, is_active: !h.is_active })}
                    >
                      {h.is_active ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Resume</>}
                    </button>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        onCreateHabit({
                          name: `${h.name} (Copy)`,
                          description: h.description,
                          category: h.category,
                          tracking_type: h.tracking_type,
                          target_value: h.target_value,
                          target_unit: h.target_unit,
                          planned_time_minutes: h.planned_time_minutes,
                          repeat_days_mask: h.repeat_days_mask,
                          schedule_type: h.schedule_type ?? 'fixed',
                          weekly_target_days: h.weekly_target_days ?? 7,
                          reminder_enabled: h.reminder_enabled,
                          reminder_time_minutes: h.reminder_time_minutes,
                          is_active: true,
                          is_archived: false
                        })
                      }
                    >
                      <Copy size={13} /> Duplicate
                    </button>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => onUpdateHabit(h.id, { ...h, is_archived: !h.is_archived })}
                    >
                      <Archive size={13} /> {h.is_archived ? 'Unarchive' : 'Archive'}
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => setEditing(h)}>
                      <Edit2 size={13} /> Edit
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => onDeleteHabit(h.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </>
      )}

      <div className="grid-2">
        <button className="btn btn-tonal" onClick={() => setTemplatesOpen(true)}>
          <Sparkles size={16} /> Routine Templates
        </button>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> Create Habit
        </button>
      </div>

      {templatesOpen && (
        <RoutineTemplatesModal
          timeFormat={timeFormat}
          onClose={() => setTemplatesOpen(false)}
          onAddSelected={async (selectedHabits) => {
            for (const h of selectedHabits) {
              const duplicate = habits.some(
                (existing) =>
                  !existing.is_archived &&
                  (existing.name.toLowerCase() === h.name.toLowerCase() ||
                    (h.schedule_type === 'rotating_split' && existing.schedule_type === 'rotating_split'))
              );
              if (!duplicate) {
                await onCreateHabit(h);
              }
            }
            setTemplatesOpen(false);
          }}
        />
      )}

      {(creating || editing) && (
        <HabitEditorModal
          initial={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSave={async (data) => {
            if (editing) await onUpdateHabit(editing.id, data);
            else await onCreateHabit(data);
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function HabitEditorModal({
  initial,
  onClose,
  onSave
}: {
  initial: Habit | null;
  onClose: () => void;
  onSave: (h: Omit<Habit, 'id'>) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<HabitCategory>(initial?.category ?? 'Morning routine');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>(initial?.schedule_type ?? 'fixed');
  const [weeklyTargetDays, setWeeklyTargetDays] = useState(String(initial?.weekly_target_days ?? 4));
  const [trackingType, setTrackingType] = useState<HabitTrackingType>(initial?.tracking_type ?? 'yes_no');
  const [targetValue, setTargetValue] = useState(initial?.target_value != null ? String(initial.target_value) : '');
  const [targetUnit, setTargetUnit] = useState(initial?.target_unit ?? '');
  const [hasPlannedTime, setHasPlannedTime] = useState(initial?.planned_time_minutes != null);
  const [plannedTimeStr, setPlannedTimeStr] = useState(
    minutesToTimeInput(initial?.planned_time_minutes ?? 7 * 60)
  );
  const [repeatMask, setRepeatMask] = useState(initial?.repeat_days_mask ?? 127);
  const [reminderEnabled, setReminderEnabled] = useState(initial?.reminder_enabled ?? false);
  const [reminderTimeStr, setReminderTimeStr] = useState(
    minutesToTimeInput(initial?.reminder_time_minutes ?? initial?.planned_time_minutes ?? 8 * 60)
  );

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{initial ? 'Edit Habit' : 'New Habit'}</h2>
        <div className="field">
          <label className="field-label">Habit Name</label>
          <input className="input" placeholder="e.g. Wake up by 7:00 AM" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">Description (optional)</label>
          <input className="input" placeholder="e.g. Before checking phone" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <label className="field-label">Category</label>
        <div className="row">
          {CATEGORIES.map((c) => (
            <button type="button" key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>

        <label className="field-label">Schedule Type</label>
        <div className="row">
          {(Object.entries(SCHEDULE_LABELS) as [HabitScheduleType, string][]).map(([st, lbl]) => (
            <button
              type="button"
              key={st}
              className={`chip ${scheduleType === st ? 'active' : ''}`}
              onClick={() => {
                setScheduleType(st);
                if (st === 'daily_quantity') setTrackingType('numeric');
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {scheduleType === 'weekly_frequency' && (
          <div className="field">
            <label className="field-label">Target Days per Week (1–7)</label>
            <input
              className="input"
              type="number"
              min="1"
              max="7"
              value={weeklyTargetDays}
              onChange={(e) => setWeeklyTargetDays(e.target.value)}
            />
          </div>
        )}

        <label className="field-label">Tracking Type</label>
        <div className="row">
          {([
            ['yes_no', 'Yes / No'],
            ['numeric', 'Quantity'],
            ['duration', 'Duration']
          ] as [HabitTrackingType, string][]).map(([t, label]) => (
            <button type="button" key={t} className={`chip ${trackingType === t ? 'active' : ''}`} onClick={() => setTrackingType(t)}>
              {label}
            </button>
          ))}
        </div>

        {trackingType !== 'yes_no' && (
          <div className="grid-2">
            <div className="field">
              <label className="field-label">Target Value</label>
              <input className="input" type="number" placeholder="e.g. 20" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label">Unit</label>
              <input className="input" placeholder="e.g. ml, min" value={targetUnit} onChange={(e) => setTargetUnit(e.target.value)} />
            </div>
          </div>
        )}

        {scheduleType === 'fixed' && (
          <>
            <label className="space-between">
              <span>Planned time</span>
              <label className="switch">
                <input type="checkbox" checked={hasPlannedTime} onChange={(e) => setHasPlannedTime(e.target.checked)} />
                <span className="slider" />
              </label>
            </label>
            {hasPlannedTime && (
              <div className="field">
                <label className="field-label">Time of Day</label>
                <input className="input" type="time" value={plannedTimeStr} onChange={(e) => setPlannedTimeStr(e.target.value)} />
              </div>
            )}

            <label className="field-label">Repeat Days</label>
            <div className="space-between">
              {DAY_LABELS.map((lbl, idx) => {
                const bit = 1 << idx;
                const active = (repeatMask & bit) !== 0;
                return (
                  <button
                    type="button"
                    key={idx}
                    className={`chip ${active ? 'active' : ''}`}
                    style={{ padding: '6px 10px' }}
                    onClick={() => setRepeatMask(active ? repeatMask & ~bit : repeatMask | bit)}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <label className="space-between">
          <span className="row"><Bell size={15} color="var(--primary)" /> Phone notification reminder</span>
          <label className="switch">
            <input type="checkbox" checked={reminderEnabled} onChange={(e) => setReminderEnabled(e.target.checked)} />
            <span className="slider" />
          </label>
        </label>
        {reminderEnabled && (
          <div className="field">
            <label className="field-label">Notification Time (daily on phone)</label>
            <input className="input" type="time" value={reminderTimeStr} onChange={(e) => setReminderTimeStr(e.target.value)} />
          </div>
        )}

        <div className="space-between">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!name.trim() || (scheduleType === 'fixed' && repeatMask === 0)}
            onClick={() =>
              onSave({
                name: name.trim(),
                description: description.trim(),
                category,
                tracking_type: trackingType,
                target_value: targetValue ? Number(targetValue) : null,
                target_unit: targetUnit.trim(),
                planned_time_minutes: scheduleType === 'fixed' && hasPlannedTime ? timeInputToMinutes(plannedTimeStr) : null,
                repeat_days_mask: repeatMask,
                schedule_type: scheduleType,
                weekly_target_days: Math.max(1, Math.min(7, Number(weeklyTargetDays) || 4)),
                reminder_enabled: reminderEnabled,
                reminder_time_minutes: reminderEnabled ? timeInputToMinutes(reminderTimeStr) : null,
                is_active: initial?.is_active ?? true,
                is_archived: initial?.is_archived ?? false
              })
            }
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function RoutineTemplatesModal({
  timeFormat,
  onClose,
  onAddSelected
}: {
  timeFormat: TimeFormatPref;
  onClose: () => void;
  onAddSelected: (habits: Array<Omit<Habit, 'id'>>) => Promise<void>;
}) {
  const [selectedMap, setSelectedMap] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const pack of ROUTINE_TEMPLATE_PACKS) {
      pack.habits.forEach((_, idx) => {
        init[`${pack.id}:${idx}`] = true;
      });
    }
    return init;
  });

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Ready-Made Routines</h2>
        <p className="muted">Check only the tasks you want to add:</p>
        {ROUTINE_TEMPLATE_PACKS.map((pack) => {
          const picked = pack.habits.filter((_, idx) => selectedMap[`${pack.id}:${idx}`]);
          return (
            <div className="soft-tile" key={pack.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="space-between">
                <div>
                  <strong>{pack.name}</strong>
                  <p className="muted" style={{ fontSize: 12 }}>{pack.description}</p>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={picked.length === 0}
                  onClick={() => onAddSelected(picked)}
                >
                  Add ({picked.length})
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                {pack.habits.map((h, idx) => {
                  const key = `${pack.id}:${idx}`;
                  const checked = Boolean(selectedMap[key]);
                  return (
                    <label key={key} className="row" style={{ cursor: 'pointer', fontSize: 12.5 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setSelectedMap((prev) => ({ ...prev, [key]: e.target.checked }))}
                      />
                      <span style={{ flex: 1 }}>
                        <strong>{h.name}</strong>
                        {h.target_value ? ` (${h.target_value} ${h.target_unit})` : ''}
                        {h.planned_time_minutes != null ? ` • ${formatMinutesOfDay(h.planned_time_minutes, timeFormat)}` : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
        <button className="btn btn-outline" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
