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
let backendModePromise: Promise<'server' | 'static'> | null = null;
let staticSessionUser: UserInfo | null = null;

const STATIC_STORAGE_KEY = 'misra_portali_static_store_v1';

interface StaticAuthRecord {
  username: string;
  displayName: string;
  passwordHash: string; // salt:hex
}

interface StaticStoreData extends WorkspaceData {
  auth: StaticAuthRecord | null;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setOnUnauthorized(cb: (() => void) | null): void {
  onUnauthorizedCallback = cb;
}

async function detectBackendMode(): Promise<'server' | 'static'> {
  if (!backendModePromise) {
    backendModePromise = (async () => {
      try {
        const res = await fetch('/api/health', {cache: 'no-store'});
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          return 'static';
        }
        const json = (await res.json()) as {ok?: boolean};
        return json?.ok === true ? 'server' : 'static';
      } catch {
        return 'static';
      }
    })();
  }
  return backendModePromise;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashStaticPassword(password: string, existingSalt?: string): Promise<string> {
  const saltBytes = existingSalt
    ? null
    : window.crypto.getRandomValues(new Uint8Array(16));
  const salt = existingSalt || bytesToHex(saltBytes as Uint8Array);
  const data = new TextEncoder().encode(`${salt}:${password}`);

  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return `${salt}:${bytesToHex(new Uint8Array(digest))}`;
  }

  // Deterministic fallback for restricted non-secure origins
  let acc = 2166136261;
  for (let i = 0; i < data.length; i++) {
    acc ^= data[i];
    acc = Math.imul(acc, 16777619);
  }
  return `${salt}:${(acc >>> 0).toString(16)}`;
}

async function verifyStaticPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt] = storedHash.split(':');
  if (!salt) return false;
  const candidate = await hashStaticPassword(password, salt);
  return candidate === storedHash;
}

function createInitialStaticStore(): StaticStoreData {
  const now = new Date().toISOString();
  return {
    auth: null,
    columns: ['1', '2', '3', '4'],
    students: [
      {
        id: 'stu-ali',
        name: 'ALİ',
        className: '9-A',
        studentNumber: '101',
        values: {'1': '', '2': '', '3': '', '4': ''},
        note: '',
        updatedAt: now,
      },
      {
        id: 'stu-ahmet',
        name: 'AHMET',
        className: '9-A',
        studentNumber: '102',
        values: {'1': '', '2': '', '3': '', '4': ''},
        note: '',
        updatedAt: now,
      },
    ],
    links: {
      aiSharesUrl: '',
      aiSharesTitle: 'Yapay Zeka Paylaşımlarım',
      imageArchiveUrl: '',
      imageArchiveTitle: 'Oluşturulan Resimler Arşivi',
      extraResources: [],
    },
    calendarEvents: [],
    activePoemId: 'yunus-emre',
    customPoems: [],
  };
}

function loadStaticStore(): StaticStoreData {
  try {
    const raw = window.localStorage.getItem(STATIC_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialStaticStore();
      window.localStorage.setItem(STATIC_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as StaticStoreData;
  } catch {
    return createInitialStaticStore();
  }
}

function saveStaticStore(data: StaticStoreData): void {
  try {
    window.localStorage.setItem(STATIC_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

function isValidHttpUrlOrEmpty(raw: string): {valid: boolean; normalized: string} {
  const trimmed = raw.trim();
  if (!trimmed) return {valid: true, normalized: ''};
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {valid: false, normalized: ''};
    }
    return {valid: true, normalized: parsed.toString()};
  } catch {
    return {valid: false, normalized: ''};
  }
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function generateId(prefix: string): string {
  if (window.crypto?.randomUUID) {
    return `${prefix}-${window.crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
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
  authStatus: async (): Promise<AuthStatusResponse> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<AuthStatusResponse>('/api/auth/status');
    }
    const store = loadStaticStore();
    return {
      initialized: Boolean(store.auth?.passwordHash),
      envConfigured: false,
      envUsernameHint: null,
      authenticated: Boolean(staticSessionUser),
      user: staticSessionUser,
    };
  },

  setupAccount: async (payload: {
    username: string;
    password: string;
    displayName: string;
  }): Promise<{token: string; user: UserInfo}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{token: string; user: UserInfo}>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    const store = loadStaticStore();
    if (store.auth?.passwordHash) {
      throw new Error('Öğretmen hesabı zaten oluşturulmuş. Lütfen giriş yapın.');
    }
    const username = payload.username.trim();
    if (username.length < 3 || username.length > 40) {
      throw new Error('Kullanıcı adı en az 3, en fazla 40 karakter olmalıdır.');
    }
    if (payload.password.length < 6) {
      throw new Error('Şifre en az 6 karakter olmalıdır.');
    }
    const displayName =
      payload.displayName.trim().slice(0, 80) || 'Türk Dili ve Edebiyatı Öğretmeni';

    store.auth = {
      username,
      displayName,
      passwordHash: await hashStaticPassword(payload.password),
    };
    saveStaticStore(store);

    const user: UserInfo = {username, displayName};
    staticSessionUser = user;
    return {token: 'static-session', user};
  },

  login: async (payload: {
    username: string;
    password: string;
  }): Promise<{token: string; user: UserInfo}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{token: string; user: UserInfo}>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    const store = loadStaticStore();
    if (!store.auth) {
      throw new Error('Henüz öğretmen hesabı oluşturulmamış.');
    }
    const usernameMatches =
      payload.username.trim().toLocaleLowerCase('tr') ===
      store.auth.username.toLocaleLowerCase('tr');
    const passwordMatches = await verifyStaticPassword(
      payload.password,
      store.auth.passwordHash,
    );
    if (!usernameMatches || !passwordMatches) {
      throw new Error('Kullanıcı adı veya şifre hatalı.');
    }
    const user: UserInfo = {
      username: store.auth.username,
      displayName: store.auth.displayName,
    };
    staticSessionUser = user;
    return {token: 'static-session', user};
  },

  logout: async (): Promise<{ok: boolean}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{ok: boolean}>('/api/auth/logout', {
        method: 'POST',
      });
    }
    staticSessionUser = null;
    return {ok: true};
  },

  updateCredentials: async (payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
    displayName?: string;
  }): Promise<{token: string; user: UserInfo}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{token: string; user: UserInfo}>('/api/auth/credentials', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }

    const store = loadStaticStore();
    if (!store.auth) {
      throw new Error('Hesap bulunamadı.');
    }
    const valid = await verifyStaticPassword(
      payload.currentPassword,
      store.auth.passwordHash,
    );
    if (!valid) {
      throw new Error('Mevcut şifreniz doğrulanamadı.');
    }
    const nextUsername = payload.newUsername?.trim() || store.auth.username;
    if (nextUsername.length < 3 || nextUsername.length > 40) {
      throw new Error('Kullanıcı adı 3-40 karakter olmalıdır.');
    }
    if (payload.newPassword && payload.newPassword.length < 6) {
      throw new Error('Yeni şifre en az 6 karakter olmalıdır.');
    }

    store.auth.username = nextUsername;
    store.auth.displayName =
      payload.displayName?.trim().slice(0, 80) || store.auth.displayName;
    if (payload.newPassword) {
      store.auth.passwordHash = await hashStaticPassword(payload.newPassword);
    }
    saveStaticStore(store);

    const user: UserInfo = {
      username: store.auth.username,
      displayName: store.auth.displayName,
    };
    staticSessionUser = user;
    return {token: 'static-session', user};
  },

  getWorkspace: async (): Promise<WorkspaceData> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<WorkspaceData>('/api/workspace');
    }
    const store = loadStaticStore();
    return {
      columns: store.columns,
      students: store.students,
      links: store.links,
      calendarEvents: store.calendarEvents,
      activePoemId: store.activePoemId,
      customPoems: store.customPoems,
    };
  },

  setActivePoem: async (poemId: string): Promise<{activePoemId: string}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{activePoemId: string}>('/api/poems/active', {
        method: 'PUT',
        body: JSON.stringify({poemId}),
      });
    }
    const store = loadStaticStore();
    store.activePoemId = poemId;
    saveStaticStore(store);
    return {activePoemId: store.activePoemId};
  },

  addCustomPoem: async (payload: {
    poet: string;
    title: string;
    lines: string[];
  }): Promise<{poem: Poem; activePoemId: string}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{poem: Poem; activePoemId: string}>('/api/poems/custom', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    const store = loadStaticStore();
    const created: Poem = {
      id: generateId('custom'),
      poet: payload.poet.trim(),
      title: payload.title.trim(),
      lines: payload.lines,
    };
    store.customPoems.push(created);
    store.activePoemId = created.id;
    saveStaticStore(store);
    return {poem: created, activePoemId: store.activePoemId};
  },

  updateColumns: async (
    columns: string[],
    renameMap?: Record<string, string>,
  ): Promise<{columns: string[]; students: StudentRow[]}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{columns: string[]; students: StudentRow[]}>(
        '/api/students/columns',
        {
          method: 'PUT',
          body: JSON.stringify({columns, renameMap}),
        },
      );
    }

    const store = loadStaticStore();
    const uniqueCols = Array.from(new Set(columns.map((c) => c.trim()).filter(Boolean)));
    store.students = store.students.map((stu) => {
      const nextValues: Record<string, string> = {};
      for (const col of uniqueCols) {
        const oldKey = renameMap
          ? Object.keys(renameMap).find((k) => renameMap[k] === col)
          : undefined;
        if (oldKey && stu.values[oldKey] !== undefined) {
          nextValues[col] = stu.values[oldKey];
        } else if (stu.values[col] !== undefined) {
          nextValues[col] = stu.values[col];
        } else {
          nextValues[col] = '';
        }
      }
      return {...stu, values: nextValues};
    });
    store.columns = uniqueCols;
    saveStaticStore(store);
    return {columns: store.columns, students: store.students};
  },

  addStudent: async (payload: {
    name: string;
    className: string;
    studentNumber: string;
    values: Record<string, string>;
    note: string;
  }): Promise<{student: StudentRow}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{student: StudentRow}>('/api/students', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    const store = loadStaticStore();
    const created: StudentRow = {
      id: generateId('stu'),
      name: payload.name.trim(),
      className: payload.className.trim() || '9-A',
      studentNumber: payload.studentNumber.trim(),
      values: payload.values,
      note: payload.note.trim(),
      updatedAt: new Date().toISOString(),
    };
    store.students.push(created);
    saveStaticStore(store);
    return {student: created};
  },

  updateStudent: async (
    id: string,
    payload: Partial<
      Pick<StudentRow, 'name' | 'className' | 'studentNumber' | 'values' | 'note'>
    >,
  ): Promise<{student: StudentRow}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{student: StudentRow}>(
        `/api/students/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
      );
    }
    const store = loadStaticStore();
    const idx = store.students.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Öğrenci kaydı bulunamadı.');
    store.students[idx] = {
      ...store.students[idx],
      ...payload,
      values: payload.values
        ? {...store.students[idx].values, ...payload.values}
        : store.students[idx].values,
      updatedAt: new Date().toISOString(),
    };
    saveStaticStore(store);
    return {student: store.students[idx]};
  },

  deleteStudent: async (id: string): Promise<{ok: boolean}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{ok: boolean}>(`/api/students/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    }
    const store = loadStaticStore();
    store.students = store.students.filter((s) => s.id !== id);
    saveStaticStore(store);
    return {ok: true};
  },

  importCsv: async (payload: {
    csvText: string;
    mode: 'merge' | 'replace';
    className: string;
  }): Promise<{columns: string[]; students: StudentRow[]; importedCount: number}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{
        columns: string[];
        students: StudentRow[];
        importedCount: number;
      }>('/api/students/import', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    const cleanText = payload.csvText.replace(/^\uFEFF/, '').trim();
    const lines = cleanText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) {
      throw new Error(
        'CSV en az bir başlık satırı ve bir öğrenci satırı içermelidir.',
      );
    }
    const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
    const headerCells = parseCsvLine(lines[0], delimiter);
    const importedCols = headerCells
      .slice(1)
      .map((c) => c.trim())
      .filter(Boolean);
    if (importedCols.length === 0) {
      throw new Error('CSV başlığında en az bir takip sütunu bulunmalıdır.');
    }

    const store = loadStaticStore();
    const targetCols =
      payload.mode === 'replace'
        ? Array.from(new Set(importedCols)).slice(0, 20)
        : Array.from(new Set([...store.columns, ...importedCols])).slice(0, 20);

    const now = new Date().toISOString();
    const parsedRows: StudentRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cells = parseCsvLine(lines[i], delimiter);
      const name = (cells[0] || '').trim();
      if (!name) continue;
      const values: Record<string, string> = {};
      targetCols.forEach((c) => {
        values[c] = '';
      });
      importedCols.forEach((col, idx) => {
        if (targetCols.includes(col)) {
          values[col] = (cells[idx + 1] || '').trim();
        }
      });
      parsedRows.push({
        id: generateId('stu'),
        name,
        className: payload.className.trim() || '9-A',
        studentNumber: String(100 + i),
        values,
        note: '',
        updatedAt: now,
      });
    }

    if (payload.mode === 'replace') {
      store.columns = targetCols;
      store.students = parsedRows;
    } else {
      store.columns = targetCols;
      store.students = [
        ...store.students.map((s) => {
          const nextVals: Record<string, string> = {};
          targetCols.forEach((c) => {
            nextVals[c] = s.values[c] ?? '';
          });
          return {...s, values: nextVals};
        }),
        ...parsedRows,
      ];
    }
    saveStaticStore(store);
    return {
      columns: store.columns,
      students: store.students,
      importedCount: parsedRows.length,
    };
  },

  updateLinks: async (
    payload: Partial<LinksConfig>,
  ): Promise<{links: LinksConfig}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{links: LinksConfig}>('/api/links', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    const store = loadStaticStore();
    if (typeof payload.aiSharesUrl === 'string') {
      const check = isValidHttpUrlOrEmpty(payload.aiSharesUrl);
      if (!check.valid) {
        throw new Error(
          'Yapay Zeka Paylaşımlarım bağlantısı http:// veya https:// ile başlamalıdır.',
        );
      }
      store.links.aiSharesUrl = check.normalized;
    }
    if (payload.aiSharesTitle?.trim()) {
      store.links.aiSharesTitle = payload.aiSharesTitle.trim();
    }
    if (typeof payload.imageArchiveUrl === 'string') {
      const check = isValidHttpUrlOrEmpty(payload.imageArchiveUrl);
      if (!check.valid) {
        throw new Error(
          'Görsel Arşiv bağlantısı http:// veya https:// ile başlamalıdır.',
        );
      }
      store.links.imageArchiveUrl = check.normalized;
    }
    if (payload.imageArchiveTitle?.trim()) {
      store.links.imageArchiveTitle = payload.imageArchiveTitle.trim();
    }
    saveStaticStore(store);
    return {links: store.links};
  },

  addResource: async (payload: {
    title: string;
    url: string;
    category: 'ai' | 'archive' | 'literature';
    description: string;
  }): Promise<{
    resource: LinksConfig['extraResources'][number];
    links: LinksConfig;
  }> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{
        resource: LinksConfig['extraResources'][number];
        links: LinksConfig;
      }>('/api/links/resources', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    const check = isValidHttpUrlOrEmpty(payload.url);
    if (!payload.title.trim() || !check.valid || !check.normalized) {
      throw new Error(
        'Başlık ve geçerli bir http:// veya https:// bağlantısı zorunludur.',
      );
    }
    const store = loadStaticStore();
    const created: LinksConfig['extraResources'][number] = {
      id: generateId('res'),
      title: payload.title.trim(),
      url: check.normalized,
      category: payload.category,
      description: payload.description.trim(),
      createdAt: new Date().toISOString(),
    };
    store.links.extraResources.unshift(created);
    saveStaticStore(store);
    return {resource: created, links: store.links};
  },

  deleteResource: async (id: string): Promise<{links: LinksConfig}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{links: LinksConfig}>(
        `/api/links/resources/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        },
      );
    }
    const store = loadStaticStore();
    store.links.extraResources = store.links.extraResources.filter(
      (r) => r.id !== id,
    );
    saveStaticStore(store);
    return {links: store.links};
  },

  addCalendarEvent: async (
    payload: Omit<CalendarEvent, 'id'>,
  ): Promise<{event: CalendarEvent; calendarEvents: CalendarEvent[]}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{event: CalendarEvent; calendarEvents: CalendarEvent[]}>(
        '/api/calendar',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    const store = loadStaticStore();
    const created: CalendarEvent = {
      id: generateId('evt'),
      ...payload,
    };
    store.calendarEvents.push(created);
    store.calendarEvents.sort((a, b) =>
      `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
    );
    saveStaticStore(store);
    return {event: created, calendarEvents: store.calendarEvents};
  },

  deleteCalendarEvent: async (
    id: string,
  ): Promise<{calendarEvents: CalendarEvent[]}> => {
    const mode = await detectBackendMode();
    if (mode === 'server') {
      return request<{calendarEvents: CalendarEvent[]}>(
        `/api/calendar/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        },
      );
    }
    const store = loadStaticStore();
    store.calendarEvents = store.calendarEvents.filter((e) => e.id !== id);
    saveStaticStore(store);
    return {calendarEvents: store.calendarEvents};
  },
};
