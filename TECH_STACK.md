# DailyFit – Technology Stack & Architecture Reference

This document is the technical reference for **DailyFit**, a habit, fitness, nutrition, and weight-progress tracker built with **Vite + React + TypeScript + Capacitor** and backed by **Node.js + Express + Neon PostgreSQL**.

---

## 1. Platform & Build Environment

| Component | Version / Configuration |
|---|---|
| **Application ID** | `com.dailyfit.app` |
| **Frontend Framework** | React `19` + TypeScript + Vite |
| **Mobile Wrapper** | Capacitor `8` (`@capacitor/android`, `@capacitor/local-notifications`) |
| **Backend API** | Node.js + Express (`server/`) |
| **Database** | Neon PostgreSQL (`pg` driver, SSL required, `DATABASE_URL` in `server/.env`) |
| **Local Browser Dev** | Vite dev server (`http://localhost:5173`) + API server (`http://localhost:3001`) |
| **Android Build** | `npm run cap:build` (builds `dist/` and syncs to `android/`) |

---

## 2. Core Libraries & Features

| Area | Library / Technology | Purpose |
|---|---|---|
| **UI & Routing** | React `19`, `react-router-dom`, `lucide-react` | Calm light-first mobile UI, 5-tab bottom navigation |
| **Date & Time** | `date-fns` | Date formatting, local time handling, sleep & routine deltas |
| **Notifications** | `@capacitor/local-notifications` | Native Android notifications on phone + browser fallback |
| **Charts** | Custom responsive SVG chart | Weight trend (30/90/180/all-time) & target line |
| **Database** | Neon PostgreSQL (`pg`) | Persistent cloud-hosted Postgres tables auto-created on startup |
| **Export** | Client-side JSON & CSV download | Full JSON backup and CSV export |

---

## 3. Project Structure

```text
dailyFit/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── capacitor.config.json
├── server/
│   ├── .env                 # DATABASE_URL (git-ignored)
│   ├── db.js                # Neon PostgreSQL pool & schema initialization
│   └── index.js             # Express REST API (/api/*)
└── src/
    ├── main.tsx
    ├── App.tsx              # 5-tab bottom nav + Onboarding + Settings
    ├── index.css            # Calm light-first mobile styles
    ├── types/               # TypeScript models & enums
    ├── utils/
    │   ├── calculations.ts  # Streaks, midnight sleep, time deltas, unit conversion
    │   └── notifications.ts # Capacitor LocalNotifications + browser fallback
    ├── services/
    │   └── api.ts           # Typed REST client for /api/*
    └── screens/
        ├── OnboardingScreen.tsx
        ├── TodayScreen.tsx
        ├── HabitsScreen.tsx
        ├── FoodScreen.tsx
        ├── WorkoutScreen.tsx
        ├── ProgressScreen.tsx
        └── SettingsScreen.tsx
```
