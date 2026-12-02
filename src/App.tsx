import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { CheckCircle2, Dumbbell, Home, LineChart, Utensils } from 'lucide-react';
import { api } from './services/api';
import { authService, type PublicUser } from './services/auth';
import { getSplitDayForDate, isRotatingWorkoutHabit, todayIsoDate } from './utils/calculations';
import { syncHabitNotifications, syncNativeReminders } from './utils/notifications';
import { startStepSensor } from './utils/stepSensor';
import type {
  BodyMeasurement,
  Habit,
  HabitLog,
  MealType,
  MealWithFoods,
  SleepLog,
  StepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
  WorkoutSession
} from './types/models';
import { AppHeader } from './components/AppHeader';
import { AuthScreen } from './screens/AuthScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { TodayScreen } from './screens/TodayScreen';
import { HabitsScreen } from './screens/HabitsScreen';
import { FoodScreen } from './screens/FoodScreen';
import { WorkoutScreen } from './screens/WorkoutScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';

type Tab = 'today' | 'habits' | 'food' | 'workout' | 'progress' | 'settings';

const TAB_TITLES: Record<Tab, string> = {
  today: 'Today',
  habits: 'Habits',
  food: 'Food',
  workout: 'Activity',
  progress: 'Progress',
  settings: 'Profile Settings'
};

function detectMealTypeFromHabit(habit: Habit): MealType | null {
  const n = habit.name.toLowerCase();
  if (n.includes('breakfast')) return 'Breakfast';
  if (n.includes('lunch')) return 'Lunch';
  if (n.includes('dinner')) return 'Dinner';
  if (n.includes('snack')) return 'Evening snack';
  return null;
}

function detectWaterMlFromHabit(habit: Habit, numericVal?: number | null): number | null {
  const n = habit.name.toLowerCase();
  if (habit.target_unit?.toLowerCase() === 'ml') {
    return Math.round(numericVal ?? habit.target_value ?? 250);
  }
  const match = n.match(/(\d+)\s*ml/);
  if (n.includes('water') && match) {
    return Number(match[1]);
  }
  return null;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('today');
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [allHabitLogs, setAllHabitLogs] = useState<HabitLog[]>([]);
  const [meals, setMeals] = useState<MealWithFoods[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [stepLog, setStepLog] = useState<StepLog>({
    log_date: todayIsoDate(),
    steps: 0,
    goal_steps: 10000,
    source: 'manual'
  });

  const [sensorActive, setSensorActive] = useState(false);
  const [sensorMessage, setSensorMessage] = useState('');
  const stopSensorRef = useRef<(() => Promise<void>) | null>(null);
  const stepsRef = useRef(0);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [exitToast, setExitToast] = useState(false);
  const lastBackPressRef = useRef(0);

  const loadAll = useCallback(async (dateStr: string) => {
    try {
      const [p, h, logs, m, w, wk, wt, meas, slp, stp] = await Promise.all([
        api.getProfile(),
        api.getHabits(),
        api.getHabitLogs(),
        api.getMeals(dateStr),
        api.getWater(dateStr),
        api.getWorkouts(),
        api.getWeights(),
        api.getMeasurements(),
        api.getSleepLogs(),
        api.getStepsForDate(dateStr)
      ]);
      setProfile(p);
      setHabits(h);
      setAllHabitLogs(logs);
      setMeals(m);
      setWaterLogs(w);
      setWorkouts(wk);
      setWeights(wt);
      setMeasurements(meas);
      setSleepLogs(slp);
      const resolvedStep: StepLog = stp ?? { log_date: dateStr, steps: 0, goal_steps: 10000, source: 'manual' };
      setStepLog(resolvedStep);
      stepsRef.current = resolvedStep.steps;
      setError('');
      syncHabitNotifications(h).catch(() => {});
      if (p?.reminders_json) {
        syncNativeReminders({
          wakeEnabled: Boolean(p.reminders_json.wakeEnabled),
          wakeMinutes: p.reminders_json.wakeMinutes ?? 7 * 60,
          mealEnabled: Boolean(p.reminders_json.mealEnabled),
          waterEnabled: Boolean(p.reminders_json.waterEnabled),
          workoutEnabled: Boolean(p.reminders_json.workoutEnabled),
          workoutMinutes: p.reminders_json.workoutMinutes ?? 8 * 60,
          sleepEnabled: Boolean(p.reminders_json.sleepEnabled),
          sleepMinutes: p.reminders_json.sleepMinutes ?? 23 * 60 + 30
        }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to DailyFit API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    authService
      .init()
      .then((user) => {
        if (!active) return;
        setCurrentUser(user);
        setAuthReady(true);
        if (!user) setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to initialize storage');
        setAuthReady(true);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser) return;
    loadAll(selectedDate);
  }, [authReady, currentUser, loadAll, selectedDate]);

  useEffect(() => {
    return () => {
      stopSensorRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = CapApp.addListener('backButton', () => {
      if (voiceOpen) {
        setVoiceOpen(false);
        return;
      }
      if (tab !== 'today') {
        setTab('today');
        return;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        setExitToast(true);
        setTimeout(() => setExitToast(false), 2000);
      }
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, [tab, voiceOpen]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !currentUser) return;
    const resumeHandle = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        loadAll(selectedDate);
      }
    });
    return () => {
      resumeHandle.then((h) => h.remove());
    };
  }, [currentUser, loadAll, selectedDate]);

  const handleLogin = async (username: string, password: string) => {
    const user = await authService.login(username, password);
    setLoading(true);
    setTab('today');
    setCurrentUser(user);
    return user;
  };

  const handleSignup = async (input: {
    username: string;
    displayName: string;
    email?: string;
    password: string;
  }) => {
    const user = await authService.signup(input);
    setLoading(true);
    setTab('today');
    setCurrentUser(user);
    return user;
  };

  const handleLogout = async () => {
    if (sensorActive) {
      await stopSensorRef.current?.();
      stopSensorRef.current = null;
      setSensorActive(false);
    }
    await authService.logout();
    setCurrentUser(null);
    setProfile(null);
    setHabits([]);
    setAllHabitLogs([]);
    setMeals([]);
    setWaterLogs([]);
    setWorkouts([]);
    setWeights([]);
    setMeasurements([]);
    setSleepLogs([]);
    setStepLog({ log_date: todayIsoDate(), steps: 0, goal_steps: 10000, source: 'manual' });
    setTab('today');
    setLoading(false);
  };

  const handleUpdateSteps = async (nextSteps: number, source: 'sensor' | 'motion' | 'manual') => {
    stepsRef.current = nextSteps;
    setStepLog((prev) => ({ ...prev, steps: nextSteps, source }));
    const saved = await api.upsertSteps({
      log_date: selectedDate,
      steps: nextSteps,
      goal_steps: stepLog.goal_steps,
      source
    });
    setStepLog(saved);
  };

  const handleToggleSensor = async () => {
    if (sensorActive) {
      await stopSensorRef.current?.();
      stopSensorRef.current = null;
      setSensorActive(false);
      setSensorMessage('Step sensor paused.');
      return;
    }
    const res = await startStepSensor((delta, src) => {
      const updated = stepsRef.current + delta;
      stepsRef.current = updated;
      setStepLog((prev) => ({ ...prev, steps: updated, source: src }));
      // Persist every 5 steps (or immediately for native batches) to avoid spamming API
      if (src === 'sensor' || updated % 5 === 0) {
        api.upsertSteps({ log_date: selectedDate, steps: updated, source: src }).catch(() => {});
      }
    });
    setSensorActive(res.active);
    setSensorMessage(res.message);
    stopSensorRef.current = res.stop;
  };

  if (loading || !authReady) {
    return (
      <div className="app-shell">
        <div className="page">
          <div className="card">
            <h2>Loading DailyFit...</h2>
            <p className="muted">Opening local storage...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen onLogin={handleLogin} onSignup={handleSignup} />;
  }

  if (error && !profile) {
    return (
      <div className="app-shell">
        <div className="page">
          <div className="card">
            <h2>Storage Error</h2>
            <p className="muted">{error}</p>
            <button className="btn btn-primary" onClick={() => loadAll(selectedDate)}>Retry</button>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <OnboardingScreen
        initialDisplayName={currentUser.displayName}
        onComplete={async (p, initialWeightKg) => {
          const saved = await api.saveProfile(p);
          await api.addWeight(todayIsoDate(), initialWeightKg, 'Starting weight');
          setProfile(saved);
          await loadAll(selectedDate);
        }}
      />
    );
  }

  const dateHabitLogs = allHabitLogs.filter((l) => l.log_date === selectedDate);

  return (
    <div className="app-shell">
      <AppHeader
        title={TAB_TITLES[tab]}
        userName={profile.display_name}
        showBack={tab === 'settings'}
        onBack={() => setTab('today')}
        onVoiceClick={() => setVoiceOpen(true)}
        onProfileClick={() => setTab('settings')}
      />

      <main className="scroll-area">
      {tab === 'today' && (
        <TodayScreen
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          profile={profile}
          habits={habits.filter((h) => !h.is_archived)}
          habitLogs={dateHabitLogs}
          allHabitLogs={allHabitLogs}
          meals={meals}
          waterLogs={waterLogs}
          workouts={workouts}
          latestWeight={weights[0]}
          stepLog={stepLog}
          sensorActive={sensorActive}
          sensorMessage={sensorMessage}
          onToggleSensor={handleToggleSensor}
          onUpdateSteps={handleUpdateSteps}
          onCompleteHabit={async (habitId, actualMin, numericVal, note) => {
            await api.upsertHabitLog({
              habit_id: habitId,
              log_date: selectedDate,
              status: 'completed',
              actual_time_minutes: actualMin,
              numeric_value: numericVal,
              note
            });
            const targetHabit = habits.find((h) => h.id === habitId);
            if (targetHabit) {
              // 1. Sync 3-Day Workout Split -> Activity
              if (isRotatingWorkoutHabit(targetHabit)) {
                const alreadyLogged = workouts.some(
                  (w) => !w.is_template && !w.is_rest_day && w.session_date === selectedDate
                );
                if (!alreadyLogged) {
                  const split = getSplitDayForDate(habitId, allHabitLogs, workouts, selectedDate);
                  await api.createWorkout({
                    session_date: selectedDate,
                    workout_type: 'Strength',
                    title: split.title,
                    duration_minutes: split.durationMinutes,
                    is_rest_day: false,
                    is_template: false,
                    notes: split.subtitle,
                    perceived_effort: null,
                    exercises: split.exercises.map((ex) => ({
                      exercise_name: ex.exercise_name,
                      sets: ex.sets,
                      reps: ex.reps,
                      weight_kg: null,
                      duration_seconds: null,
                      distance_meters: null
                    }))
                  });
                  setWorkouts(await api.getWorkouts());
                }
              }

              // 2. Sync Water Habit -> Daily Hydration
              const waterMl = detectWaterMlFromHabit(targetHabit, numericVal);
              if (waterMl && waterMl > 0) {
                await api.addWater(selectedDate, waterMl);
                setWaterLogs(await api.getWater(selectedDate));
              }

              // 3. Sync Meal Habit -> Food Section
              const mealType = detectMealTypeFromHabit(targetHabit);
              if (mealType && !meals.some((m) => m.meal_type === mealType)) {
                const mins = actualMin ?? new Date().getHours() * 60 + new Date().getMinutes();
                const hh = String(Math.floor(mins / 60)).padStart(2, '0');
                const mm = String(mins % 60).padStart(2, '0');
                const consumedIso = new Date(`${selectedDate}T${hh}:${mm}:00`).toISOString();
                await api.createMealWithFood({
                  meal_date: selectedDate,
                  meal_type: mealType,
                  consumed_at: consumedIso,
                  note: 'Logged from habit',
                  food: {
                    food_name: targetHabit.name,
                    quantity: 1,
                    unit: 'meal',
                    estimated_calories: null
                  }
                });
                setMeals(await api.getMeals(selectedDate));
              }
            }
            setAllHabitLogs(await api.getHabitLogs());
          }}
          onIncrementHabitQuantity={async (habit, existingLog, delta, actualMin) => {
            const nextVal = (existingLog?.numeric_value ?? 0) + delta;
            const target = habit.target_value ?? 1;
            await api.upsertHabitLog({
              habit_id: habit.id,
              log_date: selectedDate,
              status: nextVal >= target ? 'completed' : 'not_recorded',
              actual_time_minutes: actualMin,
              numeric_value: nextVal,
              note: existingLog?.note ?? ''
            });
            if (habit.target_unit?.toLowerCase() === 'ml' && delta > 0) {
              await api.addWater(selectedDate, delta);
              setWaterLogs(await api.getWater(selectedDate));
            }
            setAllHabitLogs(await api.getHabitLogs());
          }}
          onSkipHabit={async (habitId, reason, note) => {
            await api.upsertHabitLog({
              habit_id: habitId,
              log_date: selectedDate,
              status: 'skipped',
              skip_reason: reason,
              note
            });
            const targetHabit = habits.find((h) => h.id === habitId);
            if (targetHabit) {
              if (isRotatingWorkoutHabit(targetHabit)) {
                const daySplitWorkouts = workouts.filter(
                  (w) => !w.is_template && !w.is_rest_day && w.session_date === selectedDate && w.title.startsWith('Day ')
                );
                for (const dw of daySplitWorkouts) {
                  await api.deleteWorkout(dw.id);
                }
                if (daySplitWorkouts.length > 0) setWorkouts(await api.getWorkouts());
              }
              const mealType = detectMealTypeFromHabit(targetHabit);
              if (mealType) {
                const autoMeals = meals.filter((m) => m.meal_type === mealType && m.note === 'Logged from habit');
                for (const am of autoMeals) await api.deleteMeal(am.id);
                if (autoMeals.length > 0) setMeals(await api.getMeals(selectedDate));
              }
            }
            setAllHabitLogs(await api.getHabitLogs());
          }}
          onClearHabitLog={async (habitId) => {
            await api.deleteHabitLog(habitId, selectedDate);
            const targetHabit = habits.find((h) => h.id === habitId);
            if (targetHabit) {
              if (isRotatingWorkoutHabit(targetHabit)) {
                const daySplitWorkouts = workouts.filter(
                  (w) => !w.is_template && !w.is_rest_day && w.session_date === selectedDate && w.title.startsWith('Day ')
                );
                for (const dw of daySplitWorkouts) {
                  await api.deleteWorkout(dw.id);
                }
                if (daySplitWorkouts.length > 0) setWorkouts(await api.getWorkouts());
              }
              const waterMl = detectWaterMlFromHabit(targetHabit, null);
              if (waterMl) {
                const matchWater = waterLogs.find((w) => w.amount_ml === waterMl);
                if (matchWater) {
                  await api.deleteWater(matchWater.id);
                  setWaterLogs(await api.getWater(selectedDate));
                }
              }
              const mealType = detectMealTypeFromHabit(targetHabit);
              if (mealType) {
                const autoMeals = meals.filter((m) => m.meal_type === mealType && m.note === 'Logged from habit');
                for (const am of autoMeals) await api.deleteMeal(am.id);
                if (autoMeals.length > 0) setMeals(await api.getMeals(selectedDate));
              }
            }
            setAllHabitLogs(await api.getHabitLogs());
          }}
          onQuickWater={async (ml) => {
            await api.addWater(selectedDate, ml);
            setWaterLogs(await api.getWater(selectedDate));
          }}
          onQuickWeight={async (kg, note) => {
            await api.addWeight(selectedDate, kg, note);
            await loadAll(selectedDate);
          }}
          onOpenVoice={() => setVoiceOpen(true)}
          onNavigate={(next) => setTab(next)}
        />
      )}

      {tab === 'habits' && (
        <HabitsScreen
          habits={habits}
          allLogs={allHabitLogs}
          workouts={workouts}
          timeFormat={profile.preferred_time_format}
          onCreateHabit={async (h) => {
            await api.createHabit(h);
            const updated = await api.getHabits();
            setHabits(updated);
            syncHabitNotifications(updated).catch(() => {});
          }}
          onUpdateHabit={async (id, h) => {
            await api.updateHabit(id, h);
            const updated = await api.getHabits();
            setHabits(updated);
            syncHabitNotifications(updated).catch(() => {});
          }}
          onDeleteHabit={async (id) => {
            await api.deleteHabit(id);
            const updated = await api.getHabits();
            setHabits(updated);
            syncHabitNotifications(updated).catch(() => {});
          }}
        />
      )}

      {tab === 'food' && (
        <FoodScreen
          selectedDate={selectedDate}
          timeFormat={profile.preferred_time_format}
          waterTargetMl={profile.water_target_ml}
          waterLogs={waterLogs}
          meals={meals}
          onAddWater={async (ml) => {
            await api.addWater(selectedDate, ml);
            setWaterLogs(await api.getWater(selectedDate));
          }}
          onDeleteWater={async (id) => {
            await api.deleteWater(id);
            setWaterLogs(await api.getWater(selectedDate));
          }}
          onSetWaterTarget={async (ml) => {
            const saved = await api.saveProfile({ ...profile, water_target_ml: ml });
            setProfile(saved);
          }}
          onAddMealFood={async (mealType, consumedAtIso, note, food) => {
            await api.createMealWithFood({
              meal_date: selectedDate,
              meal_type: mealType,
              consumed_at: consumedAtIso,
              note,
              food
            });
            setMeals(await api.getMeals(selectedDate));
          }}
          onAddFoodToMeal={async (mealId, food) => {
            await api.addFoodToMeal(mealId, food);
            setMeals(await api.getMeals(selectedDate));
          }}
          onDeleteFood={async (id) => {
            await api.deleteFood(id);
            setMeals(await api.getMeals(selectedDate));
          }}
          onDeleteMeal={async (id) => {
            await api.deleteMeal(id);
            setMeals(await api.getMeals(selectedDate));
          }}
          onOpenVoice={() => setVoiceOpen(true)}
        />
      )}

      {tab === 'workout' && (
        <WorkoutScreen
          selectedDate={selectedDate}
          timeFormat={profile.preferred_time_format}
          workouts={workouts}
          habits={habits}
          allHabitLogs={allHabitLogs}
          sleepLogs={sleepLogs}
          onSaveWorkout={async (w) => {
            await api.createWorkout(w);
            setWorkouts(await api.getWorkouts());
          }}
          onCompleteSplitForDate={async () => {
            const rotHabit = habits.find((h) => isRotatingWorkoutHabit(h) && h.is_active && !h.is_archived);
            const split = getSplitDayForDate(rotHabit?.id ?? null, allHabitLogs, workouts, selectedDate);
            await api.createWorkout({
              session_date: selectedDate,
              workout_type: 'Strength',
              title: split.title,
              duration_minutes: split.durationMinutes,
              is_rest_day: false,
              is_template: false,
              notes: split.subtitle,
              perceived_effort: null,
              exercises: split.exercises.map((ex) => ({
                exercise_name: ex.exercise_name,
                sets: ex.sets,
                reps: ex.reps,
                weight_kg: null,
                duration_seconds: null,
                distance_meters: null
              }))
            });
            if (rotHabit) {
              const now = new Date();
              await api.upsertHabitLog({
                habit_id: rotHabit.id,
                log_date: selectedDate,
                status: 'completed',
                actual_time_minutes: now.getHours() * 60 + now.getMinutes(),
                note: split.title
              });
              setAllHabitLogs(await api.getHabitLogs());
            }
            setWorkouts(await api.getWorkouts());
          }}
          onDeleteWorkout={async (id) => {
            const deleted = workouts.find((w) => w.id === id);
            await api.deleteWorkout(id);
            if (deleted && !deleted.is_template && !deleted.is_rest_day) {
              const rotHabit = habits.find((h) => isRotatingWorkoutHabit(h) && !h.is_archived);
              if (rotHabit) {
                await api.deleteHabitLog(rotHabit.id, deleted.session_date);
                setAllHabitLogs(await api.getHabitLogs());
              }
            }
            setWorkouts(await api.getWorkouts());
          }}
          onAddSleep={async (s) => {
            await api.addSleepLog(s);
            setSleepLogs(await api.getSleepLogs());
          }}
          onDeleteSleep={async (id) => {
            await api.deleteSleepLog(id);
            setSleepLogs(await api.getSleepLogs());
          }}
        />
      )}

      {tab === 'progress' && (
        <ProgressScreen
          profile={profile}
          weightEntries={weights}
          measurements={measurements}
          onAddWeight={async (kg, note) => {
            await api.addWeight(todayIsoDate(), kg, note);
            await loadAll(selectedDate);
          }}
          onDeleteWeight={async (id) => {
            await api.deleteWeight(id);
            setWeights(await api.getWeights());
          }}
          onAddMeasurement={async (t, cm, note) => {
            await api.addMeasurement(todayIsoDate(), t, cm, note);
            setMeasurements(await api.getMeasurements());
          }}
          onDeleteMeasurement={async (id) => {
            await api.deleteMeasurement(id);
            setMeasurements(await api.getMeasurements());
          }}
        />
      )}

      {tab === 'settings' && (
        <SettingsScreen
          profile={profile}
          currentUser={currentUser}
          onSaveProfile={async (p) => {
            setProfile(await api.saveProfile(p));
          }}
          onUpdateAccount={async (updates) => {
            const updated = await authService.updateAccountDetails(currentUser.username, updates);
            setCurrentUser(updated);
            setProfile(await api.getProfile());
          }}
          onChangePassword={async (curPwd, newPwd) => {
            await authService.changePassword(currentUser.username, curPwd, newPwd);
          }}
          onLogout={handleLogout}
          onExportJson={api.exportAll}
          onDeleteAll={async () => {
            await api.deleteAllData();
            setProfile(null);
            setTab('today');
          }}
        />
      )}
      </main>

      {exitToast && (
        <div className="toast-pill">Press back again to exit</div>
      )}

      {tab !== 'settings' && (
        <nav className="bottom-nav">
          {(
            [
              ['today', 'Today', Home],
              ['habits', 'Habits', CheckCircle2],
              ['food', 'Food', Utensils],
              ['workout', 'Activity', Dumbbell],
              ['progress', 'Progress', LineChart]
            ] as const
          ).map(([id, label, IconComp]) => (
            <button
              key={id}
              className={`nav-item ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              <IconComp size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}

      {voiceOpen && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Voice Journal (Phase 2)</h2>
            <p className="muted">
              Voice recording, live transcription, and structured record confirmation will be added in Phase 2.
              In Phase 1, you can log habits, steps, meals, water, workouts, and weight manually.
            </p>
            <button className="btn btn-primary" onClick={() => setVoiceOpen(false)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}
