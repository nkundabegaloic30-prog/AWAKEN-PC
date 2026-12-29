import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { Onboarding } from './pages/Onboarding';
import { Dashboard } from './pages/Dashboard';

// Lazy-load secondary pages to keep startup fast on modest hardware
const SkillTrees = lazy(() => import('./pages/SkillTrees').then((m) => ({ default: m.SkillTrees })));
const ExerciseLibrary = lazy(() =>
  import('./pages/ExerciseLibrary').then((m) => ({ default: m.ExerciseLibrary }))
);
const WorkoutBuilder = lazy(() =>
  import('./pages/WorkoutBuilder').then((m) => ({ default: m.WorkoutBuilder }))
);
const TrainingSession = lazy(() =>
  import('./pages/TrainingSession').then((m) => ({ default: m.TrainingSession }))
);
const ProgressAnalytics = lazy(() =>
  import('./pages/ProgressAnalytics').then((m) => ({ default: m.ProgressAnalytics }))
);
const Achievements = lazy(() =>
  import('./pages/Achievements').then((m) => ({ default: m.Achievements }))
);
const TrainingHistory = lazy(() =>
  import('./pages/TrainingHistory').then((m) => ({ default: m.TrainingHistory }))
);
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));

const MainShell: React.FC = () => {
  const { data, loading, error, activePage } = useApp();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#090B0F] text-[#F4F6F8]">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#B7F34A] border-t-transparent" />
          <p className="text-xs text-[#87909D]">Loading AWAKEN PC...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#090B0F] p-6 text-[#F4F6F8]">
        <div className="max-w-md rounded-2xl border border-[#E36D6D]/40 bg-[#11151C] p-6 text-center">
          <h2 className="text-lg font-bold text-[#E36D6D]">Startup Error</h2>
          <p className="mt-2 text-xs text-[#87909D]">{error || 'Unable to load database.'}</p>
        </div>
      </div>
    );
  }

  if (!data.user?.onboardingCompleted) {
    return <Onboarding />;
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-main)] text-[var(--text-main)]">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6">
          <Suspense
            fallback={
              <div className="flex h-64 items-center justify-center text-xs text-[var(--text-muted)]">
                Loading view...
              </div>
            }
          >
            {activePage === 'overview' && <Dashboard />}
            {activePage === 'skill-trees' && <SkillTrees />}
            {activePage === 'exercise-library' && <ExerciseLibrary />}
            {activePage === 'workout-builder' && <WorkoutBuilder />}
            {activePage === 'training-session' && <TrainingSession />}
            {activePage === 'progress' && <ProgressAnalytics />}
            {activePage === 'achievements' && <Achievements />}
            {activePage === 'history' && <TrainingHistory />}
            {activePage === 'profile' && <Profile />}
            {activePage === 'settings' && <Settings />}
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
};

export default App;
