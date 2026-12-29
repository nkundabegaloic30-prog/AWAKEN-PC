import React, { useEffect, useState } from 'react';
import { Download, HardDrive, Info, RefreshCw, RotateCcw, Save, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const ACCENT_OPTIONS = ['#B7F34A', '#75D6A0', '#5CC8E8', '#E8B65C'];

export const Settings: React.FC = () => {
  const { data, bridge, setData, pushNotification } = useApp();
  const [appInfo, setAppInfo] = useState<{
    version: string;
    platform: string;
    arch: string;
    userDataPath: string;
  } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  const [form, setForm] = useState(data?.settings);

  useEffect(() => {
    if (data?.settings) setForm(data.settings);
  }, [data?.settings]);

  useEffect(() => {
    void bridge.getAppInfo().then(setAppInfo);
  }, [bridge]);

  if (!data || !form) return null;

  const saveSettings = async (next = form) => {
    const snap = await bridge.updateSettings(next);
    setData(snap);
    pushNotification('Settings Saved', 'Your preferences have been persisted locally.', 'success');
  };

  const handleExport = async () => {
    const res = await bridge.exportData();
    if (!res.canceled) {
      pushNotification('Data Exported', `Saved to ${res.filePath}`, 'success');
    }
  };

  const handleImport = async () => {
    try {
      const res = await bridge.importData();
      if (!res.canceled && res.snapshot) {
        setData(res.snapshot);
        pushNotification('Data Imported', 'Training data restored from JSON.', 'success');
      }
    } catch (err) {
      pushNotification('Import Error', err instanceof Error ? err.message : 'Invalid JSON', 'error');
    }
  };

  const handleBackup = async () => {
    const res = await bridge.createBackup();
    if (!res.canceled) {
      pushNotification('Backup Created', `SQLite backup saved to ${res.filePath}`, 'success');
    }
  };

  const handleRestore = async () => {
    try {
      const res = await bridge.restoreBackup();
      if (!res.canceled && res.snapshot) {
        setData(res.snapshot);
        pushNotification('Backup Restored', 'Database restored successfully.', 'success');
      }
    } catch (err) {
      pushNotification('Restore Failed', err instanceof Error ? err.message : 'Invalid backup', 'error');
    }
  };

  const handleResetAll = async () => {
    const snap = await bridge.resetAllData();
    setData(snap);
    setResetOpen(false);
    pushNotification('Application Reset', 'All training data has been reset.', 'warning');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-main)]">Settings</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Configure appearance, training defaults, local backups, and application preferences
        </p>
      </div>

      {/* Appearance */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <h2 className="text-sm font-bold text-[var(--text-main)]">Appearance</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-[var(--text-muted)]">Theme Mode</label>
            <div className="flex gap-2">
              {(['dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => {
                    const next = { ...form, themeMode: mode };
                    setForm(next);
                    void saveSettings(next);
                  }}
                  className={`flex-1 rounded-xl border py-2 text-xs font-semibold capitalize ${
                    form.themeMode === mode
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-muted)]'
                  }`}
                >
                  {mode} Mode
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[var(--text-muted)]">Accent Color</label>
            <div className="flex items-center gap-2.5">
              {ACCENT_OPTIONS.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    const next = { ...form, accentColor: c };
                    setForm(next);
                    void saveSettings(next);
                  }}
                  className={`h-8 w-8 rounded-xl border-2 ${
                    form.accentColor === c ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">
              Interface Scale: {Math.round(form.uiScale * 100)}%
            </label>
            <input
              type="range"
              min={0.9}
              max={1.15}
              step={0.05}
              value={form.uiScale}
              onChange={(e) => setForm({ ...form, uiScale: Number(e.target.value) })}
              className="w-full accent-[#B7F34A]"
            />
          </div>
          <label className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-2.5 text-xs">
            <span>Enable Smooth Animations</span>
            <input
              type="checkbox"
              checked={form.animationsEnabled}
              onChange={(e) => setForm({ ...form, animationsEnabled: e.target.checked })}
              className="accent-[#B7F34A]"
            />
          </label>
        </div>
      </div>

      {/* Training Preferences */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <h2 className="text-sm font-bold text-[var(--text-main)]">Training & Audio</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">Default Rest (sec)</label>
            <input
              type="number"
              min={15}
              max={300}
              step={5}
              value={form.defaultRestSec}
              onChange={(e) => setForm({ ...form, defaultRestSec: Number(e.target.value) })}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">Default Duration (min)</label>
            <input
              type="number"
              min={10}
              max={120}
              step={5}
              value={form.defaultDurationMin}
              onChange={(e) => setForm({ ...form, defaultDurationMin: Number(e.target.value) })}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-muted)]">Reminder Time</label>
            <input
              type="time"
              value={form.reminderTime}
              onChange={(e) => setForm({ ...form, reminderTime: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3.5 py-2.5 text-xs">
            <span>Training Reminders</span>
            <input
              type="checkbox"
              checked={form.remindersEnabled}
              onChange={(e) => setForm({ ...form, remindersEnabled: e.target.checked })}
              className="accent-[#B7F34A]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3.5 py-2.5 text-xs">
            <span>Timer Sound Chimes</span>
            <input
              type="checkbox"
              checked={form.soundEnabled}
              onChange={(e) => setForm({ ...form, soundEnabled: e.target.checked })}
              className="accent-[#B7F34A]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3.5 py-2.5 text-xs">
            <span>Launch at Windows Startup</span>
            <input
              type="checkbox"
              checked={form.launchAtStartup}
              onChange={(e) => setForm({ ...form, launchAtStartup: e.target.checked })}
              className="accent-[#B7F34A]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => void saveSettings(form)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[#090B0F]"
          >
            <Save size={14} /> Save Preferences
          </button>
        </div>
      </div>

      {/* Data, Backup & Restore */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
        <h2 className="text-sm font-bold text-[var(--text-main)]">Data Management & Backups</h2>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-2 text-xs font-medium hover:border-[var(--accent-primary)]"
          >
            <Download size={14} /> Export Data (JSON)
          </button>
          <button
            onClick={() => void handleImport()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-2 text-xs font-medium hover:border-[var(--accent-primary)]"
          >
            <Upload size={14} /> Import Data (JSON)
          </button>
          <button
            onClick={() => void handleBackup()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#75D6A0]/40 bg-[#75D6A0]/10 px-4 py-2 text-xs font-medium text-[#75D6A0]"
          >
            <HardDrive size={14} /> Create SQLite Backup
          </button>
          <button
            onClick={() => void handleRestore()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#5CC8E8]/40 bg-[#5CC8E8]/10 px-4 py-2 text-xs font-medium text-[#5CC8E8]"
          >
            <RefreshCw size={14} /> Restore SQLite Backup
          </button>
          <button
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E36D6D]/40 bg-[#E36D6D]/10 px-4 py-2 text-xs font-medium text-[#E36D6D]"
          >
            <RotateCcw size={14} /> Reset Application Data
          </button>
        </div>
      </div>

      {/* About AWAKEN */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info size={18} className="mt-0.5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                AWAKEN PC v{appInfo?.version || '1.0.0'}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Build Strength. Master Movement. Awaken Your Potential. • Offline-first SQLite & Local Vision.
              </p>
              {appInfo && (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Database location: {appInfo.userDataPath}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={() =>
              setUpdateMsg(
                `AWAKEN PC v${appInfo?.version || '1.0.0'} is running in offline standalone mode. No external update server is required.`
              )
            }
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-2 text-xs font-medium"
          >
            Check for Updates
          </button>
        </div>
        {updateMsg && <p className="mt-3 text-xs text-[#75D6A0]">{updateMsg}</p>}
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Reset All Application Data"
        message="This will permanently erase your training history, XP, achievements, custom workouts, and skill tree progress. Consider creating a backup first."
        confirmLabel="Reset Everything"
        onConfirm={() => void handleResetAll()}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
};
