import type { Habit } from '../types/models';

export interface RoutineTemplatePack {
  id: string;
  name: string;
  description: string;
  habits: Array<Omit<Habit, 'id'>>;
}

export const ROUTINE_TEMPLATE_PACKS: RoutineTemplatePack[] = [
  {
    id: 'morning',
    name: 'Morning Routine',
    description: 'Wake up, hydrate, move, shower, and eat breakfast',
    habits: [
      {
        name: 'Wake up by 7:00 AM',
        description: 'Consistent wake-up time',
        category: 'Morning routine',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: 7 * 60,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: 7 * 60,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Drink 500 ml water',
        description: 'Morning hydration',
        category: 'Morning routine',
        tracking_type: 'numeric',
        target_value: 500,
        target_unit: 'ml',
        planned_time_minutes: 7 * 60 + 15,
        repeat_days_mask: 127,
        schedule_type: 'daily_quantity',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Morning exercise',
        description: '20-30 min movement',
        category: 'Fitness',
        tracking_type: 'duration',
        target_value: 20,
        target_unit: 'min',
        planned_time_minutes: 7 * 60 + 30,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Shower',
        description: '',
        category: 'Morning routine',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: 8 * 60 + 15,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Healthy breakfast',
        description: '',
        category: 'Nutrition',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: 9 * 60,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      }
    ]
  },
  {
    id: 'evening',
    name: 'Evening Routine',
    description: 'Light dinner and calm wind-down',
    habits: [
      {
        name: 'Dinner before 8:30 PM',
        description: '',
        category: 'Nutrition',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: 20 * 60 + 30,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Prepare tomorrow’s clothes/plan',
        description: '',
        category: 'Personal development',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: 22 * 60,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      }
    ]
  },
  {
    id: 'sleep',
    name: 'Sleep Routine',
    description: 'Better sleep consistency',
    habits: [
      {
        name: 'No caffeine after 4:00 PM',
        description: '',
        category: 'Sleep',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'unscheduled',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'In bed by 11:30 PM',
        description: '',
        category: 'Sleep',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: 23 * 60 + 30,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      }
    ]
  },
  {
    id: 'workout',
    name: '3-Day Workout Split (Day-by-Day)',
    description: 'Auto-rotates Day 1 (Upper) → Day 2 (Legs) → Day 3 (Back & Biceps)',
    habits: [
      {
        name: 'Daily Workout Split (Day 1 → Day 2 → Day 3)',
        description: 'Day 1: Shoulder/Chest/Triceps · Day 2: Legs · Day 3: Back/Biceps',
        category: 'Fitness',
        tracking_type: 'duration',
        target_value: 50,
        target_unit: 'min',
        planned_time_minutes: 8 * 60,
        repeat_days_mask: 127,
        schedule_type: 'rotating_split',
        weekly_target_days: 6,
        reminder_enabled: false,
        reminder_time_minutes: 8 * 60,
        is_active: true,
        is_archived: false
      }
    ]
  },
  {
    id: 'health_core',
    name: 'Daily Health Habits',
    description: 'Essential daily habits for energy, hydration, and weight loss',
    habits: [
      {
        name: 'Morning sunlight & breathing (5 min)',
        description: 'Step outside after waking up',
        category: 'Health',
        tracking_type: 'duration',
        target_value: 5,
        target_unit: 'min',
        planned_time_minutes: 7 * 60 + 20,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Walk 20 minutes / 10k steps',
        description: 'Daily steady movement',
        category: 'Health',
        tracking_type: 'duration',
        target_value: 20,
        target_unit: 'min',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'unscheduled',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Avoid sugary drinks',
        description: 'Zero soda or added sugar beverages',
        category: 'Nutrition',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'unscheduled',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Sleep 7.5+ hours',
        description: 'Consistent recovery sleep',
        category: 'Sleep',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'fixed',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      }
    ]
  },
  {
    id: 'hydration',
    name: 'Hydration Routine',
    description: 'Daily water target with multiple logs',
    habits: [
      {
        name: 'Drink 2,500 ml water',
        description: 'Log glasses/bottles throughout the day',
        category: 'Health',
        tracking_type: 'numeric',
        target_value: 2500,
        target_unit: 'ml',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'daily_quantity',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      }
    ]
  },
  {
    id: 'weight_loss',
    name: 'Weight-Loss Routine',
    description: 'Sustainable daily fat-loss habits',
    habits: [
      {
        name: 'Avoid sugary drinks',
        description: '',
        category: 'Nutrition',
        tracking_type: 'yes_no',
        target_value: null,
        target_unit: '',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'unscheduled',
        weekly_target_days: 7,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      },
      {
        name: 'Walk 20 minutes',
        description: '',
        category: 'Fitness',
        tracking_type: 'duration',
        target_value: 20,
        target_unit: 'min',
        planned_time_minutes: null,
        repeat_days_mask: 127,
        schedule_type: 'weekly_frequency',
        weekly_target_days: 5,
        reminder_enabled: false,
        reminder_time_minutes: null,
        is_active: true,
        is_archived: false
      }
    ]
  }
];
