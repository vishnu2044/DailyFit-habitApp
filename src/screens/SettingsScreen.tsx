import { useState } from 'react';
import { Bell, Database, KeyRound, LogOut, Sliders, TrendingUp, UserCog } from 'lucide-react';
import type { PublicUser } from '../services/auth';
import type { ReminderSettings, TimeFormatPref, UserProfile, WeightUnit } from '../types/models';
import { displayToKg, formatWeight, kgToDisplay } from '../utils/calculations';
import { requestNotificationPermission, sendTestNotification, syncNativeReminders } from '../utils/notifications';

interface Props {
  profile: UserProfile;
  currentUser: PublicUser;
  onSaveProfile: (p: Partial<UserProfile>) => Promise<void>;
  onUpdateAccount: (updates: { newUsername?: string; displayName: string; email: string }) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onExportJson: () => Promise<Record<string, unknown>>;
  onDeleteAll: () => Promise<void>;
}

export function SettingsScreen({
  profile,
  currentUser,
  onSaveProfile,
  onUpdateAccount,
  onChangePassword,
  onLogout,
  onExportJson,
  onDeleteAll
}: Props) {
  const [name, setName] = useState(profile.display_name);
  const [acctUsername, setAcctUsername] = useState(currentUser.username);
  const [acctDisplayName, setAcctDisplayName] = useState(currentUser.displayName);
  const [acctEmail, setAcctEmail] = useState(currentUser.email);
  const [editingAccount, setEditingAccount] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [accountMsg, setAccountMsg] = useState('');
  const [accountErr, setAccountErr] = useState('');
  const [unit, setUnit] = useState<WeightUnit>(profile.preferred_weight_unit);
  const [timeFmt, setTimeFmt] = useState<TimeFormatPref>(profile.preferred_time_format);
  const [lang, setLang] = useState(profile.preferred_language);
  const [targetDisplay, setTargetDisplay] = useState(
    kgToDisplay(profile.target_weight_kg, profile.preferred_weight_unit).toFixed(1)
  );
  const [editingGoals, setEditingGoals] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const rem: ReminderSettings = {
    wakeEnabled: Boolean(profile.reminders_json?.wakeEnabled),
    wakeMinutes: profile.reminders_json?.wakeMinutes ?? 7 * 60,
    mealEnabled: Boolean(profile.reminders_json?.mealEnabled),
    waterEnabled: Boolean(profile.reminders_json?.waterEnabled),
    workoutEnabled: Boolean(profile.reminders_json?.workoutEnabled),
    workoutMinutes: profile.reminders_json?.workoutMinutes ?? 8 * 60,
    sleepEnabled: Boolean(profile.reminders_json?.sleepEnabled),
    sleepMinutes: profile.reminders_json?.sleepMinutes ?? 23 * 60 + 30
  };
  const [reminders, setReminders] = useState<ReminderSettings>(rem);

  const toggleReminder = async (key: keyof ReminderSettings, checked: boolean) => {
    if (checked) await requestNotificationPermission();
    const next = { ...reminders, [key]: checked };
    setReminders(next);
    await onSaveProfile({ ...profile, reminders_json: next });
    await syncNativeReminders(next);
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = async () => {
    const data = await onExportJson();
    downloadFile(
      `dailyfit-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(data, null, 2),
      'application/json'
    );
    setStatusMsg('JSON backup downloaded.');
  };

  const handleExportCsv = async () => {
    const data = await onExportJson();
    const lines = ['type,date,name_or_category,value,unit,notes'];
    const weights = (data.weights as Array<{ measured_date: string; weight_kg: number; note: string }>) ?? [];
    for (const w of weights) {
      lines.push(`weight,${w.measured_date},body_weight,${w.weight_kg},kg,"${(w.note || '').replace(/"/g, "'")}"`);
    }
    const water = (data.waterLogs as Array<{ log_date: string; amount_ml: number }>) ?? [];
    for (const w of water) {
      lines.push(`water,${w.log_date},water,${w.amount_ml},ml,`);
    }
    const meals = (data.meals as Array<{ meal_date: string; meal_type: string; food_name: string | null; quantity: number | null; unit: string | null }>) ?? [];
    for (const m of meals) {
      if (m.food_name) {
        lines.push(`food,${m.meal_date},${m.meal_type}:${m.food_name},${m.quantity ?? 1},${m.unit ?? ''},`);
      }
    }
    downloadFile(
      `dailyfit-export-${new Date().toISOString().slice(0, 10)}.csv`,
      lines.join('\n'),
      'text/csv'
    );
    setStatusMsg('CSV exported.');
  };

  const totalToLose = Math.abs(profile.starting_weight_kg - profile.target_weight_kg);
  const pct = totalToLose > 0
    ? Math.min(100, Math.round((Math.abs(profile.starting_weight_kg - profile.current_weight_kg) / totalToLose) * 100))
    : 0;

  return (
    <div className="page">
      {/* Profile Header */}
      <div className="card">
        <div className="space-between">
          <div className="row">
            <div className="avatar-btn" style={{ width: 52, height: 52, fontSize: 20 }}>
              {(profile.display_name?.[0] ?? 'D').toUpperCase()}
            </div>
            <div>
              <div className="row">
                <strong style={{ fontSize: 18 }}>{profile.display_name || 'DailyFit User'}</strong>
                <span className="pill pill-mint">@{currentUser.username}</span>
              </div>
              <p className="muted">
                {currentUser.email ? `${currentUser.email} • ` : ''}Private Local Account
              </p>
            </div>
          </div>
          <button className="btn btn-outline btn-sm" onClick={onLogout}>
            <LogOut size={14} /> Log Out
          </button>
        </div>
      </div>

      {/* Account & Security */}
      <div className="card">
        <div className="space-between">
          <div className="row">
            <UserCog size={18} color="var(--primary)" />
            <h2>Account &amp; Security</h2>
          </div>
        </div>

        <div className="grid-2">
          <button
            className="btn btn-tonal btn-sm"
            onClick={() => {
              setEditingAccount(!editingAccount);
              setChangingPassword(false);
              setAccountErr('');
              setAccountMsg('');
            }}
          >
            <UserCog size={14} /> {editingAccount ? 'Close Edit' : 'Edit Details'}
          </button>
          <button
            className="btn btn-tonal btn-sm"
            onClick={() => {
              setChangingPassword(!changingPassword);
              setEditingAccount(false);
              setAccountErr('');
              setAccountMsg('');
            }}
          >
            <KeyRound size={14} /> {changingPassword ? 'Close Password' : 'Change Password'}
          </button>
        </div>

        {editingAccount && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="field">
              <label className="field-label">Username</label>
              <input
                className="input"
                autoCapitalize="none"
                autoCorrect="off"
                value={acctUsername}
                onChange={(e) => setAcctUsername(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Display Name</label>
              <input
                className="input"
                value={acctDisplayName}
                onChange={(e) => setAcctDisplayName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Email (optional)</label>
              <input
                className="input"
                type="email"
                placeholder="you@example.com"
                value={acctEmail}
                onChange={(e) => setAcctEmail(e.target.value)}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={async () => {
                setAccountErr('');
                setAccountMsg('');
                try {
                  await onUpdateAccount({
                    newUsername: acctUsername,
                    displayName: acctDisplayName,
                    email: acctEmail
                  });
                  setName(acctDisplayName.trim());
                  setEditingAccount(false);
                  setAccountMsg('Account details updated.');
                } catch (err) {
                  setAccountErr(err instanceof Error ? err.message : 'Failed to update account.');
                }
              }}
            >
              Save Account Details
            </button>
          </div>
        )}

        {changingPassword && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="field">
              <label className="field-label">Current Password</label>
              <input
                className="input"
                type="password"
                value={curPassword}
                onChange={(e) => setCurPassword(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">New Password</label>
              <input
                className="input"
                type="password"
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Confirm New Password</label>
              <input
                className="input"
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={async () => {
                setAccountErr('');
                setAccountMsg('');
                if (newPassword !== confirmNewPassword) {
                  setAccountErr('New passwords do not match.');
                  return;
                }
                try {
                  await onChangePassword(curPassword, newPassword);
                  setCurPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setChangingPassword(false);
                  setAccountMsg('Password changed successfully.');
                } catch (err) {
                  setAccountErr(err instanceof Error ? err.message : 'Failed to change password.');
                }
              }}
            >
              Update Password
            </button>
          </div>
        )}

        {accountErr && (
          <div
            className="soft-tile"
            style={{ background: 'var(--danger-soft)', border: '1px solid #5c2626', color: 'var(--danger)', fontSize: 13 }}
          >
            {accountErr}
          </div>
        )}
        {accountMsg && <p className="muted" style={{ color: 'var(--primary-text)' }}>{accountMsg}</p>}
      </div>

      {/* Biometrics & Goals */}
      <div className="card">
        <div className="space-between">
          <div className="row">
            <TrendingUp size={18} color="var(--primary)" />
            <h2>Biometrics &amp; Goals</h2>
          </div>
          <button className="btn btn-tonal btn-sm" onClick={() => setEditingGoals(!editingGoals)}>
            {editingGoals ? 'Close' : 'Edit Goal'}
          </button>
        </div>

        <div className="grid-2">
          <div className="soft-tile">
            <div className="muted" style={{ fontSize: 11 }}>HEIGHT</div>
            <div style={{ fontSize: 18, fontWeight: 750 }}>{profile.height_cm} cm</div>
          </div>
          <div className="soft-tile">
            <div className="muted" style={{ fontSize: 11 }}>STARTING WEIGHT</div>
            <div style={{ fontSize: 18, fontWeight: 750 }}>{formatWeight(profile.starting_weight_kg, unit)}</div>
          </div>
        </div>

        <div className="mint-tile">
          <div className="space-between">
            <div>
              <div className="muted" style={{ fontSize: 11 }}>CURRENT WEIGHT</div>
              <div style={{ fontSize: 18, fontWeight: 750, color: 'var(--primary)' }}>
                {formatWeight(profile.current_weight_kg, unit)}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="muted" style={{ fontSize: 11 }}>TARGET GOAL</div>
              <div style={{ fontSize: 18, fontWeight: 750 }}>{formatWeight(profile.target_weight_kg, unit)}</div>
            </div>
          </div>
          <div className="progress-track" style={{ marginTop: 8 }}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {editingGoals && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="field">
              <label className="field-label">Display Name</label>
              <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label className="field-label">Target Weight ({unit})</label>
              <input
                className="input"
                type="number"
                step="0.1"
                placeholder={`Target (${unit})`}
                value={targetDisplay}
                onChange={(e) => setTargetDisplay(e.target.value)}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={async () => {
                const tgt = Number(targetDisplay);
                if (!tgt || tgt <= 0) return;
                await onSaveProfile({
                  ...profile,
                  display_name: name.trim(),
                  target_weight_kg: displayToKg(tgt, unit),
                  preferred_weight_unit: unit,
                  preferred_time_format: timeFmt,
                  preferred_language: lang
                });
                setEditingGoals(false);
                setStatusMsg('Profile & goals saved.');
              }}
            >
              Save Changes
            </button>
          </div>
        )}
      </div>

      {/* App Preferences */}
      <div className="card">
        <div className="row">
          <Sliders size={18} color="var(--primary)" />
          <h2>App Preferences</h2>
        </div>

        <p className="muted">Measurement Units</p>
        <div className="segmented">
          <button
            className={`segmented-btn ${unit === 'kg' ? 'active' : ''}`}
            onClick={async () => {
              setUnit('kg');
              await onSaveProfile({ ...profile, preferred_weight_unit: 'kg' });
            }}
          >
            Metric (kg, cm, ml)
          </button>
          <button
            className={`segmented-btn ${unit === 'lb' ? 'active' : ''}`}
            onClick={async () => {
              setUnit('lb');
              await onSaveProfile({ ...profile, preferred_weight_unit: 'lb' });
            }}
          >
            Imperial (lb)
          </button>
        </div>

        <p className="muted">Time Format</p>
        <div className="segmented">
          <button
            className={`segmented-btn ${timeFmt === '24h' ? 'active' : ''}`}
            onClick={async () => {
              setTimeFmt('24h');
              await onSaveProfile({ ...profile, preferred_time_format: '24h' });
            }}
          >
            24-hour
          </button>
          <button
            className={`segmented-btn ${timeFmt === '12h' ? 'active' : ''}`}
            onClick={async () => {
              setTimeFmt('12h');
              await onSaveProfile({ ...profile, preferred_time_format: '12h' });
            }}
          >
            12-hour
          </button>
        </div>

        <p className="muted">Language</p>
        <select
          value={lang}
          onChange={async (e) => {
            setLang(e.target.value);
            await onSaveProfile({ ...profile, preferred_language: e.target.value });
          }}
        >
          <option value="en">English</option>
          <option value="ml">Malayalam</option>
        </select>
      </div>

      {/* Reminders */}
      <div className="card">
        <div className="row">
          <Bell size={18} color="var(--primary)" />
          <h2>Reminders &amp; Notifications</h2>
        </div>
        <p className="muted" style={{ fontSize: 12 }}>
          Native Android notifications when built via Capacitor. Battery optimization may affect exact timing.
        </p>
        {(
          [
            ['wakeEnabled', 'Daily Morning Habit Reminder', '07:00 AM'],
            ['waterEnabled', 'Water Intake Nudges', '9:00 AM, 11:30 AM, 2:00 PM, 4:30 PM, 7:00 PM, 9:00 PM'],
            ['mealEnabled', 'Meal Check-in', '01:00 PM'],
            ['workoutEnabled', 'Workout Routine', '08:00 AM'],
            ['sleepEnabled', 'Evening Sleep Wind-down', '11:30 PM']
          ] as [keyof ReminderSettings, string, string][]
        ).map(([key, label, sub]) => (
          <div className="soft-tile space-between" key={key}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{label}</div>
              <div className="muted" style={{ fontSize: 12 }}>{sub}</div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={Boolean(reminders[key])}
                onChange={(e) => toggleReminder(key, e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>
        ))}
        <button
          className="btn btn-tonal"
          onClick={async () => {
            const res = await sendTestNotification();
            setStatusMsg(res.message);
          }}
        >
          <Bell size={15} /> Send Test Notification (3s)
        </button>
        {statusMsg && <p className="muted">{statusMsg}</p>}
      </div>

      {/* Data Management */}
      <div className="card">
        <div className="row">
          <Database size={18} color="var(--primary)" />
          <h2>Data Management</h2>
        </div>
        <div className="grid-2">
          <button className="btn btn-outline" onClick={handleExportJson}>Export JSON</button>
          <button className="btn btn-outline" onClick={handleExportCsv}>Export CSV</button>
        </div>
        {statusMsg && <p className="muted">{statusMsg}</p>}

        <div className="soft-tile" style={{ background: 'var(--danger-soft)', border: '1px solid #5c2626' }}>
          <strong style={{ color: 'var(--danger)', fontSize: 14 }}>Danger Zone</strong>
          <p className="muted" style={{ marginTop: 4, marginBottom: 8 }}>
            Permanently erase all habits, meals, workouts, steps, and weight logs for @{currentUser.username}.
          </p>
          <button className="btn btn-danger-soft" style={{ width: '100%' }} onClick={() => setConfirmDelete(true)}>
            Delete All Data
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Delete all data?</h2>
            <p className="muted">This permanently removes all records from the database.</p>
            <div className="space-between">
              <button className="btn btn-outline" onClick={() => setConfirmDelete(false)}>Cancel</button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  await onDeleteAll();
                  setConfirmDelete(false);
                }}
              >
                Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
