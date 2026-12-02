# DailyFit – Feasibility-Ordered Phases & Status Tracker

> **Status Legend:** `[x]` Completed · `[-]` In Progress · `[ ]` Planned / Not Started  
> **Goal:** A **free, personal, secure, 100% offline-capable** Android APK & Web app with effortless daily tracking.

---

## Phase Overview

| Phase | Scope | Feasibility | Status |
|---|---|---|---|
| **Foundation** | Core App (React + TS + Capacitor + Neon DB + Dark UI + Notifications) | Done | `Completed` |
| **Phase 1** | Today Command Center, Quick Actions, Back Button & Scroll Fix | Done | `Completed` |
| **Phase 2** | Flexible Habits, Routine Templates, 3-Day Split Sync & Food/Water Sync | Done | `Completed` |
| **Phase 3** | Offline-First Local DB (`SQLite` + `IndexedDB`) & Native Step Sensor | High | `Completed` |
| **Phase 4** | App Lock (Biometric/PIN) & Automated Local/Encrypted Backups | High | `Not Started` |
| **Phase 5** | Personal Food Library, Meal Presets & Smarter Workout Logging | High | `Not Started` |
| **Phase 6** | Offline Voice Quick-Log & Actionable Notification Buttons | Medium | `Not Started` |
| **Phase 7** | Low-Energy Day Mode, Sleep/Recovery Coach & Plain-English Insights | Medium | `Not Started` |
| **Phase 8** | Optional Cloud Sync Toggle & Android Home-Screen Widgets | Lower | `Not Started` |

---

## Foundation – Core App & Database (`Completed`)
- [x] Vite + React 19 + TypeScript + Capacitor 7 (`com.dailyfit.app`)
- [x] Express API + Neon PostgreSQL 12-table schema (`server/db.js`, Vercel serverless ready)
- [x] Onboarding, Biometrics & Goals (`kg/lb`, `12h/24h`, English/Malayalam)
- [x] Dark Navy & Emerald colorful UI + Custom App Icon + `WindowInsets` status-bar fix
- [x] Native Android exact daily notifications (`at + every: 'day'`, `USE_EXACT_ALARM`, 6 water nudges, 3s test button)
- [x] JSON/CSV export, delete-all-data, and unit tests (`npm test`)

---

## Phase 1 – Today Screen, Navigation & Quick Actions (`Completed`)
- [x] 5 primary tabs (`Today`, `Habits`, `Food`, `Activity`, `Progress`) + Profile avatar Settings
- [x] Daily completion ring, overdue-first habit ordering, Next Upcoming banner, collapsible Completed section
- [x] One-tap Yes/No completion & quick-action chips (`+250ml Water`, `+ Meal`, `+ Activity`, `+500 Steps`, `+ Weight`, `Voice`)
- [x] Android hardware back-button navigation (`@capacitor/app`)

---

## Phase 2 – Flexible Habits, Templates & Cross-Section Sync (`Completed`)
- [x] 7 habit categories, 4 schedule types + rotating 3-day workout split (`Day 1 → Day 2 → Day 3`)
- [x] Ready-Made Routines modal with per-task checkboxes & duplicate prevention
- [x] One-tap Duplicate, Pause/Archive, 28-day Calendar heatmap, Weekly completion %, per-habit notification time
- [x] Single-source-of-truth sync: Split Workouts ↔ Activity, Water habits ↔ Hydration, Meal habits ↔ Food

---

## Phase 3 – Offline-First Local Storage & Native Step Sensor (`Completed`)
**Why first:** Eliminates network dependency, loading delays, and cloud hosting requirements while keeping data private on-device.
- [x] Install & configure `@capacitor-community/sqlite` for Android APK local persistence
- [x] Implement IndexedDB storage adapter for Web (`npm run dev` / PWA) sharing the same repository interface
- [x] Migrate all reads/writes in `src/services/` to local-first storage (with optional Neon cloud backup toggle)
- [x] Register `StepCounterPlugin.java` in `MainActivity.java` (`registerPlugin(StepCounterPlugin.class)`) for native Android `TYPE_STEP_COUNTER` background steps

---

## Phase 4 – Security, App Lock & Local Backups (`Not Started`)
**Why second:** Protects sensitive personal health logs and ensures zero data loss across APK updates/reinstalls.
- [ ] Optional **App Lock** using Capacitor biometric/PIN authentication on app launch/resume
- [ ] Automated local JSON backup export to device storage (Downloads/Documents)
- [ ] Optional passphrase-encrypted backup export & import/restore with confirmation preview

---

## Phase 5 – Food Presets & Smarter Workout Logging (`Not Started`)
**Why third:** Cuts daily typing friction by 80% for meals and workouts.
- [ ] **Personal Food Library:** Save frequent foods (*Dosa, Idli, Rice, Cherupayar curry, Egg, Banana, Tea*) with household units & approx. calories
- [ ] **One-Tap Meal Presets:** Save & reuse full meals (e.g., *"My usual breakfast"*) with quick quantity adjustment
- [ ] **Previous-Performance Workout View:** Show last session's weights/reps inline next to today's exercises
- [ ] **Rest Timer & Personal Bests:** Built-in countdown timer between sets + automatic PR badges

---

## Phase 6 – Offline Voice Quick-Log & Actionable Notifications (`Not Started`)
- [ ] On-device speech-to-text (Android SpeechRecognizer / Web Speech API) with microphone permission flow
- [ ] Local rule/command parser (*"250 ml water"*, *"weight 72.4 kg"*, *"2 dosas for breakfast"*, *"3000 steps"*)
- [ ] Confirmation preview card before saving (never auto-save uncertain inputs)
- [ ] Android notification action buttons (`Done`, `+250 ml`, `Snooze 30m`) for zero-open logging

---

## Phase 7 – Adaptive Coaching & Plain-English Insights (`Not Started`)
- [ ] **"Low-Energy Day" Mode:** One-tap scaling of today's routine & targets to preserve momentum without guilt
- [ ] **Sleep & Recovery Nudges:** Suggest rest day / shift heavy split when sleep `< 6h` or skipped due to fatigue/illness
- [ ] **Smart Daily Summary & Weekly Insights:** Plain-English takeaways (hydration vs. 7-day weight trend, most-skipped habit & reasons, 14-day plateau detector)

---

## Phase 8 – Optional Cloud Sync & Android Widgets (`Not Started`)
- [ ] Optional conflict-safe Neon/cloud sync toggle with visible sync status indicator
- [ ] Android home-screen glance widget (Today ring, current workout split day, `+250 ml` water, steps)
