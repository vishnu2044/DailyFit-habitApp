import type {
  Habit,
  HabitLog,
  RoutineDisplayStatus,
  TimeFormatPref,
  WeightUnit,
  WorkoutSession
} from '../types/models.ts';

export interface SplitDayPlan {
  dayNumber: 1 | 2 | 3;
  title: string;
  subtitle: string;
  durationMinutes: number;
  exercises: Array<{ exercise_name: string; sets: number; reps: number }>;
}

export const WORKOUT_SPLIT_DAYS: SplitDayPlan[] = [
  {
    dayNumber: 1,
    title: 'Day 1 – Upper Body (Shoulder, Chest, Triceps)',
    subtitle: '2 exercises each: Shoulder, Chest, Triceps',
    durationMinutes: 50,
    exercises: [
      { exercise_name: 'Dumbbell Shoulder Press', sets: 3, reps: 10 },
      { exercise_name: 'Lateral Raises', sets: 3, reps: 12 },
      { exercise_name: 'Chest Press / Push-ups', sets: 3, reps: 10 },
      { exercise_name: 'Incline Dumbbell Press', sets: 3, reps: 10 },
      { exercise_name: 'Tricep Dips', sets: 3, reps: 12 },
      { exercise_name: 'Overhead Tricep Extension', sets: 3, reps: 12 }
    ]
  },
  {
    dayNumber: 2,
    title: 'Day 2 – Leg Day (4 Workouts)',
    subtitle: 'Squats, Lunges/RDL, Leg Press, Calf Raises',
    durationMinutes: 45,
    exercises: [
      { exercise_name: 'Squats', sets: 4, reps: 10 },
      { exercise_name: 'Lunges / Romanian Deadlift', sets: 3, reps: 10 },
      { exercise_name: 'Leg Press / Step-ups', sets: 3, reps: 12 },
      { exercise_name: 'Standing Calf Raises', sets: 3, reps: 15 }
    ]
  },
  {
    dayNumber: 3,
    title: 'Day 3 – Upper Body (Back & Biceps)',
    subtitle: '3 exercises each: Back & Biceps',
    durationMinutes: 50,
    exercises: [
      { exercise_name: 'Pull-ups / Lat Pulldown', sets: 3, reps: 10 },
      { exercise_name: 'Single-Arm Dumbbell Row', sets: 3, reps: 10 },
      { exercise_name: 'Seated / Bent-Over Row', sets: 3, reps: 12 },
      { exercise_name: 'Dumbbell Bicep Curls', sets: 3, reps: 12 },
      { exercise_name: 'Hammer Curls', sets: 3, reps: 12 },
      { exercise_name: 'Concentration / Preacher Curls', sets: 3, reps: 12 }
    ]
  }
];

export function isRotatingWorkoutHabit(habit: Habit): boolean {
  return habit.schedule_type === 'rotating_split' || habit.name.startsWith('Daily Workout Split');
}

export function getSplitDayForDate(
  habitId: number | null,
  habitLogs: HabitLog[],
  workouts: WorkoutSession[],
  dateStr: string
): SplitDayPlan {
  const completedDates = new Set<string>();
  if (habitId != null) {
    for (const l of habitLogs) {
      if (l.habit_id === habitId && l.status === 'completed' && l.log_date < dateStr) {
        completedDates.add(l.log_date);
      }
    }
  }
  for (const w of workouts) {
    if (
      !w.is_template &&
      !w.is_rest_day &&
      w.session_date < dateStr &&
      (w.title.startsWith('Day 1') || w.title.startsWith('Day 2') || w.title.startsWith('Day 3'))
    ) {
      completedDates.add(w.session_date);
    }
  }
  const idx = completedDates.size % WORKOUT_SPLIT_DAYS.length;
  return WORKOUT_SPLIT_DAYS[idx];
}

const KG_TO_LB = 2.20462262;

/**
 * ISO day index: Mon=0 .. Sun=6 -> bitmask bit (1 << idx)
 */
export function dayBitForIsoDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const jsDay = dt.getUTCDay(); // 0=Sun..6=Sat
  const isoIdx = jsDay === 0 ? 6 : jsDay - 1;
  return 1 << isoIdx;
}

export function isHabitScheduledOn(habit: Habit, dateStr: string): boolean {
  if (!habit.is_active || habit.is_archived) return false;
  const sched = habit.schedule_type ?? 'fixed';
  if (sched === 'unscheduled' || sched === 'weekly_frequency' || sched === 'daily_quantity' || sched === 'rotating_split') {
    return true;
  }
  return (habit.repeat_days_mask & dayBitForIsoDate(dateStr)) !== 0;
}

export function computeRoutineStatus(
  habit: Habit,
  log: HabitLog | undefined,
  dateStr: string,
  todayStr: string,
  nowMinutesOfDay: number
): RoutineDisplayStatus {
  if (!isHabitScheduledOn(habit, dateStr)) return 'Not scheduled';
  if (log?.status === 'completed') return 'Completed';
  if (log?.status === 'skipped') return 'Skipped';

  const sched = habit.schedule_type ?? 'fixed';
  if (sched === 'unscheduled' || sched === 'weekly_frequency') {
    return 'Pending';
  }

  const isPastDay = dateStr < todayStr;
  const isPastPlannedToday =
    dateStr === todayStr &&
    habit.planned_time_minutes != null &&
    nowMinutesOfDay > habit.planned_time_minutes;

  return isPastDay || isPastPlannedToday ? 'Missed' : 'Pending';
}

export function getWeeklyFrequencyProgress(
  habit: Habit,
  logs: HabitLog[],
  weekDates: string[]
): { done: number; target: number } {
  const weekSet = new Set(weekDates);
  const done = logs.filter(
    (l) => l.habit_id === habit.id && weekSet.has(l.log_date) && l.status === 'completed'
  ).length;
  return { done, target: habit.weekly_target_days ?? 4 };
}

export function calculateWeeklyCompletionPct(
  habits: Habit[],
  logs: HabitLog[],
  weekDates: string[]
): number {
  const active = habits.filter((h) => h.is_active && !h.is_archived);
  if (active.length === 0) return 0;
  let totalExpected = 0;
  let totalCompleted = 0;
  for (const h of active) {
    const sched = h.schedule_type ?? 'fixed';
    if (sched === 'weekly_frequency') {
      const { done, target } = getWeeklyFrequencyProgress(h, logs, weekDates);
      totalExpected += target;
      totalCompleted += Math.min(done, target);
    } else if (sched === 'unscheduled') {
      continue;
    } else {
      for (const d of weekDates) {
        if (isHabitScheduledOn(h, d)) {
          totalExpected += 1;
          if (logs.some((l) => l.habit_id === h.id && l.log_date === d && l.status === 'completed')) {
            totalCompleted += 1;
          }
        }
      }
    }
  }
  return totalExpected > 0 ? Math.round((totalCompleted / totalExpected) * 100) : 0;
}

export function computeTimeDeltaMinutes(
  plannedMinutes: number | null,
  actualMinutes: number | null
): number | null {
  if (plannedMinutes == null || actualMinutes == null) return null;
  return actualMinutes - plannedMinutes;
}

export function formatTimeDelta(delta: number | null): string | null {
  if (delta == null) return null;
  if (delta === 0) return 'On time';
  return delta > 0 ? `+${delta}m` : `${delta}m`;
}

export function addDaysToIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateHabitStreak(
  habit: Habit,
  logsByDate: Map<string, HabitLog>,
  todayStr: string
): number {
  let streak = 0;
  let cursor = todayStr;
  for (let i = 0; i < 365; i++) {
    if (!isHabitScheduledOn(habit, cursor)) {
      cursor = addDaysToIso(cursor, -1);
      continue;
    }
    const log = logsByDate.get(cursor);
    if (log?.status === 'completed') {
      streak++;
      cursor = addDaysToIso(cursor, -1);
    } else if (i === 0 && !log) {
      cursor = addDaysToIso(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function calculateExerciseStreak(
  sessions: WorkoutSession[],
  todayStr: string
): number {
  const byDay = new Map<string, WorkoutSession[]>();
  for (const s of sessions) {
    if (s.is_template) continue;
    const list = byDay.get(s.session_date) ?? [];
    list.push(s);
    byDay.set(s.session_date, list);
  }

  let streak = 0;
  let cursor = todayStr;
  for (let i = 0; i < 365; i++) {
    const daySessions = byDay.get(cursor) ?? [];
    const hasWorkout = daySessions.some((s) => !s.is_rest_day);
    const hasRestDay = daySessions.some((s) => s.is_rest_day);
    if (hasWorkout) {
      streak++;
      cursor = addDaysToIso(cursor, -1);
    } else if (hasRestDay) {
      cursor = addDaysToIso(cursor, -1);
    } else if (i === 0) {
      cursor = addDaysToIso(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function calculateSleepDurationMinutes(bedMinutes: number, wakeMinutes: number): number {
  const bed = Math.max(0, Math.min(1439, bedMinutes));
  const wake = Math.max(0, Math.min(1439, wakeMinutes));
  return wake >= bed ? wake - bed : 1440 - bed + wake;
}

export function formatDurationMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatMinutesOfDay(minutes: number, format: TimeFormatPref): string {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const min = clamped % 60;
  if (format === '24h') {
    return `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }
  const amPm = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 === 0 ? 12 : h24 > 12 ? h24 - 12 : h24;
  return `${h12}:${String(min).padStart(2, '0')} ${amPm}`;
}

export function minutesToTimeInput(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function timeInputToMinutes(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg * KG_TO_LB;
}

export function displayToKg(val: number, unit: WeightUnit): number {
  return unit === 'kg' ? val : val / KG_TO_LB;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const v = kgToDisplay(kg, unit);
  return `${v.toFixed(1)} ${unit}`;
}

