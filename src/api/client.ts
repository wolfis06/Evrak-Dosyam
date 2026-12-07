import type {
  AuthStatusResponse,
  CalendarEvent,
  LinksConfig,
  Poem,
  StudentRow,
  UserInfo,
  WorkspaceData,
} from '../types.ts';

let memoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setOnUnauthorized(cb: (() => void) | null): void {
  onUnauthorizedCallback = cb;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  if (res.status === 401 && memoryToken) {
    memoryToken = null;
    if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  const data = (await res.json().catch(() => ({}))) as {error?: string} & T;
  if (!res.ok) {
    throw new Error(data.error || 'İşlem sırasında bir hata oluştu.');
  }
  return data;
}

export const api = {
  authStatus: () => request<AuthStatusResponse>('/api/auth/status'),

  setupAccount: (payload: {username: string; password: string; displayName: string}) =>
    request<{token: string; user: UserInfo}>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: {username: string; password: string}) =>
    request<{token: string; user: UserInfo}>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ok: boolean}>('/api/auth/logout', {
      method: 'POST',
    }),

  updateCredentials: (payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
    displayName?: string;
  }) =>
    request<{token: string; user: UserInfo}>('/api/auth/credentials', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getWorkspace: () => request<WorkspaceData>('/api/workspace'),

  setActivePoem: (poemId: string) =>
    request<{activePoemId: string}>('/api/poems/active', {
      method: 'PUT',
      body: JSON.stringify({poemId}),
    }),

  addCustomPoem: (payload: {poet: string; title: string; lines: string[]}) =>
    request<{poem: Poem; activePoemId: string}>('/api/poems/custom', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateColumns: (columns: string[], renameMap?: Record<string, string>) =>
    request<{columns: string[]; students: StudentRow[]}>('/api/students/columns', {
      method: 'PUT',
      body: JSON.stringify({columns, renameMap}),
    }),

  addStudent: (payload: {
    name: string;
    className: string;
    studentNumber: string;
    values: Record<string, string>;
    note: string;
  }) =>
    request<{student: StudentRow}>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStudent: (
    id: string,
    payload: Partial<Pick<StudentRow, 'name' | 'className' | 'studentNumber' | 'values' | 'note'>>,
  ) =>
    request<{student: StudentRow}>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteStudent: (id: string) =>
    request<{ok: boolean}>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  importCsv: (payload: {csvText: string; mode: 'merge' | 'replace'; className: string}) =>
    request<{columns: string[]; students: StudentRow[]; importedCount: number}>(
      '/api/students/import',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  updateLinks: (payload: Partial<LinksConfig>) =>
    request<{links: LinksConfig}>('/api/links', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  addResource: (payload: {
    title: string;
    url: string;
    category: 'ai' | 'archive' | 'literature';
    description: string;
  }) =>
    request<{resource: LinksConfig['extraResources'][number]; links: LinksConfig}>(
      '/api/links/resources',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  deleteResource: (id: string) =>
    request<{links: LinksConfig}>(`/api/links/resources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  addCalendarEvent: (payload: Omit<CalendarEvent, 'id'>) =>
    request<{event: CalendarEvent; calendarEvents: CalendarEvent[]}>('/api/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCalendarEvent: (id: string) =>
    request<{calendarEvents: CalendarEvent[]}>(`/api/calendar/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
