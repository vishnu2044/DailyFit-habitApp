# DailyFit – Development Phases & Improvement Roadmap

This document tracks every phase of **DailyFit** based on the **User-Friendly Product & UX Improvement Plan**, mapping what is already built (`[x]`) and what remains (`[ ]`).

> **Core Principle:** *Track everything with minimum effort. Understand progress without manually analysing everything.*

---

## Phase Overview

| Phase | Scope | Status |
|---|---|---|
| **Foundation** | Core Stack (Vite + React + TS + Capacitor + Neon PostgreSQL + Step Sensor) | `Completed` |
| **Phase 1** | Today Screen Redesign, Navigation & Quick Actions | `Completed` |
| **Phase 2** | Simplify Habit Creation, Templates & Flexible Scheduling | `Completed` |
| **Phase 3** | Personal Food Library, Meal Presets & Smart Water Reminders | `Not Started` |
| **Phase 4** | Exercise Library, Rest Timer & Previous-Performance Comparison | `Not Started` |
| **Phase 5** | One-Tap Voice Input & Natural-Language Command Parsing | `Not Started` |
| **Phase 6** | Smart Daily Summary, Weekly/Monthly Reports & Actionable Notifications | `Not Started` |
| **Phase 7** | Offline-First Cache/Sync, Widgets, Health Connect & Advanced Integrations | `Not Started` |

---

## Foundation – Core App & Database (`Completed`)

- [x] Vite + React + TypeScript + Capacitor (`com.dailyfit.app`) project setup
- [x] Node/Express REST API + Neon PostgreSQL auto-migrated schema (`12` tables including `step_logs`)
- [x] Onboarding, Biometrics & Goals (`kg/lb`, `12h/24h`, language)
- [x] Emerald & slate web/mobile UI with sticky header, Voice pill, and top-right Profile avatar
- [x] Phone step tracking (`DeviceMotion` browser fallback + `StepCounterPlugin.java` for Android hardware sensor)
- [x] JSON/CSV export, delete-all-data, and unit tests (`npm test`, `npm run build`)

---

## Phase 1 – Today Screen Redesign, Navigation & Quick Actions (`Completed`)

**Goal:** Make Today the fast daily command center where common actions take seconds without leaving the screen.

### Navigation & Layout
- [x] 5 primary tabs: `Today`, `Habits`, `Food`, `Activity`, `Progress`
- [x] Rename `Workout` tab to `Activity` (housing Workouts, Steps, and Sleep)
- [x] Profile & Settings accessible from top-right avatar
- [x] Greeting, current date, date switcher (`<` / `>`), and daily completion progress ring
- [x] Water, Food, Activity, and Latest Weight summary cards on Today

### Today UX & Quick Actions
- [x] Automatically show only today's scheduled habits
- [x] Quick-action chips: `+ Water`, `+ Meal`, `+ Activity`, `+ Steps`, `+ Weight`, `Voice`
- [x] Order Today's habits by status & time (overdue habits near the top)
- [x] Highlight the next upcoming activity card
- [x] One-tap direct habit completion on Today (without opening a modal for simple Yes/No habits)
- [x] Collapsible "Completed" habits section to keep Today uncluttered

---

## Phase 2 – Simplify Habit Creation, Templates & Flexible Scheduling (`Completed`)

**Goal:** Remove friction from creating routines and support real-life flexible schedules.

### Categories & Routine Templates
- [x] Basic habit CRUD, pause/archive/delete, skip reasons, and scheduled-day streaks
- [x] Update predefined categories: `Morning routine`, `Health`, `Fitness`, `Nutrition`, `Personal development`, `Sleep`, `Other`
- [x] Ready-made habit routine templates (e.g., *Morning routine*, *Evening routine*, *Sleep routine*, *Workout routine*, *Hydration routine*, *Weight-loss routine*)
- [x] Duplicate an existing habit in one tap

### Flexible Scheduling & Tracking
- [x] Fixed schedule (time + selected weekdays)
- [x] Weekly frequency target (e.g., *Exercise 4 days per week*)
- [x] Daily quantity target with multiple completion entries per day (e.g., *Drink 2,500 ml water*)
- [x] Unscheduled / manual tracking (log anytime without overdue/missed state)
- [x] Habits without a specific time & flexible reminders
- [x] Weekly completion percentage & habit calendar view

---

## Phase 3 – Personal Food Library, Meal Presets & Smart Water Logging (`Not Started`)

**Goal:** Eliminate repetitive typing when logging regular meals and drinks.

### Food Library & Meal Presets
- [x] Meal logging by category (`Breakfast`, `Lunch`, `Evening snack`, `Dinner`, `Other snack`) with manual quantities
- [ ] Personal food library (save frequent foods like *Dosa*, *Idli*, *Rice*, *Cherupayar curry*, *Green gram dosa*, *Egg*, *Banana*, *Cucumber*, *Carrot*, *Tea*)
- [ ] One-tap **Meal Presets** (e.g., *"My usual breakfast"* = 2 dosas + green gram curry + tea) with quick quantity adjustment
- [ ] Auto-calculate clearly-labelled approximate calories from saved food library entries

### Water Tracking Improvements
- [x] Quick-add (`+200 ml`, `+250 ml`, `+500 ml`), Custom amount, Undo last, Daily target & remaining ml
- [ ] Waking-hours-only water reminders (avoid reminders during sleeping hours)

---

## Phase 4 – Workout Templates & Previous-Performance Comparison (`Not Started`)

**Goal:** Keep workout tracking practical and show strength/consistency progress at a glance.

- [x] Workout sessions, exercises (sets/reps/weight), reusable templates, and Planned Rest Day toggle
- [ ] Exercise library (save dumbbell, barbell, and bodyweight exercises)
- [ ] **Previous-performance comparison** inline during logging (*Previous: 5 kg × 10* vs. *Today: 5 kg × 12*)
- [ ] Rest timer between sets
- [ ] Workout calendar view & Personal Records (PRs)

---

## Phase 5 – One-Tap Voice Input & Natural-Language Parsing (`Not Started`)

**Goal:** Let users speak naturally to log water, meals, workouts, steps, sleep, or weight—always with confirmation before saving.

- [x] Prominent `Voice` button in header & placeholder modal
- [ ] Microphone permission flow & speech-to-text (Android SpeechRecognizer / Web Speech API)
- [ ] 3 modes: `Quick Record`, `Daily Summary`, `Food Log`
- [ ] Natural-language command extraction:
  - Water (*"I drank 500 ml water"*)
  - Food (*"I ate two dosas and green gram curry"*)
  - Workout (*"I completed chest and triceps workout"*)
  - Steps (*"I walked 3000 steps"*)
  - Sleep (*"I slept at 11 PM and woke at 7 AM"*)
  - Weight (*"My weight is 89 kg"*)
- [ ] Editable transcript + confirmation preview (never auto-save uncertain quantities, foods, or times)
- [ ] Voice journal history & English/Malayalam device testing

---

## Phase 6 – Smart Daily Summary, Reports & Notifications (`Not Started`)

**Goal:** Give clear, supportive daily and weekly insights without requiring manual chart analysis.

- [x] Weight Trajectory card, 7-day rolling average, `30D/90D/180D/All-Time` chart, and body measurements
- [ ] **Smart Daily Summary** end-of-day report (habits, water, workout, steps, meals) with supportive, non-judgmental tomorrow suggestions
- [ ] **Weekly & Monthly Reports:** Weight trend, habit completion %, workout consistency, avg daily steps, avg water intake, meal logging consistency, measurement changes
- [ ] Skip-reason analytics
- [ ] Android notification action buttons (e.g., *Mark Done* / *+250 ml* directly from notification)

---

## Phase 7 – Offline-First Sync, Widgets & Health Connect (`Not Started`)

**Goal:** Full offline reliability, background sync, and native Android ecosystem integrations.

- [ ] Offline-first local storage (IndexedDB / SQLite) + conflict-safe sync with Neon PostgreSQL & visible sync status
- [ ] Automatic scheduled backup
- [ ] Android home-screen widgets (Today routine, water, steps)
- [ ] Google Fit / Health Connect integration
- [ ] Custom themes, optional AI-based weekly insights, and subtle achievements

---

## Product Decisions to Confirm

1. **Feel:** Minimal / Detailed / Smart (adaptive)
2. **Primary Input:** Manual buttons / Mostly voice / Both voice and manual
3. **Automation Level:** Low / Moderate / High
4. **Primary Platform:** Android app / Mobile PWA / Android and Web
