import React from 'react';
import { User } from 'firebase/auth';
import { getTranslations, UiLocale } from '../lib/i18n/translations.ts';

export type AppView = 'explore' | 'player' | 'library' | 'reviews' | 'progress';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  uiLocale: UiLocale;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  user,
  onSignIn,
  onSignOut,
  uiLocale,
}) => {
  const t = getTranslations(uiLocale);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'explore', label: t.navExplore },
    { id: 'library', label: t.navLibrary },
    { id: 'reviews', label: t.navReviews },
    { id: 'progress', label: t.navProgress },
  ];

  return (
    <header className="w-full border-b border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="font-display text-xl font-bold tracking-tight text-[#1A1916] dark:text-[#F3F5F7] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Marker
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeView === item.id || (item.id === 'explore' && activeView === 'player');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#1D4ED8] dark:border-[#38BDF8] text-[#1A1916] dark:text-[#F3F5F7]'
                    : 'border-transparent text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] dark:hover:text-[#F3F5F7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={user.email ?? undefined}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-[#1A1916] dark:text-[#F3F5F7] hover:bg-[#F2EFE9] dark:hover:bg-[#222B32] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user.displayName?.split(' ')[0] || t.signOut}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1916] dark:bg-[#F3F5F7] text-[#FAF8F3] dark:text-[#14191D] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.signIn}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
