import React, { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, Shield, Sparkles, Upload, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';

const AVATARS = [
  { id: 'crest-1', label: 'Vanguard', color: '#B7F34A' },
  { id: 'crest-2', label: 'Emerald', color: '#75D6A0' },
  { id: 'crest-3', label: 'Aether', color: '#5CC8E8' },
  { id: 'crest-4', label: 'Solar', color: '#E8B65C' },
];

const GOALS = ['Build Foundational Strength', 'Master Bodyweight Skills', 'Improve Mobility & Control', 'Build Consistent Habits'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EQUIPMENT = ['None', 'Floor Mat', 'Pull-up Bar', 'Parallettes', 'Resistance Band', 'Bench or Box'];

export const Onboarding: React.FC = () => {
  const { bridge, setData, pushNotification } = useApp();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [displayName, setDisplayName] = useState('');
  const [avatarId, setAvatarId] = useState('crest-1');
  const [experienceLevel, setExperienceLevel] = useState('Beginner');
  const [trainingGoals, setTrainingGoals] = useState<string[]>(['Build Foundational Strength']);
  const [preferredDays, setPreferredDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [availableEquipment, setAvailableEquipment] = useState<string[]>(['None', 'Floor Mat']);
  const [preferredDurationMin, setPreferredDurationMin] = useState(30);
  const [assessment, setAssessment] = useState<Record<string, string>>({
    pushups: 'Learning basics',
    pullups: 'Not yet',
    squats: 'Comfortable',
    planks: '20-30s',
    core: 'Beginner',
    mobility: 'Moderate',
  });
  const [submitting, setSubmitting] = useState(false);

  const toggleItem = (list: string[], item: string, setter: (v: string[]) => void) => {
    if (list.includes(item)) {
      if (list.length > 1) setter(list.filter((x) => x !== item));
    } else {
      setter([...list, item]);
    }
  };

  const handleImportExisting = async () => {
    try {
      const res = await bridge.importData();
      if (!res.canceled && res.snapshot) {
        setData(res.snapshot);
        pushNotification('Account Restored', 'Your AWAKEN profile and progress have been loaded.', 'success');
      }
    } catch (err) {
      pushNotification('Import Failed', err instanceof Error ? err.message : 'Invalid file', 'error');
    }
  };

  const handleFinish = async () => {
    setSubmitting(true);
    try {
      const snap = await bridge.completeOnboarding({
        displayName: displayName.trim() || 'Athlete',
        avatarId,
        experienceLevel,
        trainingGoals,
        preferredDays,
        availableEquipment,
        preferredDurationMin,
        assessmentData: assessment,
      });
      setData(snap);
      pushNotification('Welcome to AWAKEN', 'Your personalized training dashboard is ready.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090B0F] p-6 text-[#F4F6F8]">
      <div className="w-full max-w-3xl rounded-3xl border border-[#252D38] bg-[#11151C] p-8 shadow-2xl">
        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="py-8 text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#B7F34A] to-[#75D6A0] text-[#090B0F] shadow-lg">
              <Zap size={32} strokeWidth={2.5} />
            </div>
            <h1 className="text-4xl font-bold tracking-wider">AWAKEN</h1>
            <p className="mt-3 text-base text-[#87909D]">
              Build your strength one movement at a time.
            </p>
            <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-[#87909D]">
              Offline-first calisthenics progression system with interactive skill trees, structured workouts,
              and local AI movement coaching.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B7F34A] px-7 py-3 text-sm font-semibold text-[#090B0F] transition hover:opacity-90"
              >
                <span>Begin Your Journey</span>
                <ArrowRight size={16} />
              </button>
              <button
                onClick={handleImportExisting}
                className="inline-flex items-center gap-2 rounded-xl border border-[#252D38] bg-[#171D26] px-6 py-3 text-sm font-medium text-[#F4F6F8] transition hover:border-[#B7F34A]/50"
              >
                <Upload size={16} />
                <span>I Already Have an Account</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Profile Setup */}
        {step === 2 && (
          <div>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold tracking-widest text-[#B7F34A] uppercase">
                  Step 1 of 3
                </span>
                <h2 className="mt-1 text-2xl font-bold">Profile Setup</h2>
              </div>
              <button
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs text-[#87909D] hover:text-white"
              >
                <ChevronLeft size={14} /> Back
              </button>
            </div>

            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#87909D]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-[#252D38] bg-[#090B0F] px-3.5 py-2.5 text-sm focus:border-[#B7F34A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#87909D]">
                    Training Experience
                  </label>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full rounded-xl border border-[#252D38] bg-[#090B0F] px-3.5 py-2.5 text-sm focus:border-[#B7F34A] focus:outline-none"
                  >
                    <option value="Beginner">Beginner (0–6 months)</option>
                    <option value="Novice">Novice (6–18 months)</option>
                    <option value="Intermediate">Intermediate (1.5+ years)</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#87909D]">Select Avatar</label>
                <div className="grid grid-cols-4 gap-3">
                  {AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        avatarId === av.id
                          ? 'border-[#B7F34A] bg-[#B7F34A]/10'
                          : 'border-[#252D38] bg-[#171D26]'
                      }`}
                    >
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#090B0F]"
                        style={{ backgroundColor: av.color }}
                      >
                        <Shield size={16} />
                      </div>
                      <span className="text-xs font-medium">{av.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#87909D]">Training Goals</label>
                <div className="flex flex-wrap gap-2">
                  {GOALS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleItem(trainingGoals, g, setTrainingGoals)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        trainingGoals.includes(g)
                          ? 'border-[#B7F34A] bg-[#B7F34A]/15 text-[#B7F34A]'
                          : 'border-[#252D38] bg-[#171D26] text-[#87909D]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium text-[#87909D]">
                    Preferred Training Days
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DAYS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleItem(preferredDays, d, setPreferredDays)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                          preferredDays.includes(d)
                            ? 'border-[#75D6A0] bg-[#75D6A0]/15 text-[#75D6A0]'
                            : 'border-[#252D38] bg-[#171D26] text-[#87909D]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-xs font-medium text-[#87909D]">
                    Preferred Workout Duration: <span className="text-white">{preferredDurationMin} min</span>
                  </label>
                  <input
                    type="range"
                    min={15}
                    max={75}
                    step={5}
                    value={preferredDurationMin}
                    onChange={(e) => setPreferredDurationMin(Number(e.target.value))}
                    className="w-full accent-[#B7F34A]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#87909D]">
                  Available Equipment
                </label>
                <div className="flex flex-wrap gap-2">
                  {EQUIPMENT.map((eq) => (
                    <button
                      key={eq}
                      type="button"
                      onClick={() => toggleItem(availableEquipment, eq, setAvailableEquipment)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
                        availableEquipment.includes(eq)
                          ? 'border-[#B7F34A] bg-[#B7F34A]/15 text-[#B7F34A]'
                          : 'border-[#252D38] bg-[#171D26] text-[#87909D]'
                      }`}
                    >
                      {eq}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-7 flex justify-end">
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B7F34A] px-6 py-2.5 text-sm font-semibold text-[#090B0F]"
              >
                Continue to Assessment <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Training Assessment */}
        {step === 3 && (
          <div>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold tracking-widest text-[#B7F34A] uppercase">
                  Step 2 of 3 (Optional)
                </span>
                <h2 className="mt-1 text-2xl font-bold">Movement Familiarity</h2>
                <p className="mt-1 text-xs text-[#87909D]">
                  No physical test required. Tell us your current comfort level so we can recommend the right starting routine.
                </p>
              </div>
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 text-xs text-[#87909D] hover:text-white"
              >
                <ChevronLeft size={14} /> Back
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { key: 'pushups', label: 'Push-ups', opts: ['New to this', 'Learning basics', '5–15 clean reps', '15+ clean reps'] },
                { key: 'pullups', label: 'Pull-ups', opts: ['Not yet', 'Assisted / negatives', '1–5 clean reps', '6+ clean reps'] },
                { key: 'squats', label: 'Squats', opts: ['Need support', 'Comfortable', '15+ deep squats', 'Single-leg ready'] },
                { key: 'planks', label: 'Planks', opts: ['Under 20s', '20-30s', '30-60s', '60s+'] },
                { key: 'core', label: 'Core Exercises', opts: ['Beginner', 'Steady control', 'Intermediate', 'Advanced'] },
                { key: 'mobility', label: 'Basic Mobility', opts: ['Stiff / tight', 'Moderate', 'Good range', 'Very mobile'] },
              ].map((item) => (
                <div key={item.key} className="rounded-2xl border border-[#252D38] bg-[#171D26] p-4">
                  <div className="mb-2 text-xs font-semibold text-[#F4F6F8]">{item.label}</div>
                  <select
                    value={assessment[item.key]}
                    onChange={(e) => setAssessment({ ...assessment, [item.key]: e.target.value })}
                    className="w-full rounded-xl border border-[#252D38] bg-[#090B0F] px-3 py-2 text-xs focus:border-[#B7F34A] focus:outline-none"
                  >
                    {item.opts.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="mt-7 flex justify-between">
              <button
                onClick={() => setStep(4)}
                className="rounded-xl border border-[#252D38] px-4 py-2 text-xs font-medium text-[#87909D] hover:text-white"
              >
                Skip Assessment
              </button>
              <button
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B7F34A] px-6 py-2.5 text-sm font-semibold text-[#090B0F]"
              >
                Preview My Plan <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Personal Dashboard Ready */}
        {step === 4 && (
          <div>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold tracking-widest text-[#75D6A0] uppercase">
                  Step 3 of 3
                </span>
                <h2 className="mt-1 text-2xl font-bold">Your Path is Ready</h2>
              </div>
              <button
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1 text-xs text-[#87909D] hover:text-white"
              >
                <ChevronLeft size={14} /> Back
              </button>
            </div>

            <div className="rounded-2xl border border-[#B7F34A]/30 bg-[#171D26] p-6">
              <div className="flex items-center gap-3">
                <Sparkles className="text-[#B7F34A]" size={22} />
                <div>
                  <div className="text-base font-semibold">
                    {displayName.trim() || 'Athlete'} — Initiate Rank
                  </div>
                  <div className="text-xs text-[#87909D]">
                    {experienceLevel} • {preferredDurationMin} min sessions • {preferredDays.join(', ')}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#252D38] bg-[#090B0F] p-3.5">
                  <div className="text-xs font-semibold text-[#75D6A0]">Recommended Starting Focus</div>
                  <div className="mt-1 text-sm font-medium">Beginner Full Body & Foundational Trees</div>
                  <p className="mt-1 text-xs text-[#87909D]">
                    Root nodes in Push, Pull, Core, and Legs are unlocked and ready to practice.
                  </p>
                </div>
                <div className="rounded-xl border border-[#252D38] bg-[#090B0F] p-3.5">
                  <div className="text-xs font-semibold text-[#B7F34A]">All Settings Editable</div>
                  <div className="mt-1 text-sm font-medium">Full Local Control</div>
                  <p className="mt-1 text-xs text-[#87909D]">
                    You can update your profile, equipment, and schedule anytime in Profile & Settings.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-7 flex justify-end">
              <button
                onClick={handleFinish}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B7F34A] px-7 py-3 text-sm font-semibold text-[#090B0F] transition hover:opacity-90 disabled:opacity-50"
              >
                <Check size={16} />
                <span>{submitting ? 'Setting Up...' : 'Enter AWAKEN Dashboard'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
