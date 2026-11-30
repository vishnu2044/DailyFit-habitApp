import type {
  BodyMeasurement,
  ExerciseEntry,
  Habit,
  HabitLog,
  HabitLogStatus,
  MealType,
  MealWithFoods,
  MeasurementType,
  SkipReason,
  SleepLog,
  StepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
  WorkoutSession,
  WorkoutType
} from '../types/models';

const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      signal: controller.signal,
      ...init
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `Request failed: ${res.status}`);
    }
    return res.json() as Promise<T>;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  getProfile: () => request<UserProfile | null>('/profile'),
  saveProfile: (profile: Partial<UserProfile>) =>
    request<UserProfile>('/profile', { method: 'PUT', body: JSON.stringify(profile) }),

  getHabits: () => request<Habit[]>('/habits'),
  createHabit: (habit: Omit<Habit, 'id'>) =>
    request<Habit>('/habits', { method: 'POST', body: JSON.stringify(habit) }),
  updateHabit: (id: number, habit: Partial<Habit>) =>
    request<Habit>(`/habits/${id}`, { method: 'PUT', body: JSON.stringify(habit) }),
  deleteHabit: (id: number) =>
    request<{ ok: boolean }>(`/habits/${id}`, { method: 'DELETE' }),

  getHabitLogs: (date?: string) =>
    request<HabitLog[]>(date ? `/habit-logs?date=${encodeURIComponent(date)}` : '/habit-logs'),
  upsertHabitLog: (payload: {
    habit_id: number;
    log_date: string;
    status: HabitLogStatus;
    actual_time_minutes?: number | null;
    numeric_value?: number | null;
    note?: string;
    skip_reason?: SkipReason | null;
  }) => request<HabitLog>('/habit-logs', { method: 'POST', body: JSON.stringify(payload) }),
  deleteHabitLog: (habitId: number, logDate: string) =>
    request<{ ok: boolean }>(`/habit-logs?habit_id=${habitId}&log_date=${encodeURIComponent(logDate)}`, {
      method: 'DELETE'
    }),

  getMeals: (date?: string) =>
    request<MealWithFoods[]>(date ? `/meals?date=${encodeURIComponent(date)}` : '/meals'),
  createMealWithFood: (payload: {
    meal_date: string;
    meal_type: MealType;
    consumed_at: string;
    note: string;
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null };
  }) => request<MealWithFoods>('/meals', { method: 'POST', body: JSON.stringify(payload) }),
  addFoodToMeal: (
    mealId: number,
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null }
  ) => request(`/meals/${mealId}/foods`, { method: 'POST', body: JSON.stringify(food) }),
  deleteFood: (id: number) => request<{ ok: boolean }>(`/foods/${id}`, { method: 'DELETE' }),
  deleteMeal: (id: number) => request<{ ok: boolean }>(`/meals/${id}`, { method: 'DELETE' }),

  getWater: (date?: string) =>
    request<WaterLog[]>(date ? `/water?date=${encodeURIComponent(date)}` : '/water'),
  addWater: (log_date: string, amount_ml: number) =>
    request<WaterLog>('/water', { method: 'POST', body: JSON.stringify({ log_date, amount_ml }) }),
  deleteWater: (id: number) => request<{ ok: boolean }>(`/water/${id}`, { method: 'DELETE' }),

  getWorkouts: () => request<WorkoutSession[]>('/workouts'),
  createWorkout: (payload: {
    session_date: string;
    workout_type: WorkoutType;
    title: string;
    duration_minutes: number;
    is_rest_day: boolean;
    is_template: boolean;
    notes: string;
    perceived_effort: number | null;
    exercises: ExerciseEntry[];
  }) => request<WorkoutSession>('/workouts', { method: 'POST', body: JSON.stringify(payload) }),
  deleteWorkout: (id: number) => request<{ ok: boolean }>(`/workouts/${id}`, { method: 'DELETE' }),

  getWeights: () => request<WeightEntry[]>('/weights'),
  addWeight: (measured_date: string, weight_kg: number, note: string) =>
    request<WeightEntry>('/weights', {
      method: 'POST',
      body: JSON.stringify({ measured_date, weight_kg, note })
    }),
  deleteWeight: (id: number) => request<{ ok: boolean }>(`/weights/${id}`, { method: 'DELETE' }),

  getMeasurements: () => request<BodyMeasurement[]>('/measurements'),
  addMeasurement: (
    measured_date: string,
    measurement_type: MeasurementType,
    value_cm: number,
    note: string
  ) =>
    request<BodyMeasurement>('/measurements', {
      method: 'POST',
      body: JSON.stringify({ measured_date, measurement_type, value_cm, note })
    }),
  deleteMeasurement: (id: number) =>
    request<{ ok: boolean }>(`/measurements/${id}`, { method: 'DELETE' }),

  getSleepLogs: () => request<SleepLog[]>('/sleep'),
  addSleepLog: (payload: Omit<SleepLog, 'id'>) =>
    request<SleepLog>('/sleep', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSleepLog: (id: number) => request<{ ok: boolean }>(`/sleep/${id}`, { method: 'DELETE' }),

  getStepsForDate: (date: string) =>
    request<StepLog | null>(`/steps?date=${encodeURIComponent(date)}`),
  upsertSteps: (payload: { log_date: string; steps: number; goal_steps?: number; source: 'sensor' | 'motion' | 'manual' }) =>
    request<StepLog>('/steps', { method: 'POST', body: JSON.stringify(payload) }),

  exportAll: () => request<Record<string, unknown>>('/export'),
  deleteAllData: () => request<{ ok: boolean }>('/all', { method: 'DELETE' })
};

