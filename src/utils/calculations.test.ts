import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateExerciseStreak,
  calculateHabitStreak,
  calculateSleepDurationMinutes,
  calculateWeeklyCompletionPct,
  computeRoutineStatus,
  computeTimeDeltaMinutes,
  dayBitForIsoDate,
  displayToKg,
  formatTimeDelta,
  getSplitDayForDate,
  getWeeklyFrequencyProgress,
  kgToDisplay
} from './calculations.ts';
import type { Habit, HabitLog, WorkoutSession } from '../types/models.ts';

test('calculateSleepDurationMinutes handles midnight crossing', () => {
  assert.equal(calculateSleepDurationMinutes(23 * 60 + 30, 7 * 60), 450);
  assert.equal(calculateSleepDurationMinutes(14 * 60, 15 * 60 + 15), 75);
});

test('computeTimeDeltaMinutes computes positive, negative, and on-time', () => {
  assert.equal(computeTimeDeltaMinutes(7 * 60, 7 * 60 + 35), 35);
  assert.equal(formatTimeDelta(35), '+35m');
  assert.equal(computeTimeDeltaMinutes(9 * 60, 8 * 60 + 50), -10);
  assert.equal(formatTimeDelta(-10), '-10m');
  assert.equal(formatTimeDelta(0), 'On time');
});

test('computeRoutineStatus distinguishes states properly', () => {
  const monday = '2026-11-30';
  const tuesday = '2026-12-01';
  const habit: Habit = {
    id: 1,
    name: 'Morning Walk',
    description: '',
    category: 'Fitness',
    tracking_type: 'duration',
    target_value: 20,
    target_unit: 'min',
    planned_time_minutes: 8 * 60,
    repeat_days_mask: dayBitForIsoDate(monday),
    reminder_enabled: false,
    reminder_time_minutes: null,
    is_active: true,
    is_archived: false
  };

  assert.equal(computeRoutineStatus(habit, undefined, tuesday, monday, 600), 'Not scheduled');
  assert.equal(computeRoutineStatus(habit, undefined, monday, monday, 420), 'Pending');
  assert.equal(computeRoutineStatus(habit, undefined, monday, monday, 540), 'Missed');

  const skipped: HabitLog = {
    id: 1, habit_id: 1, log_date: monday, status: 'skipped',
    actual_time_minutes: null, numeric_value: null, note: '', skip_reason: 'Forgot'
  };
  assert.equal(computeRoutineStatus(habit, skipped, monday, monday, 540), 'Skipped');

  const completed: HabitLog = { ...skipped, status: 'completed' };
  assert.equal(computeRoutineStatus(habit, completed, monday, monday, 540), 'Completed');
});

test('calculateHabitStreak skips unscheduled days', () => {
  const friday = '2026-11-27';
  const monday = '2026-11-30';
  const habit: Habit = {
    id: 1,
    name: 'Strength',
    description: '',
    category: 'Fitness',
    tracking_type: 'yes_no',
    target_value: null,
    target_unit: '',
    planned_time_minutes: null,
    repeat_days_mask: dayBitForIsoDate(friday) | dayBitForIsoDate(monday),
    reminder_enabled: false,
    reminder_time_minutes: null,
    is_active: true,
    is_archived: false
  };
  const logs = new Map<string, HabitLog>([
    [friday, { id: 1, habit_id: 1, log_date: friday, status: 'completed', actual_time_minutes: null, numeric_value: null, note: '', skip_reason: null }],
    [monday, { id: 2, habit_id: 1, log_date: monday, status: 'completed', actual_time_minutes: null, numeric_value: null, note: '', skip_reason: null }]
  ]);
  assert.equal(calculateHabitStreak(habit, logs, monday), 2);
});

test('calculateExerciseStreak preserves planned rest days', () => {
  const sessions: WorkoutSession[] = [
    { id: 1, session_date: '2026-11-28', workout_type: 'Strength', title: 'Upper', duration_minutes: 30, is_rest_day: false, is_template: false, notes: '', perceived_effort: null, exercises: [] },
    { id: 2, session_date: '2026-11-29', workout_type: 'Mobility', title: 'Rest', duration_minutes: 0, is_rest_day: true, is_template: false, notes: '', perceived_effort: null, exercises: [] },
    { id: 3, session_date: '2026-11-30', workout_type: 'Walking', title: 'Walk', duration_minutes: 20, is_rest_day: false, is_template: false, notes: '', perceived_effort: null, exercises: [] }
  ];
  assert.equal(calculateExerciseStreak(sessions, '2026-11-30'), 2);
});

test('weight conversion round-trips accurately', () => {
  const kg = 72.5;
  const lb = kgToDisplay(kg, 'lb');
  assert.ok(Math.abs(displayToKg(lb, 'lb') - kg) < 0.01);
});

test('unscheduled and weekly_frequency habits never become Missed', () => {
  const unscheduled: Habit = {
    id: 10,
    name: 'Mobility Stretch',
    description: '',
    category: 'Fitness',
    tracking_type: 'yes_no',
    target_value: null,
    target_unit: '',
    planned_time_minutes: null,
    repeat_days_mask: 127,
    schedule_type: 'unscheduled',
    weekly_target_days: 7,
    reminder_enabled: false,
    reminder_time_minutes: null,
    is_active: true,
    is_archived: false
  };
  assert.equal(computeRoutineStatus(unscheduled, undefined, '2026-11-28', '2026-11-30', 600), 'Pending');

  const weeklyHabit: Habit = { ...unscheduled, id: 11, schedule_type: 'weekly_frequency', weekly_target_days: 4 };
  const week = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'];
  const logs: HabitLog[] = [
    { id: 1, habit_id: 11, log_date: '2026-11-25', status: 'completed', actual_time_minutes: null, numeric_value: null, note: '', skip_reason: null },
    { id: 2, habit_id: 11, log_date: '2026-11-28', status: 'completed', actual_time_minutes: null, numeric_value: null, note: '', skip_reason: null }
  ];
  assert.deepEqual(getWeeklyFrequencyProgress(weeklyHabit, logs, week), { done: 2, target: 4 });
  assert.equal(calculateWeeklyCompletionPct([weeklyHabit], logs, week), 50);
});

test('getSplitDayForDate rotates Day 1 -> Day 2 -> Day 3 -> Day 1', () => {
  const logs: HabitLog[] = [];
  assert.equal(getSplitDayForDate(1, logs, [], '2026-12-01').dayNumber, 1);

  logs.push({
    id: 1, habit_id: 1, log_date: '2026-12-01', status: 'completed',
    actual_time_minutes: 480, numeric_value: null, note: '', skip_reason: null
  });
  // Today still shows Day 1, tomorrow rotates to Day 2
  assert.equal(getSplitDayForDate(1, logs, [], '2026-12-01').dayNumber, 1);
  assert.equal(getSplitDayForDate(1, logs, [], '2026-12-02').dayNumber, 2);

  logs.push({
    id: 2, habit_id: 1, log_date: '2026-12-02', status: 'completed',
    actual_time_minutes: 480, numeric_value: null, note: '', skip_reason: null
  });
  assert.equal(getSplitDayForDate(1, logs, [], '2026-12-03').dayNumber, 3);

  logs.push({
    id: 3, habit_id: 1, log_date: '2026-12-03', status: 'completed',
    actual_time_minutes: 480, numeric_value: null, note: '', skip_reason: null
  });
  assert.equal(getSplitDayForDate(1, logs, [], '2026-12-04').dayNumber, 1);

  // Skipped day does NOT advance rotation
  logs.push({
    id: 4, habit_id: 1, log_date: '2026-12-04', status: 'skipped',
    actual_time_minutes: null, numeric_value: null, note: '', skip_reason: 'Felt tired'
  });
  assert.equal(getSplitDayForDate(1, logs, [], '2026-12-05').dayNumber, 1);

  // Habit streak counts consecutive completed split days
  const rotHabit: Habit = {
    id: 1, name: 'Daily Workout Split (Day 1 → Day 2 → Day 3)', description: '',
    category: 'Fitness', tracking_type: 'duration', target_value: 50, target_unit: 'min',
    planned_time_minutes: 480, repeat_days_mask: 127, schedule_type: 'rotating_split',
    weekly_target_days: 6, reminder_enabled: false, reminder_time_minutes: null,
    is_active: true, is_archived: false
  };
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  assert.equal(calculateHabitStreak(rotHabit, byDate, '2026-12-03'), 3);
});

