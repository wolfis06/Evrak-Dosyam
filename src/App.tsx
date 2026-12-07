import {useCallback, useEffect, useMemo, useState} from 'react';
import {api, setAuthToken, setOnUnauthorized} from './api/client.ts';
import {AccountSettingsView} from './components/AccountSettingsView.tsx';
import {CalendarClockView} from './components/CalendarClockView.tsx';
import {DashboardOverview} from './components/DashboardOverview.tsx';
import {LoginView} from './components/LoginView.tsx';
import {PoetryBackdrop} from './components/PoetryBackdrop.tsx';
import {SharesArchiveView} from './components/SharesArchiveView.tsx';
import {StudentTrackingView} from './components/StudentTrackingView.tsx';
import {TopBar} from './components/TopBar.tsx';
import {CURATED_POEMS} from './data/poems.ts';
import type {
  AppView,
  CalendarEvent,
  LinksConfig,
  Poem,
  StudentRow,
  UserInfo,
  WorkspaceData,
} from './types.ts';

export default function App() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [envUsernameHint, setEnvUsernameHint] = useState<string | null>(null);
  const [user, setUser] = useState<UserInfo | null>(null);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const status = await api.authStatus();
      setInitialized(status.initialized);
      setEnvConfigured(status.envConfigured);
      setEnvUsernameHint(status.envUsernameHint ?? null);
      if (status.authenticated && status.user) {
        setUser(status.user);
      } else {
        setUser(null);
      }
    } catch {
      setInitialized(false);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setWorkspaceError('');
    try {
      const data = await api.getWorkspace();
      setWorkspace(data);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Çalışma alanı verileri yüklenemedi.',
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      setUser(null);
      setWorkspace(null);
      setActiveView('overview');
    });
    void checkAuth();
    return () => setOnUnauthorized(null);
  }, [checkAuth]);

  useEffect(() => {
    if (user) {
      void loadWorkspace();
    }
  }, [user, loadWorkspace]);

  const allPoems = useMemo<Poem[]>(() => {
    if (!workspace) return CURATED_POEMS;
    return [...CURATED_POEMS, ...workspace.customPoems];
  }, [workspace]);

  const activePoem = useMemo<Poem>(() => {
    const targetId = workspace?.activePoemId || CURATED_POEMS[0].id;
    return allPoems.find((p) => p.id === targetId) ?? CURATED_POEMS[0];
  }, [allPoems, workspace?.activePoemId]);

  const handleAuthenticated = (loggedUser: UserInfo) => {
    setInitialized(true);
    setUser(loggedUser);
    setActiveView('overview');
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await api.logout();
    } catch {
      // ignore logout error
    } finally {
      setAuthToken(null);
      setUser(null);
      setWorkspace(null);
      setActiveView('overview');
      setLoggingOut(false);
    }
  };

  const handleSelectPoem = async (poemId: string) => {
    await api.setActivePoem(poemId);
    setWorkspace((prev) => (prev ? {...prev, activePoemId: poemId} : prev));
  };

  const handleUpdateLinks = async (next: Partial<LinksConfig>) => {
    const res = await api.updateLinks(next);
    setWorkspace((prev) => (prev ? {...prev, links: res.links} : prev));
  };

  const handleStudentsChange = (nextColumns: string[], nextStudents: StudentRow[]) => {
    setWorkspace((prev) =>
      prev ? {...prev, columns: nextColumns, students: nextStudents} : prev,
    );
  };

  const handleLinksFullUpdate = (nextLinks: LinksConfig) => {
    setWorkspace((prev) => (prev ? {...prev, links: nextLinks} : prev));
  };

  const handleCalendarChange = (nextEvents: CalendarEvent[]) => {
    setWorkspace((prev) => (prev ? {...prev, calendarEvents: nextEvents} : prev));
  };

  const handleCustomPoemAdded = (poem: Poem, activeId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            customPoems: [...prev.customPoems, poem],
            activePoemId: activeId,
          }
        : prev,
    );
  };

  if (!user) {
    return (
      <LoginView
        initialized={initialized}
        envConfigured={envConfigured}
        envUsernameHint={envUsernameHint}
        checkingStatus={checkingAuth}
        poem={activePoem}
        allPoems={allPoems}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      <PoetryBackdrop poem={activePoem} allPoems={allPoems} />

      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onLogout={() => void handleLogout()}
        loggingOut={loggingOut}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {loadingWorkspace && !workspace ? (
          <div className="space-y-6">
            <div className="h-44 animate-pulse rounded-xl border border-[#E7E2D8] bg-white" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="h-64 animate-pulse rounded-xl border border-[#E7E2D8] bg-white" />
              <div className="h-64 animate-pulse rounded-xl border border-[#E7E2D8] bg-white" />
              <div className="h-64 animate-pulse rounded-xl border border-[#E7E2D8] bg-white" />
            </div>
          </div>
        ) : workspaceError ? (
          <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-red-800">{workspaceError}</p>
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="mt-4 inline-flex h-10 items-center rounded-lg bg-[#1E3A5F] px-5 text-xs font-semibold text-white"
            >
              Yeniden Dene
            </button>
          </div>
        ) : workspace ? (
          <>
            {activeView === 'overview' && (
              <DashboardOverview
                user={user}
                columns={workspace.columns}
                students={workspace.students}
                links={workspace.links}
                calendarEvents={workspace.calendarEvents}
                activePoem={activePoem}
                allPoems={allPoems}
                onSelectPoem={handleSelectPoem}
                onUpdateLinks={handleUpdateLinks}
                onNavigate={setActiveView}
              />
            )}

            {activeView === 'students' && (
              <StudentTrackingView
                columns={workspace.columns}
                students={workspace.students}
                onDataChange={handleStudentsChange}
              />
            )}

            {activeView === 'shares' && (
              <SharesArchiveView
                links={workspace.links}
                onLinksUpdated={handleLinksFullUpdate}
              />
            )}

            {activeView === 'calendar' && (
              <CalendarClockView
                events={workspace.calendarEvents}
                onEventsUpdated={handleCalendarChange}
              />
            )}

            {activeView === 'settings' && (
              <AccountSettingsView
                user={user}
                envConfigured={envConfigured}
                activePoemId={workspace.activePoemId}
                allPoems={allPoems}
                onSelectPoem={handleSelectPoem}
                onCustomPoemAdded={handleCustomPoemAdded}
                onUserUpdated={setUser}
              />
            )}
          </>
        ) : null}
      </main>

      <footer className="relative z-10 border-t border-[#E7E2D8] bg-[#FBF9F5]/95">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-[#78716C] sm:flex-row sm:px-6 lg:px-8">
          <p>
            Mısra Portalı · Türk Dili ve Edebiyatı Öğretmen Çalışma Alanı
          </p>
          <p className="font-serif italic text-[#57534E]">
            Arka Plan Şiiri: {activePoem.poet} — {activePoem.title}
          </p>
        </div>
      </footer>
    </div>
  );
}
