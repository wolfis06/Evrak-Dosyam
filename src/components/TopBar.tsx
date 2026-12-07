import {BookOpen, LogOut, Menu, X} from 'lucide-react';
import {useState} from 'react';
import type {AppView} from '../types.ts';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  loggingOut?: boolean;
}

const NAV_ITEMS: Array<{id: AppView; label: string}> = [
  {id: 'overview', label: 'Genel Bakış'},
  {id: 'students', label: 'Öğrenci Takip'},
  {id: 'shares', label: 'Paylaşımlar'},
  {id: 'calendar', label: 'Takvim'},
  {id: 'settings', label: 'Ayarlar'},
];

export function TopBar({activeView, onNavigate, onLogout, loggingOut = false}: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E2D8] bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-left font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A5F]"
        >
          <BookOpen className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
          <span>Mısra Portalı</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Ana gezinme"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A5F] ${
                  isActive
                    ? 'font-semibold text-[#1E3A5F]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-[#1E3A5F]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + mobile drawer toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors duration-150 hover:border-[#1E3A5F] hover:text-[#1E3A5F] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? 'Çıkış yapılıyor...' : 'Çıkış Yap'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E7E2D8] bg-[#FBF9F5] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobil gezinme">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-[#1E3A5F]/10 font-semibold text-[#1E3A5F]'
                      : 'text-[#44403C] hover:bg-white'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Çıkış Yap</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
