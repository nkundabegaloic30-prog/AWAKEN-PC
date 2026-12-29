import React, { useState } from 'react';
import { Award, Check, Save, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RankBadge } from '../components/ui/RankBadge';

const AVATARS = [
  { id: 'crest-1', label: 'Vanguard', color: '#B7F34A' },
  { id: 'crest-2', label: 'Emerald', color: '#75D6A0' },
  { id: 'crest-3', label: 'Aether', color: '#5CC8E8' },
  { id: 'crest-4', label: 'Solar', color: '#E8B65C' },
];

const THEMES = ['obsidian', 'midnight', 'slate'];
const EQUIPMENT_LIST = ['None', 'Floor Mat', 'Pull-up Bar', 'Parallettes', 'Resistance Band', 'Bench or Box'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const Profile: React.FC = () => {
  const { data, bridge, setData, pushNotification } = useApp();
  const user = data?.user;

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [avatarId, setAvatarId] = useState(user?.avatarId || 'crest-1');
  const [profileTheme, setProfileTheme] = useState(user?.profileTheme || 'obsidian');
  const [experienceLevel, setExperienceLevel] = useState(user?.experienceLevel || 'Beginner');
  const [preferredDays, setPreferredDays] = useState<string[]>(user?.preferredDays || ['Mon', 'Wed', 'Fri']);
  const [availableEquipment, setAvailableEquipment] = useState<string[]>(
    user?.availableEquipment || ['None']
  );
  const [preferredDurationMin, setPreferredDurationMin] = useState(user?.preferredDurationMin || 30);

  if (!data || !user) return null;

  const unlockedAchievements = data.achievements.filter((a) => a.unlocked);
  const completedSessions = data.sessions.filter((s) => s.status === 'completed');

  const toggleArr = (arr: string[], item: string, setter: (v: string[]) => void) => {
    if (arr.includes(item)) {
      if (arr.length > 1) setter(arr.filter((x) => x !== item));
    } else {
      setter([...arr, item]);
    }
  };

  const handleSave = async () => {
    const snap = await bridge.updateProfile({
      displayName: displayName.trim() || 'Athlete',
      avatarId,
      profileTheme,
      experienceLevel,
      trainingGoals: user.trainingGoals,
      preferredDays,
      availableEquipment,
      preferredDurationMin,
    });
    setData(snap);
    pushNotification('Profile Updated', 'Your athlete profile changes have been saved.', 'success');
  };

  const activeAvatar = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl text-[#090B0F] shadow-lg"
            style={{ backgroundColor: activeAvatar.color }}
          >
            <Shield size={30} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-[var(--text-main)]">{user.displayName}</h1>
              <RankBadge xp={user.xp} />
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {user.xp} Total XP • {completedSessions.length} Workouts • {unlockedAchievements.length} Achievements
            </p>
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-5">
        <h2 className="text-base font-bold text-[var(--text-main)]">Personalization & Preferences</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Username</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Experience</label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Novice">Novice</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">Profile Theme</label>
            <select
              value={profileTheme}
              onChange={(e) => setProfileTheme(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-sm capitalize"
            >
              {THEMES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-[var(--text-muted)]">Avatar Crest</label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {AVATARS.map((av) => (
              <button
                key={av.id}
                onClick={() => setAvatarId(av.id)}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs ${
                  avatarId === av.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)]'
                }`}
              >
                <span
                  className="h-6 w-6 rounded-lg"
                  style={{ backgroundColor: av.color }}
                />
                <span>{av.label}</span>
                {avatarId === av.id && <Check size={14} className="ml-auto text-[var(--accent-primary)]" />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-[var(--text-muted)]">Training Days</label>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => (
              <button
                key={d}
                onClick={() => toggleArr(preferredDays, d, setPreferredDays)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  preferredDays.includes(d)
                    ? 'border-[#75D6A0] bg-[#75D6A0]/15 text-[#75D6A0]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-muted)]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-[var(--text-muted)]">
            Available Equipment
          </label>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT_LIST.map((eq) => (
              <button
                key={eq}
                onClick={() => toggleArr(availableEquipment, eq, setAvailableEquipment)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  availableEquipment.includes(eq)
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-muted)]'
                }`}
              >
                {eq}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
            Preferred Session Duration: {preferredDurationMin} min
          </label>
          <input
            type="range"
            min={15}
            max={75}
            step={5}
            value={preferredDurationMin}
            onChange={(e) => setPreferredDurationMin(Number(e.target.value))}
            className="w-full max-w-sm accent-[#B7F34A]"
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[#090B0F]"
          >
            <Save size={14} /> Save Profile
          </button>
        </div>
      </div>

      {/* Unlocked Achievements Summary */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
        <h2 className="mb-3 text-sm font-bold text-[var(--text-main)]">
          Earned Achievements ({unlockedAchievements.length})
        </h2>
        {unlockedAchievements.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No achievements unlocked yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unlockedAchievements.map((a) => (
              <span
                key={a.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1.5 text-xs font-medium text-[#B7F34A]"
              >
                <Award size={13} /> {a.title}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
