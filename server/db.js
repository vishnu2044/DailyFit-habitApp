import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 20000,
  connectionTimeoutMillis: 15000,
  keepAlive: true
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error (reconnecting on next query):', err.message);
});

export async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY DEFAULT 1,
      display_name TEXT NOT NULL DEFAULT '',
      age INTEGER,
      height_cm DOUBLE PRECISION NOT NULL DEFAULT 170,
      starting_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 75,
      current_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 75,
      target_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 70,
      preferred_weight_unit TEXT NOT NULL DEFAULT 'kg',
      preferred_time_format TEXT NOT NULL DEFAULT '12h',
      preferred_language TEXT NOT NULL DEFAULT 'en',
      water_target_ml INTEGER NOT NULL DEFAULT 2500,
      reminders_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS habits (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Routine',
      tracking_type TEXT NOT NULL DEFAULT 'yes_no',
      target_value DOUBLE PRECISION,
      target_unit TEXT NOT NULL DEFAULT '',
      planned_time_minutes INTEGER,
      repeat_days_mask INTEGER NOT NULL DEFAULT 127,
      schedule_type TEXT NOT NULL DEFAULT 'fixed',
      weekly_target_days INTEGER NOT NULL DEFAULT 7,
      reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      reminder_time_minutes INTEGER,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      is_archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE habits ADD COLUMN IF NOT EXISTS schedule_type TEXT NOT NULL DEFAULT 'fixed';
    ALTER TABLE habits ADD COLUMN IF NOT EXISTS weekly_target_days INTEGER NOT NULL DEFAULT 7;

    CREATE TABLE IF NOT EXISTS habit_logs (
      id SERIAL PRIMARY KEY,
      habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
      log_date DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_recorded',
      actual_time_minutes INTEGER,
      numeric_value DOUBLE PRECISION,
      note TEXT NOT NULL DEFAULT '',
      skip_reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (habit_id, log_date)
    );

    CREATE TABLE IF NOT EXISTS meals (
      id SERIAL PRIMARY KEY,
      meal_date DATE NOT NULL,
      meal_type TEXT NOT NULL,
      consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS food_entries (
      id SERIAL PRIMARY KEY,
      meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
      food_name TEXT NOT NULL,
      quantity DOUBLE PRECISION NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'serving',
      estimated_calories INTEGER,
      calorie_source TEXT,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS water_logs (
      id SERIAL PRIMARY KEY,
      log_date DATE NOT NULL,
      amount_ml INTEGER NOT NULL,
      consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS workout_sessions (
      id SERIAL PRIMARY KEY,
      session_date DATE NOT NULL,
      workout_type TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      duration_minutes INTEGER NOT NULL DEFAULT 0,
      is_rest_day BOOLEAN NOT NULL DEFAULT FALSE,
      is_template BOOLEAN NOT NULL DEFAULT FALSE,
      notes TEXT NOT NULL DEFAULT '',
      perceived_effort INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS exercise_entries (
      id SERIAL PRIMARY KEY,
      workout_session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
      exercise_name TEXT NOT NULL,
      sets INTEGER,
      reps INTEGER,
      weight_kg DOUBLE PRECISION,
      duration_seconds INTEGER,
      distance_meters INTEGER
    );

    CREATE TABLE IF NOT EXISTS weight_entries (
      id SERIAL PRIMARY KEY,
      measured_date DATE NOT NULL,
      measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      weight_kg DOUBLE PRECISION NOT NULL,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS body_measurements (
      id SERIAL PRIMARY KEY,
      measured_date DATE NOT NULL,
      measurement_type TEXT NOT NULL,
      value_cm DOUBLE PRECISION NOT NULL,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS sleep_logs (
      id SERIAL PRIMARY KEY,
      sleep_date DATE NOT NULL,
      bed_time_minutes INTEGER NOT NULL,
      wake_time_minutes INTEGER NOT NULL,
      duration_minutes INTEGER NOT NULL,
      sleep_quality INTEGER,
      energy_level INTEGER,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS step_logs (
      id SERIAL PRIMARY KEY,
      log_date DATE NOT NULL UNIQUE,
      steps INTEGER NOT NULL DEFAULT 0,
      goal_steps INTEGER NOT NULL DEFAULT 10000,
      source TEXT NOT NULL DEFAULT 'manual',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Migrate legacy separate Day 1 / Day 2 / Day 3 workout habits into one rotating split habit
  const legacySplit = await pool.query(
    "SELECT id FROM habits WHERE is_archived = FALSE AND (name LIKE 'Day 1 – Upper Body%' OR name LIKE 'Day 2 – Leg Day%' OR name LIKE 'Day 3 – Upper Body%') ORDER BY id ASC"
  );
  if (legacySplit.rows.length > 0) {
    const existingRot = await pool.query(
      "SELECT id FROM habits WHERE is_archived = FALSE AND schedule_type = 'rotating_split' LIMIT 1"
    );
    let targetRotId = existingRot.rows[0]?.id;
    if (!targetRotId) {
      const ins = await pool.query(
        `INSERT INTO habits (
          name, description, category, tracking_type, target_value, target_unit,
          planned_time_minutes, repeat_days_mask, schedule_type, weekly_target_days,
          reminder_enabled, reminder_time_minutes, is_active, is_archived
        ) VALUES (
          'Daily Workout Split (Day 1 → Day 2 → Day 3)',
          'Day 1: Shoulder/Chest/Triceps · Day 2: Legs · Day 3: Back/Biceps',
          'Fitness', 'duration', 50, 'min', 480, 127, 'rotating_split', 6, FALSE, 480, TRUE, FALSE
        ) RETURNING id`
      );
      targetRotId = ins.rows[0].id;
    }
    const legacyIds = legacySplit.rows.map((r) => r.id);
    await pool.query(
      `INSERT INTO habit_logs (habit_id, log_date, status, actual_time_minutes, numeric_value, note, skip_reason)
       SELECT $1, log_date, status, actual_time_minutes, numeric_value, note, skip_reason
       FROM habit_logs WHERE habit_id = ANY($2::int[])
       ON CONFLICT (habit_id, log_date) DO NOTHING`,
      [targetRotId, legacyIds]
    );
    await pool.query('DELETE FROM habits WHERE id = ANY($1::int[])', [legacyIds]);
  }

  // Seed 3-day workout split templates if no templates exist yet
  const tplCount = await pool.query('SELECT COUNT(*)::int AS cnt FROM workout_sessions WHERE is_template = TRUE');
  if (tplCount.rows[0].cnt === 0) {
    const splitTemplates = [
      {
        title: 'Day 1 – Upper Body (Shoulder, Chest, Triceps)',
        workout_type: 'Strength',
        duration_minutes: 50,
        notes: '2 exercises each for Shoulder, Chest, and Triceps',
        exercises: [
          { name: 'Dumbbell Shoulder Press', sets: 3, reps: 10 },
          { name: 'Lateral Raises', sets: 3, reps: 12 },
          { name: 'Chest Press / Push-ups', sets: 3, reps: 10 },
          { name: 'Incline Dumbbell Press', sets: 3, reps: 10 },
          { name: 'Tricep Dips', sets: 3, reps: 12 },
          { name: 'Overhead Tricep Extension', sets: 3, reps: 12 }
        ]
      },
      {
        title: 'Day 2 – Leg Day (4 Workouts)',
        workout_type: 'Strength',
        duration_minutes: 45,
        notes: '4 lower-body exercises',
        exercises: [
          { name: 'Squats', sets: 4, reps: 10 },
          { name: 'Lunges / Romanian Deadlift', sets: 3, reps: 10 },
          { name: 'Leg Press / Step-ups', sets: 3, reps: 12 },
          { name: 'Standing Calf Raises', sets: 3, reps: 15 }
        ]
      },
      {
        title: 'Day 3 – Upper Body (Back & Biceps)',
        workout_type: 'Strength',
        duration_minutes: 50,
        notes: '3 exercises each for Back and Biceps',
        exercises: [
          { name: 'Pull-ups / Lat Pulldown', sets: 3, reps: 10 },
          { name: 'Single-Arm Dumbbell Row', sets: 3, reps: 10 },
          { name: 'Seated / Bent-Over Row', sets: 3, reps: 12 },
          { name: 'Dumbbell Bicep Curls', sets: 3, reps: 12 },
          { name: 'Hammer Curls', sets: 3, reps: 12 },
          { name: 'Concentration / Preacher Curls', sets: 3, reps: 12 }
        ]
      }
    ];

    for (const tpl of splitTemplates) {
      const sRes = await pool.query(
        `INSERT INTO workout_sessions (session_date, workout_type, title, duration_minutes, is_rest_day, is_template, notes)
         VALUES (CURRENT_DATE, $1, $2, $3, FALSE, TRUE, $4) RETURNING id`,
        [tpl.workout_type, tpl.title, tpl.duration_minutes, tpl.notes]
      );
      const sessionId = sRes.rows[0].id;
      for (const ex of tpl.exercises) {
        await pool.query(
          `INSERT INTO exercise_entries (workout_session_id, exercise_name, sets, reps)
           VALUES ($1, $2, $3, $4)`,
          [sessionId, ex.name, ex.sets, ex.reps]
        );
      }
    }
  }
}

