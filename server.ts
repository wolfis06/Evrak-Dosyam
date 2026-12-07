import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import {createServer as createViteServer} from 'vite';

dotenv.config();

interface AuthRecord {
  username: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

interface StudentRow {
  id: string;
  name: string;
  className: string;
  studentNumber: string;
  values: Record<string, string>;
  note: string;
  updatedAt: string;
}

interface ExtraResource {
  id: string;
  title: string;
  url: string;
  category: 'ai' | 'archive' | 'literature';
  description: string;
  createdAt: string;
}

interface LinksConfig {
  aiSharesUrl: string;
  aiSharesTitle: string;
  imageArchiveUrl: string;
  imageArchiveTitle: string;
  extraResources: ExtraResource[];
}

interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  title: string;
  category: 'ders' | 'sinav' | 'odev' | 'toplanti';
  description: string;
}

interface CustomPoem {
  id: string;
  poet: string;
  title: string;
  lines: string[];
}

interface StoreData {
  auth: AuthRecord | null;
  profileDisplayName?: string;
  columns: string[];
  students: StudentRow[];
  links: LinksConfig;
  calendarEvents: CalendarEvent[];
  activePoemId: string;
  customPoems: CustomPoem[];
}

interface TokenPayload {
  username: string;
  displayName: string;
  exp: number;
  jti: string;
}

interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
  token?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const INITIAL_CSV_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/__renci_takip_2e66c611',
);

const SESSION_SECRET = process.env.SESSION_SECRET?.trim()
  ? process.env.SESSION_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

const revokedTokenIds = new Map<string, number>();

function cleanupRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokenIds.entries()) {
    if (exp < now) {
      revokedTokenIds.delete(jti);
    }
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as TokenPayload;
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    if (!decoded.jti || revokedTokenIds.has(decoded.jti)) return null;
    return decoded;
  } catch {
    return null;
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

function seedFromAttachedCsv(): {columns: string[]; students: StudentRow[]} {
  const now = new Date().toISOString();
  try {
    if (fs.existsSync(INITIAL_CSV_PATH)) {
      const raw = fs.readFileSync(INITIAL_CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      if (lines.length >= 1) {
        const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
        const headers = parseCsvLine(lines[0], delimiter);
        const columns = headers.slice(1).filter((h) => h.length > 0);
        const finalColumns = columns.length > 0 ? columns : ['1', '2', '3', '4'];
        const students: StudentRow[] = [];
        for (let i = 1; i < lines.length; i++) {
          const cells = parseCsvLine(lines[i], delimiter);
          const name = (cells[0] || '').trim();
          if (!name) continue;
          const values: Record<string, string> = {};
          finalColumns.forEach((col, idx) => {
            values[col] = (cells[idx + 1] || '').trim();
          });
          students.push({
            id: `stu-${crypto.randomUUID().slice(0, 8)}`,
            name,
            className: '9-A',
            studentNumber: String(100 + i),
            values,
            note: '',
            updatedAt: now,
          });
        }
        if (students.length > 0) {
          return {columns: finalColumns, students};
        }
      }
    }
  } catch {
    // Fallback to default seed below
  }

  return {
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
  };
}

function loadStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = seedFromAttachedCsv();
    const initial: StoreData = {
      auth: null,
      columns: seed.columns,
      students: seed.students,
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
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as StoreData;
  return parsed;
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function getEnvAuth(): {
  configured: boolean;
  usernameExplicit: boolean;
  username: string;
  password: string;
} {
  const rawPass = process.env.TEACHER_PASSWORD?.trim() || '';
  const envPass = rawPass === 'MY_TEACHER_PASSWORD' ? '' : rawPass;
  const rawUser = process.env.TEACHER_USERNAME?.trim() || '';
  const envUser = rawUser && rawUser !== 'MY_TEACHER_USERNAME' ? rawUser : 'ogretmen';
  return {
    configured: envPass.length > 0,
    usernameExplicit: Boolean(rawUser && rawUser !== 'MY_TEACHER_USERNAME'),
    username: envUser,
    password: envPass,
  };
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({error: 'Oturum açmanız gerekiyor.'});
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({error: 'Oturum süresi doldu veya geçersiz. Lütfen yeniden giriş yapın.'});
    return;
  }
  req.user = payload;
  req.token = token;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true});
  });

  // Auth status
  app.get('/api/auth/status', (req: Request, res: Response) => {
    const store = loadStore();
    const envAuth = getEnvAuth();
    const initialized = envAuth.configured || Boolean(store.auth?.passwordHash);
    const token = extractBearer(req);
    const userPayload = token ? verifyToken(token) : null;

    res.json({
      initialized,
      envConfigured: envAuth.configured,
      envUsernameHint: envAuth.configured && !envAuth.usernameExplicit ? 'ogretmen' : null,
      authenticated: Boolean(userPayload),
      user: userPayload
        ? {
            username: userPayload.username,
            displayName: userPayload.displayName,
          }
        : null,
    });
  });

  // First-run teacher credential claim
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const store = loadStore();
    const envAuth = getEnvAuth();
    if (envAuth.configured || store.auth?.passwordHash) {
      res.status(409).json({
        error: 'Öğretmen hesabı zaten oluşturulmuş. Lütfen giriş yapın.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim()
        ? req.body.displayName.trim().slice(0, 80)
        : 'Türk Dili ve Edebiyatı Öğretmeni';

    if (username.length < 3 || username.length > 40) {
      res.status(400).json({error: 'Kullanıcı adı en az 3, en fazla 40 karakter olmalıdır.'});
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({error: 'Şifre en az 6 karakter olmalıdır.'});
      return;
    }

    store.auth = {
      username,
      displayName,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    saveStore(store);

    const payload: TokenPayload = {
      username: store.auth.username,
      displayName: store.auth.displayName,
      exp: Date.now() + 24 * 60 * 60 * 1000,
      jti: crypto.randomUUID(),
    };
    const token = signToken(payload);

    res.status(201).json({
      token,
      user: {username: payload.username, displayName: payload.displayName},
    });
  });

  // Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const store = loadStore();
    const envAuth = getEnvAuth();

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({error: 'Kullanıcı adı ve şifre zorunludur.'});
      return;
    }

    let valid = false;
    let displayName = 'Türk Dili ve Edebiyatı Öğretmeni';
    let resolvedUsername = username;

    if (envAuth.configured) {
      valid =
        safeEqualText(
          username.toLocaleLowerCase('tr'),
          envAuth.username.toLocaleLowerCase('tr'),
        ) && safeEqualText(password, envAuth.password);
      displayName =
        store.profileDisplayName ||
        store.auth?.displayName ||
        'Türk Dili ve Edebiyatı Öğretmeni';
      resolvedUsername = envAuth.username;
    } else if (store.auth) {
      valid =
        safeEqualText(
          username.toLocaleLowerCase('tr'),
          store.auth.username.toLocaleLowerCase('tr'),
        ) && verifyPassword(password, store.auth.passwordHash);
      displayName = store.auth.displayName;
      resolvedUsername = store.auth.username;
    } else {
      res.status(400).json({error: 'Henüz öğretmen hesabı oluşturulmamış.'});
      return;
    }

    if (!valid) {
      res.status(401).json({error: 'Kullanıcı adı veya şifre hatalı.'});
      return;
    }

    const payload: TokenPayload = {
      username: resolvedUsername,
      displayName,
      exp: Date.now() + 24 * 60 * 60 * 1000,
      jti: crypto.randomUUID(),
    };
    const token = signToken(payload);

    res.json({
      token,
      user: {username: payload.username, displayName: payload.displayName},
    });
  });

  // Logout
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    cleanupRevokedTokens();
    if (req.user) {
      revokedTokenIds.set(req.user.jti, req.user.exp);
    }
    res.json({ok: true});
  });

  // Update credentials
  app.put('/api/auth/credentials', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    const envAuth = getEnvAuth();

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';

    if (envAuth.configured) {
      if (!safeEqualText(currentPassword, envAuth.password)) {
        res.status(401).json({error: 'Mevcut şifreniz doğrulanamadı.'});
        return;
      }
      const hasCredentialChange =
        (typeof req.body?.newUsername === 'string' &&
          req.body.newUsername.trim() &&
          req.body.newUsername.trim().toLocaleLowerCase('tr') !==
            envAuth.username.toLocaleLowerCase('tr')) ||
        (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0);
      if (hasCredentialChange) {
        res.status(400).json({
          error:
            'Kullanıcı adı ve şifre ortam ayarlarından (Secrets: TEACHER_USERNAME / TEACHER_PASSWORD) yönetiliyor. Değiştirmek için Secrets panelini güncelleyin.',
        });
        return;
      }

      const nextDisplayName =
        typeof req.body?.displayName === 'string' && req.body.displayName.trim()
          ? req.body.displayName.trim().slice(0, 80)
          : store.profileDisplayName || 'Türk Dili ve Edebiyatı Öğretmeni';
      store.profileDisplayName = nextDisplayName;
      saveStore(store);

      const payload: TokenPayload = {
        username: envAuth.username,
        displayName: nextDisplayName,
        exp: Date.now() + 24 * 60 * 60 * 1000,
        jti: crypto.randomUUID(),
      };
      const token = signToken(payload);
      res.json({
        token,
        user: {username: payload.username, displayName: payload.displayName},
      });
      return;
    }

    if (!store.auth) {
      res.status(404).json({error: 'Hesap bulunamadı.'});
      return;
    }

    if (!verifyPassword(currentPassword, store.auth.passwordHash)) {
      res.status(401).json({error: 'Mevcut şifreniz doğrulanamadı.'});
      return;
    }

    const nextUsername =
      typeof req.body?.newUsername === 'string' && req.body.newUsername.trim()
        ? req.body.newUsername.trim()
        : store.auth.username;
    const nextDisplayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim()
        ? req.body.displayName.trim().slice(0, 80)
        : store.auth.displayName;
    const nextPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (nextUsername.length < 3 || nextUsername.length > 40) {
      res.status(400).json({error: 'Kullanıcı adı 3-40 karakter olmalıdır.'});
      return;
    }
    if (nextPassword && nextPassword.length < 6) {
      res.status(400).json({error: 'Yeni şifre en az 6 karakter olmalıdır.'});
      return;
    }

    store.auth.username = nextUsername;
    store.auth.displayName = nextDisplayName;
    if (nextPassword) {
      store.auth.passwordHash = hashPassword(nextPassword);
    }
    saveStore(store);

    const payload: TokenPayload = {
      username: store.auth.username,
      displayName: store.auth.displayName,
      exp: Date.now() + 24 * 60 * 60 * 1000,
      jti: crypto.randomUUID(),
    };
    const token = signToken(payload);

    res.json({
      token,
      user: {username: payload.username, displayName: payload.displayName},
    });
  });

  // Get full workspace data
  app.get('/api/workspace', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();
    res.json({
      columns: store.columns,
      students: store.students,
      links: store.links,
      calendarEvents: store.calendarEvents,
      activePoemId: store.activePoemId,
      customPoems: store.customPoems,
    });
  });

  // Update active poem or add custom poem
  app.put('/api/poems/active', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const poemId = typeof req.body?.poemId === 'string' ? req.body.poemId.trim() : '';
    if (!poemId) {
      res.status(400).json({error: 'Geçersiz şiir seçimi.'});
      return;
    }
    const store = loadStore();
    store.activePoemId = poemId;
    saveStore(store);
    res.json({activePoemId: store.activePoemId});
  });

  app.post('/api/poems/custom', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const poet = typeof req.body?.poet === 'string' ? req.body.poet.trim().slice(0, 80) : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
    const rawLines = Array.isArray(req.body?.lines) ? req.body.lines : [];
    const lines = rawLines
      .filter((l: unknown): l is string => typeof l === 'string')
      .map((l: string) => l.trim().slice(0, 180))
      .filter((l: string) => l.length > 0)
      .slice(0, 12);

    if (!poet || !title || lines.length === 0) {
      res.status(400).json({error: 'Şair adı, şiir başlığı ve en az bir mısra girilmelidir.'});
      return;
    }

    const store = loadStore();
    const created: CustomPoem = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      poet,
      title,
      lines,
    };
    store.customPoems.push(created);
    store.activePoemId = created.id;
    saveStore(store);
    res.status(201).json({poem: created, activePoemId: store.activePoemId});
  });

  // Student tracking: update columns
  app.put('/api/students/columns', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rawCols = Array.isArray(req.body?.columns) ? req.body.columns : [];
    const cleaned = rawCols
      .filter((c: unknown): c is string => typeof c === 'string')
      .map((c: string) => c.trim().slice(0, 48))
      .filter((c: string) => c.length > 0);

    const uniqueCols = Array.from(new Set<string>(cleaned));
    if (uniqueCols.length === 0 || uniqueCols.length > 20) {
      res.status(400).json({error: 'En az 1, en fazla 20 takip sütunu tanımlanabilir.'});
      return;
    }

    const store = loadStore();
    const renameMap =
      req.body?.renameMap && typeof req.body.renameMap === 'object'
        ? (req.body.renameMap as Record<string, string>)
        : {};

    store.students = store.students.map((stu) => {
      const nextValues: Record<string, string> = {};
      for (const col of uniqueCols) {
        const oldKey = Object.keys(renameMap).find((k) => renameMap[k] === col);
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
    saveStore(store);
    res.json({columns: store.columns, students: store.students});
  });

  // Add student
  app.post('/api/students', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const className =
      typeof req.body?.className === 'string' ? req.body.className.trim().slice(0, 24) : '9-A';
    const studentNumber =
      typeof req.body?.studentNumber === 'string'
        ? req.body.studentNumber.trim().slice(0, 20)
        : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';

    if (!name) {
      res.status(400).json({error: 'Öğrenci adı ve soyadı zorunludur.'});
      return;
    }

    const store = loadStore();
    const values: Record<string, string> = {};
    for (const col of store.columns) {
      const incoming = req.body?.values?.[col];
      values[col] = typeof incoming === 'string' ? incoming.trim().slice(0, 60) : '';
    }

    const created: StudentRow = {
      id: `stu-${crypto.randomUUID().slice(0, 8)}`,
      name,
      className: className || '9-A',
      studentNumber,
      values,
      note,
      updatedAt: new Date().toISOString(),
    };
    store.students.push(created);
    saveStore(store);
    res.status(201).json({student: created});
  });

  // Update student
  app.put('/api/students/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const store = loadStore();
    const idx = store.students.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({error: 'Öğrenci kaydı bulunamadı.'});
      return;
    }

    const existing = store.students[idx];
    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim().slice(0, 100)
        : existing.name;
    const className =
      typeof req.body?.className === 'string'
        ? req.body.className.trim().slice(0, 24)
        : existing.className;
    const studentNumber =
      typeof req.body?.studentNumber === 'string'
        ? req.body.studentNumber.trim().slice(0, 20)
        : existing.studentNumber;
    const note =
      typeof req.body?.note === 'string'
        ? req.body.note.trim().slice(0, 300)
        : existing.note;

    const nextValues: Record<string, string> = {...existing.values};
    if (req.body?.values && typeof req.body.values === 'object') {
      for (const col of store.columns) {
        if (typeof req.body.values[col] === 'string') {
          nextValues[col] = req.body.values[col].trim().slice(0, 60);
        }
      }
    }

    store.students[idx] = {
      ...existing,
      name,
      className,
      studentNumber,
      note,
      values: nextValues,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    res.json({student: store.students[idx]});
  });

  // Delete student
  app.delete('/api/students/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const store = loadStore();
    const next = store.students.filter((s) => s.id !== id);
    if (next.length === store.students.length) {
      res.status(404).json({error: 'Öğrenci kaydı bulunamadı.'});
      return;
    }
    store.students = next;
    saveStore(store);
    res.json({ok: true});
  });

  // Import CSV into student tracking
  app.post('/api/students/import', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const defaultClass =
      typeof req.body?.className === 'string' && req.body.className.trim()
        ? req.body.className.trim().slice(0, 24)
        : '9-A';

    const cleanText = csvText.replace(/^\uFEFF/, '').trim();
    if (!cleanText) {
      res.status(400).json({error: 'CSV içeriği boş.'});
      return;
    }

    const lines: string[] = cleanText
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter((l: string) => l.length > 0);
    if (lines.length < 2) {
      res.status(400).json({error: 'CSV en az bir başlık satırı ve bir öğrenci satırı içermelidir.'});
      return;
    }

    const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
    const headerCells = parseCsvLine(lines[0], delimiter);
    const importedCols = headerCells
      .slice(1)
      .map((c) => c.trim().slice(0, 48))
      .filter((c) => c.length > 0);

    if (importedCols.length === 0) {
      res.status(400).json({error: 'CSV başlığında en az bir takip sütunu bulunmalıdır.'});
      return;
    }

    const store = loadStore();
    const targetCols =
      mode === 'replace'
        ? Array.from(new Set<string>(importedCols)).slice(0, 20)
        : Array.from(new Set<string>([...store.columns, ...importedCols])).slice(0, 20);

    const now = new Date().toISOString();
    const parsedRows: StudentRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = parseCsvLine(lines[i], delimiter);
      const name = (cells[0] || '').trim().slice(0, 100);
      if (!name) continue;
      const values: Record<string, string> = {};
      for (const col of targetCols) {
        values[col] = '';
      }
      importedCols.forEach((col, idx) => {
        if (targetCols.includes(col)) {
          values[col] = (cells[idx + 1] || '').trim().slice(0, 60);
        }
      });
      parsedRows.push({
        id: `stu-${crypto.randomUUID().slice(0, 8)}`,
        name,
        className: defaultClass,
        studentNumber: String(100 + i),
        values,
        note: '',
        updatedAt: now,
      });
    }

    if (parsedRows.length === 0) {
      res.status(400).json({error: 'CSV içinde geçerli öğrenci satırı bulunamadı.'});
      return;
    }

    if (mode === 'replace') {
      store.columns = targetCols;
      store.students = parsedRows;
    } else {
      store.columns = targetCols;
      const normalizedExisting = store.students.map((s) => {
        const nextVals: Record<string, string> = {};
        for (const col of targetCols) {
          nextVals[col] = s.values[col] ?? '';
        }
        return {...s, values: nextVals};
      });
      store.students = [...normalizedExisting, ...parsedRows];
    }

    saveStore(store);
    res.json({columns: store.columns, students: store.students, importedCount: parsedRows.length});
  });

  // Update primary links (AI Shares + Image Archive)
  app.put('/api/links', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const store = loadStore();

    if (typeof req.body?.aiSharesUrl === 'string') {
      const check = isValidHttpUrlOrEmpty(req.body.aiSharesUrl);
      if (!check.valid) {
        res.status(400).json({
          error: 'Yapay Zeka Paylaşımlarım bağlantısı http:// veya https:// ile başlamalıdır.',
        });
        return;
      }
      store.links.aiSharesUrl = check.normalized;
    }
    if (typeof req.body?.aiSharesTitle === 'string' && req.body.aiSharesTitle.trim()) {
      store.links.aiSharesTitle = req.body.aiSharesTitle.trim().slice(0, 80);
    }

    if (typeof req.body?.imageArchiveUrl === 'string') {
      const check = isValidHttpUrlOrEmpty(req.body.imageArchiveUrl);
      if (!check.valid) {
        res.status(400).json({
          error: 'Görsel Arşiv bağlantısı http:// veya https:// ile başlamalıdır.',
        });
        return;
      }
      store.links.imageArchiveUrl = check.normalized;
    }
    if (typeof req.body?.imageArchiveTitle === 'string' && req.body.imageArchiveTitle.trim()) {
      store.links.imageArchiveTitle = req.body.imageArchiveTitle.trim().slice(0, 80);
    }

    saveStore(store);
    res.json({links: store.links});
  });

  // Add extra resource link
  app.post('/api/links/resources', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const category =
      req.body?.category === 'ai' ||
      req.body?.category === 'archive' ||
      req.body?.category === 'literature'
        ? req.body.category
        : 'literature';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 200) : '';

    const check = isValidHttpUrlOrEmpty(rawUrl);
    if (!title || !check.valid || !check.normalized) {
      res.status(400).json({
        error: 'Başlık ve geçerli bir http:// veya https:// bağlantısı zorunludur.',
      });
      return;
    }

    const store = loadStore();
    const created: ExtraResource = {
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      title,
      url: check.normalized,
      category,
      description,
      createdAt: new Date().toISOString(),
    };
    store.links.extraResources.unshift(created);
    saveStore(store);
    res.status(201).json({resource: created, links: store.links});
  });

  app.delete(
    '/api/links/resources/:id',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id || '');
      const store = loadStore();
      store.links.extraResources = store.links.extraResources.filter((r) => r.id !== id);
      saveStore(store);
      res.json({links: store.links});
    },
  );

  // Calendar events CRUD
  app.post('/api/calendar', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const date = typeof req.body?.date === 'string' ? req.body.date.trim() : '';
    const time = typeof req.body?.time === 'string' ? req.body.time.trim().slice(0, 10) : '09:00';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 240) : '';
    const category =
      req.body?.category === 'ders' ||
      req.body?.category === 'sinav' ||
      req.body?.category === 'odev' ||
      req.body?.category === 'toplanti'
        ? req.body.category
        : 'ders';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) {
      res.status(400).json({error: 'Geçerli bir tarih ve etkinlik başlığı zorunludur.'});
      return;
    }

    const store = loadStore();
    const created: CalendarEvent = {
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      date,
      time: time || '09:00',
      title,
      category,
      description,
    };
    store.calendarEvents.push(created);
    store.calendarEvents.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    saveStore(store);
    res.status(201).json({event: created, calendarEvents: store.calendarEvents});
  });

  app.delete('/api/calendar/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const store = loadStore();
    store.calendarEvents = store.calendarEvents.filter((e) => e.id !== id);
    saveStore(store);
    res.json({calendarEvents: store.calendarEvents});
  });

  // Vite or static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
