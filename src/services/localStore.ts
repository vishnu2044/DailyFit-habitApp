import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type {
  BodyMeasurement,
  Habit,
  HabitLog,
  MealWithFoods,
  SleepLog,
  StepLog,
  UserProfile,
  WaterLog,
  WeightEntry,
  WorkoutSession
} from '../types/models';

export interface LocalSnapshot {
  profile: UserProfile | null;
  habits: Habit[];
  habitLogs: HabitLog[];
  meals: MealWithFoods[];
  waterLogs: WaterLog[];
  workouts: WorkoutSession[];
  weights: WeightEntry[];
  measurements: BodyMeasurement[];
  sleepLogs: SleepLog[];
  stepLogs: StepLog[];
  nextId: number;
}

const DEFAULT_SNAPSHOT: LocalSnapshot = {
  profile: null,
  habits: [],
  habitLogs: [],
  meals: [],
  waterLogs: [],
  workouts: [],
  weights: [],
  measurements: [],
  sleepLogs: [],
  stepLogs: [],
  nextId: 100
};

const SEEDED_TEMPLATES: WorkoutSession[] = [
  {
    id: 1,
    session_date: '2026-12-01',
    workout_type: 'Strength',
    title: 'Day 1 – Upper Body (Shoulder, Chest, Triceps)',
    duration_minutes: 50,
    is_rest_day: false,
    is_template: true,
    notes: '2 exercises each for Shoulder, Chest, and Triceps',
    perceived_effort: null,
    exercises: [
      { exercise_name: 'Dumbbell Shoulder Press', sets: 3, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Lateral Raises', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Chest Press / Push-ups', sets: 3, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Incline Dumbbell Press', sets: 3, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Tricep Dips', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Overhead Tricep Extension', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null }
    ]
  },
  {
    id: 2,
    session_date: '2026-12-01',
    workout_type: 'Strength',
    title: 'Day 2 – Leg Day (4 Workouts)',
    duration_minutes: 45,
    is_rest_day: false,
    is_template: true,
    notes: '4 lower-body exercises',
    perceived_effort: null,
    exercises: [
      { exercise_name: 'Squats', sets: 4, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Lunges / Romanian Deadlift', sets: 3, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Leg Press / Step-ups', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Standing Calf Raises', sets: 3, reps: 15, weight_kg: null, duration_seconds: null, distance_meters: null }
    ]
  },
  {
    id: 3,
    session_date: '2026-12-01',
    workout_type: 'Strength',
    title: 'Day 3 – Upper Body (Back & Biceps)',
    duration_minutes: 50,
    is_rest_day: false,
    is_template: true,
    notes: '3 exercises each for Back and Biceps',
    perceived_effort: null,
    exercises: [
      { exercise_name: 'Pull-ups / Lat Pulldown', sets: 3, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Single-Arm Dumbbell Row', sets: 3, reps: 10, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Seated / Bent-Over Row', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Dumbbell Bicep Curls', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Hammer Curls', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null },
      { exercise_name: 'Concentration / Preacher Curls', sets: 3, reps: 12, weight_kg: null, duration_seconds: null, distance_meters: null }
    ]
  }
];

const IDB_NAME = 'dailyfit_idb';
const IDB_STORE = 'kv';
const LEGACY_SNAPSHOT_KEY = 'snapshot';

let sqliteDb: SQLiteDBConnection | null = null;
let activeUsername: string | null = null;
let cachedSnapshot: LocalSnapshot | null = null;
const memoryFallback = new Map<string, string>();

function normalizeUserKey(username: string): string {
  return username.trim().toLowerCase();
}

export function getSnapshotStorageKey(username: string): string {
  return `snapshot_${normalizeUserKey(username)}`;
}

export function setActiveStorageUser(username: string | null): void {
  const next = username ? normalizeUserKey(username) : null;
  if (activeUsername !== next) {
    activeUsername = next;
    cachedSnapshot = null;
  }
}

export function getActiveStorageUser(): string | null {
  return activeUsername;
}

export function clearSnapshotCache(): void {
  cachedSnapshot = null;
}

async function openSqlite(): Promise<SQLiteDBConnection> {
  if (sqliteDb) return sqliteDb;
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const ret = await sqlite.checkConnectionsConsistency();
  const isConn = (await sqlite.isConnection('dailyfit_local', false)).result;
  const db = ret.result && isConn
    ? await sqlite.retrieveConnection('dailyfit_local', false)
    : await sqlite.createConnection('dailyfit_local', false, 'no-encryption', 1, false);
  await db.open();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS dailyfit_store (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
  sqliteDb = db;
  return db;
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function readKv<T>(key: string): Promise<T | null> {
  if (Capacitor.isNativePlatform()) {
    const db = await openSqlite();
    const res = await db.query('SELECT value FROM dailyfit_store WHERE key = ?', [key]);
    const raw = res.values?.[0]?.value as string | undefined;
    return raw ? (JSON.parse(raw) as T) : null;
  }

  try {
    const db = await openIndexedDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = memoryFallback.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }
}

export async function writeKv<T>(key: string, value: T): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const db = await openSqlite();
    await db.run(
      'INSERT OR REPLACE INTO dailyfit_store (key, value) VALUES (?, ?)',
      [key, JSON.stringify(value)]
    );
    return;
  }

  try {
    const db = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    memoryFallback.set(key, JSON.stringify(value));
  }
}

export async function deleteKv(key: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const db = await openSqlite();
    await db.run('DELETE FROM dailyfit_store WHERE key = ?', [key]);
    return;
  }

  try {
    const db = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    memoryFallback.delete(key);
  }
}

export async function readLegacySnapshot(): Promise<LocalSnapshot | null> {
  return readKv<LocalSnapshot>(LEGACY_SNAPSHOT_KEY);
}

export async function deleteLegacySnapshot(): Promise<void> {
  await deleteKv(LEGACY_SNAPSHOT_KEY);
}

export async function readUserSnapshot(username: string): Promise<LocalSnapshot | null> {
  return readKv<LocalSnapshot>(getSnapshotStorageKey(username));
}

export async function writeUserSnapshot(username: string, snap: LocalSnapshot): Promise<void> {
  await writeKv(getSnapshotStorageKey(username), snap);
}

export async function deleteUserSnapshot(username: string): Promise<void> {
  await deleteKv(getSnapshotStorageKey(username));
}

export function createFreshSnapshot(): LocalSnapshot {
  return {
    ...DEFAULT_SNAPSHOT,
    workouts: structuredClone(SEEDED_TEMPLATES)
  };
}

async function readRaw(): Promise<LocalSnapshot | null> {
  if (!activeUsername) return null;
  return readUserSnapshot(activeUsername);
}

async function writeRaw(snap: LocalSnapshot): Promise<void> {
  if (!activeUsername) {
    throw new Error('No authenticated user session');
  }
  cachedSnapshot = snap;
  await writeUserSnapshot(activeUsername, snap);
}

export async function tryImportFromCloud(baseUrl: string): Promise<LocalSnapshot | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const [pRes, hRes, lRes, mRes, wRes, wkRes, wtRes, bmRes, slRes, stRes] = await Promise.all([
      fetch(`${baseUrl}/profile`, { signal: controller.signal }),
      fetch(`${baseUrl}/habits`, { signal: controller.signal }),
      fetch(`${baseUrl}/habit-logs`, { signal: controller.signal }),
      fetch(`${baseUrl}/meals`, { signal: controller.signal }),
      fetch(`${baseUrl}/water`, { signal: controller.signal }),
      fetch(`${baseUrl}/workouts`, { signal: controller.signal }),
      fetch(`${baseUrl}/weights`, { signal: controller.signal }),
      fetch(`${baseUrl}/measurements`, { signal: controller.signal }),
      fetch(`${baseUrl}/sleep`, { signal: controller.signal }),
      fetch(`${baseUrl}/steps`, { signal: controller.signal })
    ]);
    if (!pRes.ok) return null;
    const profile = (await pRes.json()) as UserProfile | null;
    if (!profile) return null;

    const workouts = ((await wkRes.json()) as WorkoutSession[]) ?? [];
    const snap: LocalSnapshot = {
      profile,
      habits: ((await hRes.json()) as Habit[]) ?? [],
      habitLogs: ((await lRes.json()) as HabitLog[]) ?? [],
      meals: ((await mRes.json()) as MealWithFoods[]) ?? [],
      waterLogs: ((await wRes.json()) as WaterLog[]) ?? [],
      workouts: workouts.length > 0 ? workouts : SEEDED_TEMPLATES,
      weights: ((await wtRes.json()) as WeightEntry[]) ?? [],
      measurements: ((await bmRes.json()) as BodyMeasurement[]) ?? [],
      sleepLogs: ((await slRes.json()) as SleepLog[]) ?? [],
      stepLogs: ((await stRes.json()) as StepLog[]) ?? [],
      nextId: 500
    };
    return snap;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getLocalSnapshot(): Promise<LocalSnapshot> {
  if (!activeUsername) {
    throw new Error('No authenticated user session');
  }
  if (cachedSnapshot) return cachedSnapshot;
  let snap = await readRaw();
  if (!snap) {
    snap = createFreshSnapshot();
    await writeRaw(snap);
  }
  cachedSnapshot = snap;
  return snap;
}

export async function updateLocalSnapshot(
  mutator: (snap: LocalSnapshot) => LocalSnapshot | void
): Promise<LocalSnapshot> {
  const current = await getLocalSnapshot();
  const draft: LocalSnapshot = structuredClone(current);
  const result = mutator(draft) ?? draft;
  await writeRaw(result);
  return result;
}

export async function resetLocalSnapshot(): Promise<void> {
  const fresh = createFreshSnapshot();
  await writeRaw(fresh);
}

export function allocId(snap: LocalSnapshot): number {
  const id = snap.nextId;
  snap.nextId += 1;
  return id;
}
