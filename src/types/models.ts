export type WeightUnit = 'kg' | 'lb';
export type TimeFormatPref = '12h' | '24h';
export type HabitCategory =
  | 'Morning routine'
  | 'Health'
  | 'Fitness'
  | 'Nutrition'
  | 'Personal development'
  | 'Sleep'
  | 'Other'
  | 'Routine'
  | 'Hydration'
  | 'Personal'
  | 'Custom';
export type HabitScheduleType = 'fixed' | 'weekly_frequency' | 'daily_quantity' | 'unscheduled' | 'rotating_split';
export type HabitTrackingType = 'yes_no' | 'numeric' | 'duration';
export type HabitLogStatus = 'completed' | 'skipped' | 'not_recorded';
export type RoutineDisplayStatus = 'Completed' | 'Skipped' | 'Missed' | 'Pending' | 'Not scheduled';
export type SkipReason = "Didn't have time" | 'Felt tired' | 'Forgot' | 'Not feeling well' | 'Other';
export type MealType = 'Breakfast' | 'Lunch' | 'Evening snack' | 'Dinner' | 'Other snack';
export type WorkoutType = 'Strength' | 'Walking' | 'Running' | 'Cycling' | 'Mobility' | 'Custom';
export type MeasurementType = 'Waist' | 'Chest' | 'Hips' | 'Arms' | 'Thighs';

export interface ReminderSettings {
  wakeEnabled: boolean;
  wakeMinutes: number;
  mealEnabled: boolean;
  waterEnabled: boolean;
  workoutEnabled: boolean;
  workoutMinutes: number;
  sleepEnabled: boolean;
  sleepMinutes: number;
}

export interface UserProfile {
  id: number;
  display_name: string;
  age: number | null;
  height_cm: number;
  starting_weight_kg: number;
  current_weight_kg: number;
  target_weight_kg: number;
  preferred_weight_unit: WeightUnit;
  preferred_time_format: TimeFormatPref;
  preferred_language: string;
  water_target_ml: number;
  reminders_json: Partial<ReminderSettings>;
}

export interface Habit {
  id: number;
  name: string;
  description: string;
  category: HabitCategory;
  tracking_type: HabitTrackingType;
  target_value: number | null;
  target_unit: string;
  planned_time_minutes: number | null;
  repeat_days_mask: number;
  schedule_type?: HabitScheduleType;
  weekly_target_days?: number;
  reminder_enabled: boolean;
  reminder_time_minutes: number | null;
  is_active: boolean;
  is_archived: boolean;
}

export interface HabitLog {
  id: number;
  habit_id: number;
  log_date: string; // YYYY-MM-DD
  status: HabitLogStatus;
  actual_time_minutes: number | null;
  numeric_value: number | null;
  note: string;
  skip_reason: SkipReason | null;
}

export interface FoodEntry {
  id: number;
  meal_id: number;
  food_name: string;
  quantity: number;
  unit: string;
  estimated_calories: number | null;
  calorie_source: string | null;
}

export interface MealWithFoods {
  id: number;
  meal_date: string;
  meal_type: MealType;
  consumed_at: string;
  note: string;
  foods: FoodEntry[];
}

export interface WaterLog {
  id: number;
  log_date: string;
  amount_ml: number;
  consumed_at: string;
}

export interface ExerciseEntry {
  id?: number;
  workout_session_id?: number;
  exercise_name: string;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
}

export interface WorkoutSession {
  id: number;
  session_date: string;
  workout_type: WorkoutType;
  title: string;
  duration_minutes: number;
  is_rest_day: boolean;
  is_template: boolean;
  notes: string;
  perceived_effort: number | null;
  exercises: ExerciseEntry[];
}

export interface WeightEntry {
  id: number;
  measured_date: string;
  measured_at: string;
  weight_kg: number;
  note: string;
}

export interface BodyMeasurement {
  id: number;
  measured_date: string;
  measurement_type: MeasurementType;
  value_cm: number;
  note: string;
}

export interface SleepLog {
  id: number;
  sleep_date: string;
  bed_time_minutes: number;
  wake_time_minutes: number;
  duration_minutes: number;
  sleep_quality: number | null;
  energy_level: number | null;
  note: string;
}

export interface StepLog {
  id?: number;
  log_date: string;
  steps: number;
  goal_steps: number;
  source: 'sensor' | 'motion' | 'manual';
}

