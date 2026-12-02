# DailyFit – End-to-End Active Features, Research & Improvement Guide

This document provides a complete end-to-end inventory of every **currently active feature** in **DailyFit**, how data flows across the app, areas for UX/technical improvement, and unique differentiating features to consider next.

---

## 1. End-to-End System Architecture

```text
[ Android APK (Capacitor 7) ]  or  [ Web Browser (Vite + React 19 + TS) ]
   ├── UI & State: React 19, TypeScript, Custom Dark Navy/Emerald CSS
   ├── Native Bridges:
   │     ├── @capacitor/local-notifications (Exact daily Android alarms)
   │     ├── @capacitor/app (Hardware back-button & resume re-sync)
   │     └── StepCounterPlugin.java / DeviceMotion (Step counting)
   │
   ▼  HTTPS REST API (/api/* via VITE_API_BASE_URL or Vite proxy)
[ Express API (server/index.js & api/index.js on Vercel Serverless) ]
   │
   ▼  SSL Connection Pool (pg.Pool)
[ Neon PostgreSQL (12 Auto-Migrated Tables) ]
```

### Active Database Tables (`server/db.js`)
1. `user_profile` — Name, age, height, starting/current/target weight, unit (`kg`/`lb`), time format (`12h`/`24h`), language (`en`/`ml`), water target, reminder settings (`reminders_json`).
2. `habits` — Habit definitions, category, tracking type, target value/unit, planned time, repeat mask, schedule type (`fixed`, `weekly_frequency`, `daily_quantity`, `unscheduled`, `rotating_split`), weekly target, reminder toggle & time, active/archived flags.
3. `habit_logs` — Daily completion/skip records (`habit_id`, `log_date`, `status`, `actual_time_minutes`, `numeric_value`, `note`, `skip_reason`).
4. `meals` & `food_entries` — Meal categories, timestamps, notes, and individual food items with quantity, unit, and optional approximate calories.
5. `water_logs` — Dated hydration entries (`amount_ml`, `consumed_at`).
6. `workout_sessions` & `exercise_entries` — Workout logs, reusable templates (auto-seeded with Day 1/2/3 split), planned rest days, sets, reps, weights.
7. `weight_entries` — Dated body weight history (never overwritten).
8. `body_measurements` — Dated `Waist`, `Chest`, `Hips`, `Arms`, `Thighs` (`cm`).
9. `sleep_logs` — Bedtime, wake time, midnight-crossing duration, notes.
10. `step_logs` — Daily step counts, goal (`10,000`), and source (`sensor`, `motion`, `manual`).

---

## 2. Currently Active Features (End-to-End)

### A. Onboarding & Profile Setup (`OnboardingScreen.tsx`)
* **Inputs:** Display name (optional), age (optional), height (`cm`), weight unit (`kg`/`lb`), current weight, target weight, time format (`12h`/`24h`), language (`English`/`Malayalam`).
* **Behavior:** All fields have explicit labels; weights normalize internally to `kg` and automatically create the user's initial `weight_entries` record.

### B. Today Dashboard (`TodayScreen.tsx`)
* **Date Navigation:** Switch between Today, past, or future dates (`<` / `>`) to view or log any day.
* **Quick-Action Strip:** One-tap chips for `+250ml Water`, `+ Add Meal`, `+ Activity`, `+500 Steps`, `+ Weight` (inline modal), and `Voice` (Phase 5 placeholder).
* **Daily Routine Card:**
  * Circular completion progress ring (`%`) and `X of Y completed` count.
  * **Next Upcoming** highlight for the next pending scheduled habit.
  * **Smart Ordering:** `Missed` (overdue) habits appear first, followed by `Pending` (sorted by planned time), then `Skipped`.
  * **Collapsible Completed Section:** Completed habits collapse into `Completed (X)` with `Edit` (adjust actual time/value/note) and `Undo`.
  * **One-Tap Completion:** Yes/No and rotating split habits complete immediately on tap without forcing a modal.
  * **Multi-Entry Quantity Increment:** Quantity habits (e.g., `ml` or `min`) show a progress bar and `+250 ml` / `+1` increment button, auto-completing when the target is reached.
  * **Skip with Reason:** Optional skip reasons (*Didn't have time*, *Felt tired*, *Forgot*, *Not feeling well*, *Other*).
* **Daily Steps Card:** Live phone sensor toggle (`DeviceMotion` accelerometer in mobile browser; `StepCounterPlugin.java` hardware bridge for Android) + `+500`, `+1,000`, and `Set Steps` manual controls.
* **2×2 Summary Cards:** Tap-to-open snapshots for **Water**, **Food**, **Activity**, and **Latest Weight**.

### C. Cross-Section Synchronization (Single Source of Truth in `App.tsx`)
* **3-Day Rotating Workout Split (`Day 1 → Day 2 → Day 3 → Day 1`):**
  * **Day 1:** Upper Body (Shoulder, Chest, Triceps — 2 exercises each, 6 total).
  * **Day 2:** Leg Day (4 exercises).
  * **Day 3:** Upper Body (Back & Biceps — 3 exercises each, 6 total).
  * Only **today's** scheduled split day appears on Today and Habits. Completing Day 1 today automatically schedules Day 2 for tomorrow.
  * Completing on Today logs the full workout + exercises to **Activity** and updates both **Habit Streak** and **Workout Streak**.
  * Undoing/skipping on Today removes the synced workout from **Activity**; deleting in **Activity** clears the Today/Habits log.
* **Water Habits ↔ Food Hydration:** Completing or incrementing a water (`ml`) habit on Today automatically adds those `ml` to **Food → Daily Hydration** (and Undo removes it).
* **Meal Habits ↔ Food Meals:** Completing a meal habit (*Healthy breakfast*, *Lunch*, *Dinner*, *Snack*) automatically logs a meal entry in **Food** (and Undo/Skip removes the auto-logged meal).

### D. Habits Management (`HabitsScreen.tsx` & `habitTemplates.ts`)
* **Views & Filters:** `Habits List` vs. `28-Day Calendar` heatmap; filter chips for `Today`, `All`, `Active`, `Paused`, `Archived`.
* **Consistency & Streaks:** 7-day check circles, `Best` streak badge, weekly completion `%`, and scheduled-day streaks (unscheduled days never break streaks).
* **Ready-Made Routines (with Per-Task Checkboxes):** Packs for *Morning Routine*, *Evening Routine*, *Sleep Routine*, *3-Day Workout Split (Day-by-Day)*, *Daily Health Habits*, *Hydration Routine*, and *Weight-Loss Routine*. Users can check/uncheck individual tasks before adding, with duplicate prevention.
* **Habit Editor:** 7 categories (`Morning routine`, `Health`, `Fitness`, `Nutrition`, `Personal development`, `Sleep`, `Other`), 5 schedule types (`fixed`, `weekly_frequency`, `daily_quantity`, `unscheduled`, `rotating_split`), 3 tracking types (`yes_no`, `numeric`, `duration`), one-tap **Duplicate**, **Pause/Resume**, **Archive**, **Delete**, and per-habit **Phone Notification Time**.

### E. Food & Water (`FoodScreen.tsx`)
* **Daily Hydration:** Circular `%` ring, remaining `ml`, `+200 / +250 / +500 ml`, `Custom`, `Undo`, and editable daily target.
* **Meals:** Log meals under `Breakfast`, `Lunch`, `Evening snack`, `Dinner`, `Other snack` with actual time consumed, multiple foods per meal, quantity/unit, and optional approximate calories.

### F. Activity: Workouts & Sleep (`WorkoutScreen.tsx`)
* **Segmented `Workout | Sleep` View:**
  * **Workout:** Weekly streak circles (`✓` workout, `R` rest), **Scheduled Split** card with one-tap **Complete Day X Workout**, **Planned Rest Day** toggle (preserves exercise streak), custom workout logger (exercises with sets/reps/weight), and reusable **Workout Templates** (auto-seeded with Day 1/2/3).
  * **Sleep:** Midnight-crossing duration calculator (e.g., `11:30 PM → 7:00 AM = 7h 30m`) + sleep history.

### G. Progress: Weight & Measurements (`ProgressScreen.tsx`)
* **Weight Trajectory:** Starting, Current, Target, goal progress bar, net change, remaining to target, and **7-Day Rolling Average**.
* **Trend Chart:** Area-shaded SVG chart with target dashed line and `30D`, `90D`, `180D`, `All-Time` filters.
* **Body Measurements:** 2×2 grid for `Waist`, `Chest`, `Arms`, `Hips`, `Thighs` (`cm`).

### H. Settings, Notifications & Export (`SettingsScreen.tsx` & `notifications.ts`)
* **Preferences:** Edit goals/name, Metric/Imperial, 24h/12h, English/Malayalam.
* **Android Notifications:** Exact daily `AlarmManager` scheduling (`at + every: 'day'`, `allowWhileIdle: true`, `USE_EXACT_ALARM`, `dailyfit_reminders` channel) for wake-up, 6 waking-hour water nudges (`9:00 AM`–`9:00 PM`), meals, workout, sleep, and per-habit reminders, plus a **Send Test Notification (3s)** button.
* **Data Management:** Full **Export JSON**, **Export CSV**, and **Delete All Data** (with confirmation).

### I. Android Shell & UX Polish
* Custom DailyFit adaptive app icon, colorful dark navy & emerald theme, fixed scroll container (zero header/footer overlap), native Android `WindowInsets` status-bar padding (`MainActivity.java`), and Android hardware back-button handling (`@capacitor/app`).

---

## 3. Research: Current Gaps & Areas to Improve

1. **Food Logging Friction (High Impact):**
   * *Current:* Users must type food names, quantities, and optional calories manually every time.
   * *Improvement:* Add a **Personal Food Library** (e.g., *Dosa*, *Idli*, *Cherupayar curry*, *Rice*, *Egg*, *Tea*) and **One-Tap Meal Presets** (*"My usual breakfast"*), auto-calculating clearly labelled approximate calories.
2. **Workout Progression Visibility (High Impact):**
   * *Current:* Completing Day 1/2/3 logs default `3×10` / `3×12` sets/reps without showing last week's weights or tracking rest between sets.
   * *Improvement:* Show **Previous Performance** inline next to each exercise (*Previous: 10 kg × 10* vs. *Today*), add a **Rest Timer** between sets, and track **Personal Records (PRs)**.
3. **Voice-First Logging (High Impact):**
   * *Current:* `Voice` button shows a Phase 5 placeholder.
   * *Improvement:* Speech-to-text + structured command parser (*"Drank 500 ml water"*, *"2 dosas for breakfast"*, *"Weight is 93.5 kg"*) with a confirmation card before saving.
4. **Offline-First & Latency Resilience (Technical):**
   * *Current:* Every action waits on the Vercel → Neon PostgreSQL round-trip; if the user is offline (e.g., in a gym basement), requests fail.
   * *Improvement:* Add a local cache/mutation queue (IndexedDB or `@capacitor-community/sqlite`) for instant UI updates and automatic background sync when online.
5. **Multi-User Auth for Public Play Store Release (Technical):**
   * *Current:* Single-user (`id = 1` in `user_profile`).
   * *Improvement:* Before public Play Store launch, either add user authentication (Clerk/Supabase/Auth0 + `user_id` scoping in Neon) or keep data 100% local on-device.
6. **Hardware Step Sensor Native Registration:**
   * *Current:* `StepCounterPlugin.java` exists in `capacitor-plugins/` and browser `DeviceMotion` works, but `StepCounterPlugin.java` needs to be copied into `android/app/src/main/java/com/dailyfit/app/` and registered in `MainActivity.java` (`registerPlugin(StepCounterPlugin.class)`) for native Android `TYPE_STEP_COUNTER` hardware counting.

---

## 4. Planned Offline-First, Security & UX Upgrades (Next Roadmap)

Based on the goal of a **free, personal, secure, 100% offline-capable** app for both the Android APK and Web build:

### Offline-First Architecture & Native Hardware
* **Local Storage as Primary Source of Truth:** Use **`@capacitor-community/sqlite`** on Android and **IndexedDB** on Web so every tap is instant and works 100% offline, with Neon/cloud sync as an optional backup toggle rather than a hard requirement.
* **Native Step Sensor Wiring:** Copy and register `StepCounterPlugin.java` inside `MainActivity.java` (`registerPlugin(StepCounterPlugin.class)`) so Android's hardware `TYPE_STEP_COUNTER` works reliably without browser dependencies.

### Security, Privacy & Backups
* **Strict On-Device Privacy:** Keep personal health, weight, sleep, and habit logs on-device by default.
* **Optional App Lock:** Biometric fingerprint / device PIN lock via Capacitor so personal logs stay private.
* **Automated Local Backups:** Local JSON / encrypted backup exports to device storage so data is never lost on APK reinstall or phone switch.

### Daily Friction Reducers & Smart Coaching
* **Personal Food Library & Meal Presets:** Save frequent home-cooked foods (*dosa, rice, curry, egg, tea*) with household portions & approx. calories for 1–2 tap logging.
* **Smarter Workout Logging:** Inline previous-session weights/reps, built-in set rest timer, and automatic Personal Best (PR) highlights.
* **Offline Voice Quick-Log:** On-device speech-to-text + local rule/command parsing (*"250 ml water"*, *"weight 72.4 kg"*, *"finished reading"*) with a confirmation chip before saving.
* **"Low-Energy Day" Mode:** One-tap lighter routine scaling on busy/tired days to preserve momentum without guilt.
* **Sleep & Recovery Nudges:** Suggest a rest day or shift heavy split days when sleep is low or a habit is skipped due to fatigue/illness.
* **Actionable Notifications & Plain-English Summaries:** Lock-screen quick actions (`Done`, `+250 ml`, `Snooze`) and short weekly takeaways instead of raw charts alone.


## 5. Unique Features We Can Add to Make DailyFit Stand Out

1. **"Low-Energy Day" (Minimum-Viable Routine) Mode:**
   * Most habit apps punish users with broken streaks on busy or tired days. DailyFit can offer a 1-tap **"Low-Energy Mode"** that temporarily scales today's targets (e.g., *50-min Upper Body* → *10-min Stretch/Walk*, *2,500 ml* → *1,500 ml*) so the user preserves momentum without guilt.
2. **Sleep-Aware Workout & Recovery Coach:**
   * Automatically link **Sleep** and **Activity**: if the user logs `< 6 hours` of sleep or skips a habit due to *"Felt tired"* / *"Not feeling well"*, DailyFit calmly suggests a **Planned Rest Day** and shifts Day 2 Leg Day to tomorrow automatically.
3. **Zero-Open Notification Quick Actions:**
   * Add interactive action buttons directly on Android notifications (`Mark Done`, `+250 ml`, `Snooze 30m`) so users can log water and simple habits from their lock screen in 1 second.
4. **Smart Cause-and-Effect Insights (Not Just Raw Charts):**
   * Instead of making the user interpret 5 charts, generate plain-English weekly insights from their real data:
     * *"You hit your water goal on 5/7 days, and your 7-day rolling weight dropped 0.6 kg."*
     * *"Most missed habit: Evening Walk (3× due to 'Didn't have time') — try moving it to 6:30 PM or 15 min."*
5. **14-Day Plateau Detector (Anti-Panic Weight Coaching):**
   * Detect when the 7-day rolling average has been flat for 14+ days (normal during weight loss) vs. normal daily water-weight spikes, and explain it calmly so users don't quit prematurely.
6. **Regional / Home-Cooked Voice & Portion Presets (English + Malayalam):**
   * Tailor food presets and voice parsing specifically for everyday home-cooked meals (e.g., *Dosa, Puttu, Appam, Cherupayar, Rice + Curry*) with realistic household units (*1 piece, 1 ladle, 1 cup*) instead of forcing Western restaurant databases.
7. **Android Home-Screen Glance Widget:**
   * A clean dark-themed home-screen widget showing today's `Done / Total` ring, current workout split day (*Day 2 – Legs*), `+250 ml` water button, and live step count.
