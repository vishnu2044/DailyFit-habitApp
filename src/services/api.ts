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
import {
  allocId,
  getLocalSnapshot,
  resetLocalSnapshot,
  updateLocalSnapshot
} from './localStore';

export const api = {
  getProfile: async (): Promise<UserProfile | null> => {
    const snap = await getLocalSnapshot();
    return snap.profile;
  },

  saveProfile: async (profile: Partial<UserProfile>): Promise<UserProfile> => {
    const nextSnap = await updateLocalSnapshot((snap) => {
      const prev = snap.profile;
      snap.profile = {
        id: 1,
        display_name: profile.display_name ?? prev?.display_name ?? '',
        age: profile.age !== undefined ? profile.age : (prev?.age ?? null),
        height_cm: profile.height_cm ?? prev?.height_cm ?? 170,
        starting_weight_kg: profile.starting_weight_kg ?? prev?.starting_weight_kg ?? 75,
        current_weight_kg: profile.current_weight_kg ?? prev?.current_weight_kg ?? 75,
        target_weight_kg: profile.target_weight_kg ?? prev?.target_weight_kg ?? 70,
        preferred_weight_unit: profile.preferred_weight_unit ?? prev?.preferred_weight_unit ?? 'kg',
        preferred_time_format: profile.preferred_time_format ?? prev?.preferred_time_format ?? '12h',
        preferred_language: profile.preferred_language ?? prev?.preferred_language ?? 'en',
        water_target_ml: profile.water_target_ml ?? prev?.water_target_ml ?? 2500,
        reminders_json: profile.reminders_json ?? prev?.reminders_json ?? {}
      };
    });
    return nextSnap.profile!;
  },

  getHabits: async (): Promise<Habit[]> => {
    const snap = await getLocalSnapshot();
    return [...snap.habits].sort((a, b) => {
      if (a.is_archived !== b.is_archived) return Number(a.is_archived) - Number(b.is_archived);
      const pa = a.planned_time_minutes ?? 9999;
      const pb = b.planned_time_minutes ?? 9999;
      return pa - pb || a.id - b.id;
    });
  },

  createHabit: async (habit: Omit<Habit, 'id'>): Promise<Habit> => {
    let created!: Habit;
    await updateLocalSnapshot((snap) => {
      if (habit.schedule_type === 'rotating_split') {
        const existing = snap.habits.find((h) => !h.is_archived && h.schedule_type === 'rotating_split');
        if (existing) {
          created = existing;
          return;
        }
      }
      created = { ...habit, id: allocId(snap) };
      snap.habits.push(created);
    });
    return created;
  },

  updateHabit: async (id: number, habit: Partial<Habit>): Promise<Habit> => {
    let updated!: Habit;
    await updateLocalSnapshot((snap) => {
      const idx = snap.habits.findIndex((h) => h.id === id);
      if (idx >= 0) {
        updated = { ...snap.habits[idx], ...habit, id };
        snap.habits[idx] = updated;
      }
    });
    return updated;
  },

  deleteHabit: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.habits = snap.habits.filter((h) => h.id !== id);
      snap.habitLogs = snap.habitLogs.filter((l) => l.habit_id !== id);
    });
    return { ok: true };
  },

  getHabitLogs: async (date?: string): Promise<HabitLog[]> => {
    const snap = await getLocalSnapshot();
    const list = date ? snap.habitLogs.filter((l) => l.log_date === date) : snap.habitLogs;
    return [...list].sort((a, b) => b.log_date.localeCompare(a.log_date));
  },

  upsertHabitLog: async (payload: {
    habit_id: number;
    log_date: string;
    status: HabitLogStatus;
    actual_time_minutes?: number | null;
    numeric_value?: number | null;
    note?: string;
    skip_reason?: SkipReason | null;
  }): Promise<HabitLog> => {
    let saved!: HabitLog;
    await updateLocalSnapshot((snap) => {
      const idx = snap.habitLogs.findIndex(
        (l) => l.habit_id === payload.habit_id && l.log_date === payload.log_date
      );
      if (idx >= 0) {
        saved = {
          ...snap.habitLogs[idx],
          status: payload.status,
          actual_time_minutes: payload.actual_time_minutes ?? null,
          numeric_value: payload.numeric_value ?? null,
          note: payload.note ?? '',
          skip_reason: payload.skip_reason ?? null
        };
        snap.habitLogs[idx] = saved;
      } else {
        saved = {
          id: allocId(snap),
          habit_id: payload.habit_id,
          log_date: payload.log_date,
          status: payload.status,
          actual_time_minutes: payload.actual_time_minutes ?? null,
          numeric_value: payload.numeric_value ?? null,
          note: payload.note ?? '',
          skip_reason: payload.skip_reason ?? null
        };
        snap.habitLogs.push(saved);
      }
    });
    return saved;
  },

  deleteHabitLog: async (habitId: number, logDate: string): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.habitLogs = snap.habitLogs.filter(
        (l) => !(l.habit_id === habitId && l.log_date === logDate)
      );
    });
    return { ok: true };
  },

  getMeals: async (date?: string): Promise<MealWithFoods[]> => {
    const snap = await getLocalSnapshot();
    const list = date ? snap.meals.filter((m) => m.meal_date === date) : snap.meals;
    return [...list].sort((a, b) => a.consumed_at.localeCompare(b.consumed_at));
  },

  createMealWithFood: async (payload: {
    meal_date: string;
    meal_type: MealType;
    consumed_at: string;
    note: string;
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null };
  }): Promise<MealWithFoods> => {
    let created!: MealWithFoods;
    await updateLocalSnapshot((snap) => {
      const mealId = allocId(snap);
      const foodId = allocId(snap);
      created = {
        id: mealId,
        meal_date: payload.meal_date,
        meal_type: payload.meal_type,
        consumed_at: payload.consumed_at,
        note: payload.note,
        foods: [
          {
            id: foodId,
            meal_id: mealId,
            food_name: payload.food.food_name,
            quantity: payload.food.quantity,
            unit: payload.food.unit,
            estimated_calories: payload.food.estimated_calories,
            calorie_source: payload.food.estimated_calories != null ? 'user_entered_approx' : null
          }
        ]
      };
      snap.meals.push(created);
    });
    return created;
  },

  addFoodToMeal: async (
    mealId: number,
    food: { food_name: string; quantity: number; unit: string; estimated_calories: number | null }
  ) => {
    await updateLocalSnapshot((snap) => {
      const meal = snap.meals.find((m) => m.id === mealId);
      if (meal) {
        meal.foods.push({
          id: allocId(snap),
          meal_id: mealId,
          food_name: food.food_name,
          quantity: food.quantity,
          unit: food.unit,
          estimated_calories: food.estimated_calories,
          calorie_source: food.estimated_calories != null ? 'user_entered_approx' : null
        });
      }
    });
    return { ok: true };
  },

  deleteFood: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      for (const m of snap.meals) {
        m.foods = m.foods.filter((f) => f.id !== id);
      }
    });
    return { ok: true };
  },

  deleteMeal: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.meals = snap.meals.filter((m) => m.id !== id);
    });
    return { ok: true };
  },

  getWater: async (date?: string): Promise<WaterLog[]> => {
    const snap = await getLocalSnapshot();
    const list = date ? snap.waterLogs.filter((w) => w.log_date === date) : snap.waterLogs;
    return [...list].sort((a, b) => b.consumed_at.localeCompare(a.consumed_at));
  },

  addWater: async (log_date: string, amount_ml: number): Promise<WaterLog> => {
    let created!: WaterLog;
    await updateLocalSnapshot((snap) => {
      created = {
        id: allocId(snap),
        log_date,
        amount_ml,
        consumed_at: new Date().toISOString()
      };
      snap.waterLogs.push(created);
    });
    return created;
  },

  deleteWater: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.waterLogs = snap.waterLogs.filter((w) => w.id !== id);
    });
    return { ok: true };
  },

  getWorkouts: async (): Promise<WorkoutSession[]> => {
    const snap = await getLocalSnapshot();
    return [...snap.workouts].sort(
      (a, b) => b.session_date.localeCompare(a.session_date) || b.id - a.id
    );
  },

  createWorkout: async (payload: {
    session_date: string;
    workout_type: WorkoutType;
    title: string;
    duration_minutes: number;
    is_rest_day: boolean;
    is_template: boolean;
    notes: string;
    perceived_effort: number | null;
    exercises: ExerciseEntry[];
  }): Promise<WorkoutSession> => {
    let created!: WorkoutSession;
    await updateLocalSnapshot((snap) => {
      const id = allocId(snap);
      created = {
        ...payload,
        id,
        exercises: payload.exercises.map((ex) => ({
          ...ex,
          id: allocId(snap),
          workout_session_id: id
        }))
      };
      snap.workouts.push(created);
    });
    return created;
  },

  deleteWorkout: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.workouts = snap.workouts.filter((w) => w.id !== id);
    });
    return { ok: true };
  },

  getWeights: async (): Promise<WeightEntry[]> => {
    const snap = await getLocalSnapshot();
    return [...snap.weights].sort(
      (a, b) => b.measured_date.localeCompare(a.measured_date) || b.measured_at.localeCompare(a.measured_at)
    );
  },

  addWeight: async (measured_date: string, weight_kg: number, note: string): Promise<WeightEntry> => {
    let created!: WeightEntry;
    await updateLocalSnapshot((snap) => {
      created = {
        id: allocId(snap),
        measured_date,
        measured_at: new Date().toISOString(),
        weight_kg,
        note
      };
      snap.weights.push(created);
      if (snap.profile) {
        snap.profile.current_weight_kg = weight_kg;
      }
    });
    return created;
  },

  deleteWeight: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.weights = snap.weights.filter((w) => w.id !== id);
    });
    return { ok: true };
  },

  getMeasurements: async (): Promise<BodyMeasurement[]> => {
    const snap = await getLocalSnapshot();
    return [...snap.measurements].sort(
      (a, b) => b.measured_date.localeCompare(a.measured_date) || b.id - a.id
    );
  },

  addMeasurement: async (
    measured_date: string,
    measurement_type: MeasurementType,
    value_cm: number,
    note: string
  ): Promise<BodyMeasurement> => {
    let created!: BodyMeasurement;
    await updateLocalSnapshot((snap) => {
      created = {
        id: allocId(snap),
        measured_date,
        measurement_type,
        value_cm,
        note
      };
      snap.measurements.push(created);
    });
    return created;
  },

  deleteMeasurement: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.measurements = snap.measurements.filter((m) => m.id !== id);
    });
    return { ok: true };
  },

  getSleepLogs: async (): Promise<SleepLog[]> => {
    const snap = await getLocalSnapshot();
    return [...snap.sleepLogs].sort(
      (a, b) => b.sleep_date.localeCompare(a.sleep_date) || b.id - a.id
    );
  },

  addSleepLog: async (payload: Omit<SleepLog, 'id'>): Promise<SleepLog> => {
    let created!: SleepLog;
    await updateLocalSnapshot((snap) => {
      created = { ...payload, id: allocId(snap) };
      snap.sleepLogs.push(created);
    });
    return created;
  },

  deleteSleepLog: async (id: number): Promise<{ ok: boolean }> => {
    await updateLocalSnapshot((snap) => {
      snap.sleepLogs = snap.sleepLogs.filter((s) => s.id !== id);
    });
    return { ok: true };
  },

  getStepsForDate: async (date: string): Promise<StepLog | null> => {
    const snap = await getLocalSnapshot();
    return snap.stepLogs.find((s) => s.log_date === date) ?? null;
  },

  upsertSteps: async (payload: {
    log_date: string;
    steps: number;
    goal_steps?: number;
    source: 'sensor' | 'motion' | 'manual';
  }): Promise<StepLog> => {
    let saved!: StepLog;
    await updateLocalSnapshot((snap) => {
      const idx = snap.stepLogs.findIndex((s) => s.log_date === payload.log_date);
      if (idx >= 0) {
        saved = {
          ...snap.stepLogs[idx],
          steps: payload.steps,
          goal_steps: payload.goal_steps ?? snap.stepLogs[idx].goal_steps,
          source: payload.source
        };
        snap.stepLogs[idx] = saved;
      } else {
        saved = {
          id: allocId(snap),
          log_date: payload.log_date,
          steps: payload.steps,
          goal_steps: payload.goal_steps ?? 10000,
          source: payload.source
        };
        snap.stepLogs.push(saved);
      }
    });
    return saved;
  },

  exportAll: async (): Promise<Record<string, unknown>> => {
    const snap = await getLocalSnapshot();
    return {
      app: 'DailyFit',
      storage: 'local-first',
      exportedAt: new Date().toISOString(),
      ...snap
    };
  },

  deleteAllData: async (): Promise<{ ok: boolean }> => {
    await resetLocalSnapshot();
    return { ok: true };
  }
};
