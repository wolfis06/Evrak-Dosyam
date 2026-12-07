export type AppView = 'overview' | 'students' | 'shares' | 'calendar' | 'settings';

export interface UserInfo {
  username: string;
  displayName: string;
}

export interface AuthStatusResponse {
  initialized: boolean;
  envConfigured: boolean;
  envUsernameHint?: string | null;
  authenticated: boolean;
  user: UserInfo | null;
}

export interface StudentRow {
  id: string;
  name: string;
  className: string;
  studentNumber: string;
  values: Record<string, string>;
  note: string;
  updatedAt: string;
}

export interface ExtraResource {
  id: string;
  title: string;
  url: string;
  category: 'ai' | 'archive' | 'literature';
  description: string;
  createdAt: string;
}

export interface LinksConfig {
  aiSharesUrl: string;
  aiSharesTitle: string;
  imageArchiveUrl: string;
  imageArchiveTitle: string;
  extraResources: ExtraResource[];
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  title: string;
  category: 'ders' | 'sinav' | 'odev' | 'toplanti';
  description: string;
}

export interface Poem {
  id: string;
  poet: string;
  title: string;
  era?: string;
  lines: string[];
}

export interface WorkspaceData {
  columns: string[];
  students: StudentRow[];
  links: LinksConfig;
  calendarEvents: CalendarEvent[];
  activePoemId: string;
  customPoems: Poem[];
}
