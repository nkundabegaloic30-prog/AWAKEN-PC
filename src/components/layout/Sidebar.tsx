import React from 'react';
import {
  Activity,
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  GitBranch,
  History,
  LayoutDashboard,
  PlayCircle,
  Settings,
} from 'lucide-react';
import { PageId, useApp } from '../../context/AppContext';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.FC<{ size?: number }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'skill-trees', label: 'Skill Trees', icon: GitBranch },
  { id: 'exercise-library', label: 'Exercise Library', icon: BookOpen },
  { id: 'workout-builder', label: 'Workout Builder', icon: Dumbbell },
  { id: 'training-session', label: 'Training Session', icon: PlayCircle },
  { id: 'progress', label: 'Progress', icon: Activity },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'history', label: 'Training History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { activePage, setActivePage, sidebarCollapsed, setSidebarCollapsed } = useApp();

  return (
    <aside
      className={`flex flex-col border-r border-[var(--border-color)] bg-[var(--bg-secondary)] transition-all duration-200 ${
        sidebarCollapsed ? 'w-18' : 'w-60'
      }`}
    >
      <div className="flex-1 space-y-1 px-2.5 py-4 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              title={sidebarCollapsed ? item.label : undefined}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30'
                  : 'text-[var(--text-muted)] border border-transparent hover:bg-white/5 hover:text-[var(--text-main)]'
              }`}
            >
              <span className="shrink-0">
                <Icon size={18} />
              </span>
              {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </div>

      <div className="border-t border-[var(--border-color)] p-2.5">
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition hover:bg-white/5 hover:text-[var(--text-main)]"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          {!sidebarCollapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
};
