import React, { useState } from 'react';
import { Bell, Search, Settings, User, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RankBadge } from '../ui/RankBadge';
import { formatDateTime } from '../../utils/format';

export const TopBar: React.FC = () => {
  const {
    data,
    globalSearch,
    setGlobalSearch,
    setActivePage,
    notifications,
    markAllNotificationsRead,
  } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);

  const user = data?.user;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && globalSearch.trim()) {
      setActivePage('exercise-library');
    }
  };

  return (
    <header className="flex h-15 shrink-0 items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-5">
      {/* Left: AWAKEN logo */}
      <button
        onClick={() => setActivePage('overview')}
        className="flex items-center gap-2.5 text-left focus:outline-none"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#B7F34A] to-[#75D6A0] text-[#090B0F] shadow-md">
          <Zap size={19} strokeWidth={2.5} />
        </div>
        <div>
          <div className="text-sm font-bold tracking-wider text-[var(--text-main)]">AWAKEN</div>
          <div className="text-[10px] font-medium tracking-widest text-[var(--text-muted)] uppercase">
            Calisthenics OS
          </div>
        </div>
      </button>

      {/* Center: Search */}
      <div className="mx-6 flex max-w-md flex-1 items-center">
        <div className="relative w-full">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search exercises, movements, or skills..."
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] py-2 pr-3 pl-9 text-xs text-[var(--text-main)] placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Right: Rank, Notifications, Profile, Settings */}
      <div className="flex items-center gap-3">
        {user && <RankBadge xp={user.xp} size="sm" />}

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((o) => !o);
              if (!notifOpen && unreadCount > 0) markAllNotificationsRead();
            }}
            className="relative rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
            title="Notifications"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[10px] font-bold text-[#090B0F]">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[var(--text-main)]">Notifications</span>
                <button
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                >
                  Close
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No recent notifications yet.
                </p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-2.5"
                    >
                      <div className="text-xs font-semibold text-[var(--text-main)]">{n.title}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{n.message}</div>
                      <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                        {formatDateTime(n.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile */}
        <button
          onClick={() => setActivePage('profile')}
          className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-main)] transition hover:border-[var(--accent-primary)]/40"
          title="View Profile"
        >
          <User size={15} className="text-[var(--accent-primary)]" />
          <span className="max-w-28 truncate">{user?.displayName || 'Athlete'}</span>
        </button>

        {/* Settings shortcut */}
        <button
          onClick={() => setActivePage('settings')}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-2 text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
          title="Settings"
        >
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
};
