import express from 'express';
import cors from 'cors';
import { initDatabase, pool } from './db.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

let dbInitPromise = null;
app.use(async (_req, _res, next) => {
  if (!dbInitPromise) {
    dbInitPromise = initDatabase().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  await dbInitPromise;
  next();
});

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'neon-postgresql' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Profile
app.get('/api/profile', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM user_profile WHERE id = 1');
  res.json(rows[0] ?? null);
});

app.put('/api/profile', async (req, res) => {
  const p = req.body;
  const { rows } = await pool.query(
    `INSERT INTO user_profile (
      id, display_name, age, height_cm, starting_weight_kg, current_weight_kg,
      target_weight_kg, preferred_weight_unit, preferred_time_format,
      preferred_language, water_target_ml, reminders_json, updated_at
    ) VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
    ON CONFLICT (id) DO UPDATE SET
      display_name = EXCLUDED.display_name,
      age = EXCLUDED.age,
      height_cm = EXCLUDED.height_cm,
      starting_weight_kg = EXCLUDED.starting_weight_kg,
      current_weight_kg = EXCLUDED.current_weight_kg,
      target_weight_kg = EXCLUDED.target_weight_kg,
      preferred_weight_unit = EXCLUDED.preferred_weight_unit,
      preferred_time_format = EXCLUDED.preferred_time_format,
      preferred_language = EXCLUDED.preferred_language,
      water_target_ml = EXCLUDED.water_target_ml,
      reminders_json = EXCLUDED.reminders_json,
      updated_at = NOW()
    RETURNING *`,
    [
      p.display_name ?? '',
      p.age ?? null,
      p.height_cm ?? 170,
      p.starting_weight_kg ?? 75,
      p.current_weight_kg ?? 75,
      p.target_weight_kg ?? 70,
      p.preferred_weight_unit ?? 'kg',
      p.preferred_time_format ?? '12h',
      p.preferred_language ?? 'en',
      p.water_target_ml ?? 2500,
      JSON.stringify(p.reminders_json ?? {})
    ]
  );
  res.json(rows[0]);
});

// Habits
app.get('/api/habits', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM habits ORDER BY is_archived ASC, planned_time_minutes ASC NULLS LAST, id ASC'
  );
  res.json(rows);
});

app.post('/api/habits', async (req, res) => {
  const h = req.body;
  if (h.schedule_type === 'rotating_split') {
    const existing = await pool.query(
      "SELECT * FROM habits WHERE is_archived = FALSE AND schedule_type = 'rotating_split' LIMIT 1"
    );
    if (existing.rows.length > 0) {
      return res.json(existing.rows[0]);
    }
  }
  const { rows } = await pool.query(
    `INSERT INTO habits (
      name, description, category, tracking_type, target_value, target_unit,
      planned_time_minutes, repeat_days_mask, schedule_type, weekly_target_days,
      reminder_enabled, reminder_time_minutes, is_active, is_archived
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [
      h.name,
      h.description ?? '',
      h.category ?? 'Morning routine',
      h.tracking_type ?? 'yes_no',
      h.target_value ?? null,
      h.target_unit ?? '',
      h.planned_time_minutes ?? null,
      h.repeat_days_mask ?? 127,
      h.schedule_type ?? 'fixed',
      h.weekly_target_days ?? 7,
      Boolean(h.reminder_enabled),
      h.reminder_time_minutes ?? null,
      h.is_active ?? true,
      h.is_archived ?? false
    ]
  );
  res.json(rows[0]);
});

app.put('/api/habits/:id', async (req, res) => {
  const h = req.body;
  const { rows } = await pool.query(
    `UPDATE habits SET
      name = $1, description = $2, category = $3, tracking_type = $4,
      target_value = $5, target_unit = $6, planned_time_minutes = $7,
      repeat_days_mask = $8, schedule_type = $9, weekly_target_days = $10,
      reminder_enabled = $11, reminder_time_minutes = $12,
      is_active = $13, is_archived = $14, updated_at = NOW()
    WHERE id = $15 RETURNING *`,
    [
      h.name,
      h.description ?? '',
      h.category ?? 'Morning routine',
      h.tracking_type ?? 'yes_no',
      h.target_value ?? null,
      h.target_unit ?? '',
      h.planned_time_minutes ?? null,
      h.repeat_days_mask ?? 127,
      h.schedule_type ?? 'fixed',
      h.weekly_target_days ?? 7,
      Boolean(h.reminder_enabled),
      h.reminder_time_minutes ?? null,
      h.is_active ?? true,
      h.is_archived ?? false,
      req.params.id
    ]
  );
  res.json(rows[0]);
});

app.delete('/api/habits/:id', async (req, res) => {
  await pool.query('DELETE FROM habits WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Habit Logs
app.get('/api/habit-logs', async (req, res) => {
  const { date } = req.query;
  const { rows } = date
    ? await pool.query(
      'SELECT id, habit_id, log_date::text AS log_date, status, actual_time_minutes, numeric_value, note, skip_reason FROM habit_logs WHERE log_date = $1',
      [date]
    )
    : await pool.query(
      'SELECT id, habit_id, log_date::text AS log_date, status, actual_time_minutes, numeric_value, note, skip_reason FROM habit_logs ORDER BY log_date DESC'
    );
  res.json(rows);
});

app.post('/api/habit-logs', async (req, res) => {
  const l = req.body;
  const { rows } = await pool.query(
    `INSERT INTO habit_logs (habit_id, log_date, status, actual_time_minutes, numeric_value, note, skip_reason, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     ON CONFLICT (habit_id, log_date) DO UPDATE SET
       status = EXCLUDED.status,
       actual_time_minutes = EXCLUDED.actual_time_minutes,
       numeric_value = EXCLUDED.numeric_value,
       note = EXCLUDED.note,
       skip_reason = EXCLUDED.skip_reason,
       updated_at = NOW()
     RETURNING id, habit_id, log_date::text AS log_date, status, actual_time_minutes, numeric_value, note, skip_reason`,
    [l.habit_id, l.log_date, l.status, l.actual_time_minutes ?? null, l.numeric_value ?? null, l.note ?? '', l.skip_reason ?? null]
  );
  res.json(rows[0]);
});

app.delete('/api/habit-logs', async (req, res) => {
  const { habit_id, log_date } = req.query;
  await pool.query('DELETE FROM habit_logs WHERE habit_id = $1 AND log_date = $2', [habit_id, log_date]);
  res.json({ ok: true });
});

// Meals & Food
app.get('/api/meals', async (req, res) => {
  const { date } = req.query;
  const mealsRes = date
    ? await pool.query(
      'SELECT id, meal_date::text AS meal_date, meal_type, consumed_at, note FROM meals WHERE meal_date = $1 ORDER BY consumed_at ASC',
      [date]
    )
    : await pool.query(
      'SELECT id, meal_date::text AS meal_date, meal_type, consumed_at, note FROM meals ORDER BY meal_date DESC, consumed_at DESC'
    );
  const meals = mealsRes.rows;
  if (meals.length === 0) return res.json([]);
  const mealIds = meals.map((m) => m.id);
  const foodsRes = await pool.query('SELECT * FROM food_entries WHERE meal_id = ANY($1::int[]) ORDER BY id ASC', [mealIds]);
  const byMeal = new Map();
  for (const f of foodsRes.rows) {
    if (!byMeal.has(f.meal_id)) byMeal.set(f.meal_id, []);
    byMeal.get(f.meal_id).push(f);
  }
  res.json(meals.map((m) => ({ ...m, foods: byMeal.get(m.id) ?? [] })));
});

app.post('/api/meals', async (req, res) => {
  const { meal_date, meal_type, consumed_at, note, food } = req.body;
  const mealRes = await pool.query(
    'INSERT INTO meals (meal_date, meal_type, consumed_at, note) VALUES ($1, $2, $3, $4) RETURNING id, meal_date::text AS meal_date, meal_type, consumed_at, note',
    [meal_date, meal_type, consumed_at ?? new Date().toISOString(), note ?? '']
  );
  const meal = mealRes.rows[0];
  let foods = [];
  if (food) {
    const fRes = await pool.query(
      'INSERT INTO food_entries (meal_id, food_name, quantity, unit, estimated_calories, calorie_source) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [
        meal.id,
        food.food_name,
        food.quantity ?? 1,
        food.unit ?? 'serving',
        food.estimated_calories ?? null,
        food.estimated_calories != null ? 'user_entered_approx' : null
      ]
    );
    foods = fRes.rows;
  }
  res.json({ ...meal, foods });
});

app.post('/api/meals/:id/foods', async (req, res) => {
  const f = req.body;
  const { rows } = await pool.query(
    'INSERT INTO food_entries (meal_id, food_name, quantity, unit, estimated_calories, calorie_source) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
    [
      req.params.id,
      f.food_name,
      f.quantity ?? 1,
      f.unit ?? 'serving',
      f.estimated_calories ?? null,
      f.estimated_calories != null ? 'user_entered_approx' : null
    ]
  );
  res.json(rows[0]);
});

app.delete('/api/foods/:id', async (req, res) => {
  await pool.query('DELETE FROM food_entries WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

app.delete('/api/meals/:id', async (req, res) => {
  await pool.query('DELETE FROM meals WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Water
app.get('/api/water', async (req, res) => {
  const { date } = req.query;
  const { rows } = date
    ? await pool.query(
      'SELECT id, log_date::text AS log_date, amount_ml, consumed_at FROM water_logs WHERE log_date = $1 ORDER BY consumed_at DESC',
      [date]
    )
    : await pool.query(
      'SELECT id, log_date::text AS log_date, amount_ml, consumed_at FROM water_logs ORDER BY consumed_at DESC'
    );
  res.json(rows);
});

app.post('/api/water', async (req, res) => {
  const { log_date, amount_ml } = req.body;
  const { rows } = await pool.query(
    'INSERT INTO water_logs (log_date, amount_ml) VALUES ($1, $2) RETURNING id, log_date::text AS log_date, amount_ml, consumed_at',
    [log_date, amount_ml]
  );
  res.json(rows[0]);
});

app.delete('/api/water/:id', async (req, res) => {
  await pool.query('DELETE FROM water_logs WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Workouts & Exercises
app.get('/api/workouts', async (_req, res) => {
  const sRes = await pool.query(
    'SELECT id, session_date::text AS session_date, workout_type, title, duration_minutes, is_rest_day, is_template, notes, perceived_effort FROM workout_sessions ORDER BY session_date DESC, id DESC'
  );
  const sessions = sRes.rows;
  if (sessions.length === 0) return res.json([]);
  const ids = sessions.map((s) => s.id);
  const eRes = await pool.query('SELECT * FROM exercise_entries WHERE workout_session_id = ANY($1::int[]) ORDER BY id ASC', [ids]);
  const bySession = new Map();
  for (const ex of eRes.rows) {
    if (!bySession.has(ex.workout_session_id)) bySession.set(ex.workout_session_id, []);
    bySession.get(ex.workout_session_id).push(ex);
  }
  res.json(sessions.map((s) => ({ ...s, exercises: bySession.get(s.id) ?? [] })));
});

app.post('/api/workouts', async (req, res) => {
  const w = req.body;
  const sRes = await pool.query(
    `INSERT INTO workout_sessions (session_date, workout_type, title, duration_minutes, is_rest_day, is_template, notes, perceived_effort)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING id, session_date::text AS session_date, workout_type, title, duration_minutes, is_rest_day, is_template, notes, perceived_effort`,
    [
      w.session_date,
      w.workout_type ?? 'Strength',
      w.title ?? '',
      w.is_rest_day ? 0 : (w.duration_minutes ?? 0),
      Boolean(w.is_rest_day),
      Boolean(w.is_template),
      w.notes ?? '',
      w.perceived_effort ?? null
    ]
  );
  const session = sRes.rows[0];
  const exercises = [];
  for (const ex of w.exercises ?? []) {
    const eRes = await pool.query(
      `INSERT INTO exercise_entries (workout_session_id, exercise_name, sets, reps, weight_kg, duration_seconds, distance_meters)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [session.id, ex.exercise_name, ex.sets ?? null, ex.reps ?? null, ex.weight_kg ?? null, ex.duration_seconds ?? null, ex.distance_meters ?? null]
    );
    exercises.push(eRes.rows[0]);
  }
  res.json({ ...session, exercises });
});

app.delete('/api/workouts/:id', async (req, res) => {
  await pool.query('DELETE FROM workout_sessions WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Weights, Measurements, Sleep
app.get('/api/weights', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT id, measured_date::text AS measured_date, measured_at, weight_kg, note FROM weight_entries ORDER BY measured_date DESC, measured_at DESC'
  );
  res.json(rows);
});

app.post('/api/weights', async (req, res) => {
  const { measured_date, weight_kg, note } = req.body;
  const { rows } = await pool.query(
    'INSERT INTO weight_entries (measured_date, weight_kg, note) VALUES ($1, $2, $3) RETURNING id, measured_date::text AS measured_date, measured_at, weight_kg, note',
    [measured_date, weight_kg, note ?? '']
  );
  await pool.query('UPDATE user_profile SET current_weight_kg = $1, updated_at = NOW() WHERE id = 1', [weight_kg]);
  res.json(rows[0]);
});

app.delete('/api/weights/:id', async (req, res) => {
  await pool.query('DELETE FROM weight_entries WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/measurements', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT id, measured_date::text AS measured_date, measurement_type, value_cm, note FROM body_measurements ORDER BY measured_date DESC, id DESC'
  );
  res.json(rows);
});

app.post('/api/measurements', async (req, res) => {
  const { measured_date, measurement_type, value_cm, note } = req.body;
  const { rows } = await pool.query(
    'INSERT INTO body_measurements (measured_date, measurement_type, value_cm, note) VALUES ($1,$2,$3,$4) RETURNING id, measured_date::text AS measured_date, measurement_type, value_cm, note',
    [measured_date, measurement_type, value_cm, note ?? '']
  );
  res.json(rows[0]);
});

app.delete('/api/measurements/:id', async (req, res) => {
  await pool.query('DELETE FROM body_measurements WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

app.get('/api/sleep', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT id, sleep_date::text AS sleep_date, bed_time_minutes, wake_time_minutes, duration_minutes, sleep_quality, energy_level, note FROM sleep_logs ORDER BY sleep_date DESC, id DESC'
  );
  res.json(rows);
});

app.post('/api/sleep', async (req, res) => {
  const s = req.body;
  const { rows } = await pool.query(
    'INSERT INTO sleep_logs (sleep_date, bed_time_minutes, wake_time_minutes, duration_minutes, sleep_quality, energy_level, note) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, sleep_date::text AS sleep_date, bed_time_minutes, wake_time_minutes, duration_minutes, sleep_quality, energy_level, note',
    [s.sleep_date, s.bed_time_minutes, s.wake_time_minutes, s.duration_minutes, s.sleep_quality ?? null, s.energy_level ?? null, s.note ?? '']
  );
  res.json(rows[0]);
});

app.delete('/api/sleep/:id', async (req, res) => {
  await pool.query('DELETE FROM sleep_logs WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Steps
app.get('/api/steps', async (req, res) => {
  const { date } = req.query;
  const { rows } = date
    ? await pool.query('SELECT id, log_date::text AS log_date, steps, goal_steps, source FROM step_logs WHERE log_date = $1', [date])
    : await pool.query('SELECT id, log_date::text AS log_date, steps, goal_steps, source FROM step_logs ORDER BY log_date DESC');
  res.json(date ? (rows[0] ?? null) : rows);
});

app.post('/api/steps', async (req, res) => {
  const { log_date, steps, goal_steps, source } = req.body;
  const { rows } = await pool.query(
    `INSERT INTO step_logs (log_date, steps, goal_steps, source, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (log_date) DO UPDATE SET
       steps = EXCLUDED.steps,
       goal_steps = COALESCE(EXCLUDED.goal_steps, step_logs.goal_steps),
       source = EXCLUDED.source,
       updated_at = NOW()
     RETURNING id, log_date::text AS log_date, steps, goal_steps, source`,
    [log_date, Math.max(0, Number(steps) || 0), goal_steps ?? 10000, source ?? 'manual']
  );
  res.json(rows[0]);
});

// Export all
app.get('/api/export', async (_req, res) => {
  const [profile, habits, habitLogs, meals, waterLogs, workouts, weights, measurements, sleepLogs] =
    await Promise.all([
      pool.query('SELECT * FROM user_profile WHERE id = 1'),
      pool.query('SELECT * FROM habits'),
      pool.query('SELECT id, habit_id, log_date::text AS log_date, status, actual_time_minutes, numeric_value, note, skip_reason FROM habit_logs'),
      pool.query('SELECT m.id, m.meal_date::text AS meal_date, m.meal_type, f.food_name, f.quantity, f.unit, f.estimated_calories FROM meals m LEFT JOIN food_entries f ON f.meal_id = m.id'),
      pool.query('SELECT id, log_date::text AS log_date, amount_ml FROM water_logs'),
      pool.query('SELECT id, session_date::text AS session_date, workout_type, title, duration_minutes, is_rest_day, notes FROM workout_sessions WHERE is_template = FALSE'),
      pool.query('SELECT id, measured_date::text AS measured_date, weight_kg, note FROM weight_entries ORDER BY measured_date ASC'),
      pool.query('SELECT id, measured_date::text AS measured_date, measurement_type, value_cm, note FROM body_measurements'),
      pool.query('SELECT id, sleep_date::text AS sleep_date, bed_time_minutes, wake_time_minutes, duration_minutes FROM sleep_logs')
    ]);

  res.json({
    app: 'DailyFit',
    exportedAt: new Date().toISOString(),
    profile: profile.rows[0] ?? null,
    habits: habits.rows,
    habitLogs: habitLogs.rows,
    meals: meals.rows,
    waterLogs: waterLogs.rows,
    workouts: workouts.rows,
    weights: weights.rows,
    measurements: measurements.rows,
    sleepLogs: sleepLogs.rows
  });
});

// Delete all data
app.delete('/api/all', async (_req, res) => {
  await pool.query(`
    TRUNCATE TABLE
      exercise_entries, workout_sessions,
      food_entries, meals,
      water_logs, habit_logs, habits,
      weight_entries, body_measurements, sleep_logs, step_logs,
      user_profile
    RESTART IDENTITY CASCADE;
  `);
  res.json({ ok: true });
});

app.use((err, _req, res, _next) => {
  console.error('API error:', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

if (!process.env.VERCEL) {
  initDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`DailyFit API listening on http://localhost:${PORT} (Neon PostgreSQL connected)`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize Neon PostgreSQL database:', err);
      process.exit(1);
    });
}

export default app;

