import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const SESSION_COOKIE = 'studyflow_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'studyflow-db.json');

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredSubject {
  id: string;
  name: string;
  color: string;
}

interface StoredAssignment {
  id: string;
  title: string;
  subjectId: string;
  description: string;
  dueDate: string;
  priority: 'Low' | 'Medium' | 'High';
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

interface StoredSettings {
  theme: 'dark' | 'light';
  profile: {
    name: string;
    gradeOrProgram: string;
    school: string;
    dailyGoalHours: number;
  };
  notifications: {
    deadlineReminders: boolean;
    overdueAlerts: boolean;
    weeklySummary: boolean;
  };
}

interface UserPlannerData {
  subjects: StoredSubject[];
  assignments: StoredAssignment[];
  settings: StoredSettings;
}

interface DatabaseSchema {
  users: StoredUser[];
  plannerByUser: Record<string, UserPlannerData>;
}

interface SessionPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authViaCookie?: boolean;
}

function ensureDbDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readDb(): DatabaseSchema {
  ensureDbDir();
  if (!fs.existsSync(DB_PATH)) {
    return { users: [], plannerByUser: {} };
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      plannerByUser:
        parsed.plannerByUser && typeof parsed.plannerByUser === 'object'
          ? parsed.plannerByUser
          : {},
    };
  } catch {
    return { users: [], plannerByUser: {} };
  }
}

function writeDb(db: DatabaseSchema): void {
  ensureDbDir();
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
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
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf-8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf-8');
}

function signSessionToken(user: StoredUser, rememberMe: boolean): string {
  const now = Date.now();
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    iat: now,
    exp: now + ttlMs,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (!payload.sub || !payload.exp || payload.exp <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

function setSessionCookie(
  req: Request,
  res: Response,
  token: string,
  rememberMe: boolean
): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${30 * 24 * 60 * 60}`);
  }
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function createDefaultUserPlannerData(fullName: string): UserPlannerData {
  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const yesterdayStr = toLocalDateStr(addDays(now, -1));
  const twoDaysAgoStr = toLocalDateStr(addDays(now, -2));
  const tomorrowStr = toLocalDateStr(addDays(now, 1));
  const inTwoDaysStr = toLocalDateStr(addDays(now, 2));
  const inThreeDaysStr = toLocalDateStr(addDays(now, 3));
  const inFiveDaysStr = toLocalDateStr(addDays(now, 5));
  const inSevenDaysStr = toLocalDateStr(addDays(now, 7));

  return {
    subjects: [
      { id: 'subj-math', name: 'Mathematics', color: '#8B5CF6' },
      { id: 'subj-eng', name: 'English', color: '#3B82F6' },
      { id: 'subj-sci', name: 'Science', color: '#10B981' },
      { id: 'subj-geo', name: 'Geography', color: '#F59E0B' },
      { id: 'subj-hist', name: 'History', color: '#EC4899' },
      { id: 'subj-cs', name: 'Computer Science', color: '#06B6D4' },
    ],
    assignments: [
      {
        id: 'assign-1',
        title: 'Calculus Problem Set 4: Integration by Parts',
        subjectId: 'subj-math',
        description:
          'Complete exercises 1 through 18 in Chapter 6 and show full step-by-step derivations.',
        dueDate: tomorrowStr,
        priority: 'High',
        completed: false,
        completedAt: null,
        createdAt: addDays(now, -4).toISOString(),
      },
      {
        id: 'assign-2',
        title: 'Literary Analysis Essay Draft',
        subjectId: 'subj-eng',
        description:
          'Write a 1,200-word analysis examining narrative voice and symbolism in Chapters 3–5.',
        dueDate: inThreeDaysStr,
        priority: 'High',
        completed: false,
        completedAt: null,
        createdAt: addDays(now, -5).toISOString(),
      },
      {
        id: 'assign-3',
        title: 'Cellular Respiration Lab Report',
        subjectId: 'subj-sci',
        description:
          'Summarize respirometer trial data, plot oxygen consumption rates, and answer discussion prompts.',
        dueDate: yesterdayStr,
        priority: 'High',
        completed: false,
        completedAt: null,
        createdAt: addDays(now, -6).toISOString(),
      },
      {
        id: 'assign-4',
        title: 'Climate Zones & Biomes Map Worksheet',
        subjectId: 'subj-geo',
        description:
          'Label major precipitation belts and compare coastal versus continental temperature patterns.',
        dueDate: todayStr,
        priority: 'Medium',
        completed: true,
        completedAt: now.toISOString(),
        createdAt: addDays(now, -3).toISOString(),
      },
      {
        id: 'assign-5',
        title: 'Industrial Revolution Primary Source Review',
        subjectId: 'subj-hist',
        description:
          'Compare two factory inspection testimonies from 1842 and outline key economic shifts.',
        dueDate: inFiveDaysStr,
        priority: 'Medium',
        completed: false,
        completedAt: null,
        createdAt: addDays(now, -2).toISOString(),
      },
      {
        id: 'assign-6',
        title: 'Binary Search Tree Implementation',
        subjectId: 'subj-cs',
        description:
          'Implement insert, search, and in-order traversal methods with unit tests for edge cases.',
        dueDate: inTwoDaysStr,
        priority: 'Medium',
        completed: false,
        completedAt: null,
        createdAt: addDays(now, -3).toISOString(),
      },
      {
        id: 'assign-7',
        title: 'Trigonometric Identities Quiz Prep',
        subjectId: 'subj-math',
        description:
          'Review double-angle formulas and complete the 10 practice proofs.',
        dueDate: twoDaysAgoStr,
        priority: 'Low',
        completed: true,
        completedAt: addDays(now, -2).toISOString(),
        createdAt: addDays(now, -7).toISOString(),
      },
      {
        id: 'assign-8',
        title: 'Algorithms Complexity Worksheet',
        subjectId: 'subj-cs',
        description:
          'Determine Big-O time and space bounds for recursive sorting routines.',
        dueDate: inSevenDaysStr,
        priority: 'Low',
        completed: true,
        completedAt: addDays(now, -1).toISOString(),
        createdAt: addDays(now, -5).toISOString(),
      },
    ],
    settings: {
      theme: 'dark',
      profile: {
        name: fullName || 'Student',
        gradeOrProgram: 'Undergraduate · Year 2',
        school: 'Northbridge Academy',
        dailyGoalHours: 3,
      },
      notifications: {
        deadlineReminders: true,
        overdueAlerts: true,
        weeklySummary: true,
      },
    },
  };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function verifyCsrfForCookieMutation(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'StudyFlow') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      const originHost = new URL(origin).host;
      return originHost === host.split(',')[0].trim();
    } catch {
      return false;
    }
  }
  return false;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let viaCookie = false;

  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE]) {
      token = cookies[SESSION_COOKIE];
      viaCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (
    viaCookie &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
    !verifyCsrfForCookieMutation(req)
  ) {
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Your session has expired. Please log in again.' });
    return;
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }

  req.authUser = user;
  req.authViaCookie = viaCookie;
  next();
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    createdAt: user.createdAt,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set([
    'https://sf2.online',
    'https://www.sf2.online',
  ]);

  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE, OPTIONS'
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
    }

    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }

    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
    const emailRaw = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
    const acceptTerms = body?.acceptTerms === true;

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (!isValidEmail(emailRaw) || emailRaw.length > 120) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      res.status(400).json({
        error: 'Password must include at least one letter and one number.',
      });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }
    if (!acceptTerms) {
      res.status(400).json({ error: 'You must accept the Terms and Conditions to continue.' });
      return;
    }

    const db = readDb();
    if (db.users.some((u) => u.email === emailRaw)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please log in instead.',
      });
      return;
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomUUID()}`,
      fullName,
      email: emailRaw,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    db.plannerByUser[newUser.id] = createDefaultUserPlannerData(fullName);
    writeDb(db);

    const token = signSessionToken(newUser, true);
    setSessionCookie(req, res, token, true);

    res.status(201).json({
      user: sanitizeUser(newUser),
      token,
      message: 'Account created successfully! Preparing your StudyFlow workspace...',
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const emailRaw = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = body?.rememberMe === true;

    if (!isValidEmail(emailRaw) || !password) {
      res.status(400).json({ error: 'Please enter both your email and password.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.email === emailRaw);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({
        error: 'Invalid email or password. Please check your credentials and try again.',
      });
      return;
    }

    const token = signSessionToken(user, rememberMe);
    setSessionCookie(req, res, token, rememberMe);

    res.json({
      user: sanitizeUser(user),
      token,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const hasBearer =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.startsWith('Bearer ');
    if (!hasBearer && !verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const emailRaw = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!isValidEmail(emailRaw)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    res.json({
      message:
        'If an account exists for that email, password recovery instructions have been queued. In local preview mode without an email server, please contact your administrator or create a new student account.',
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    res.json({ user: sanitizeUser(req.authUser) });
  });

  app.get('/api/planner', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const db = readDb();
    let data = db.plannerByUser[user.id];
    if (!data) {
      data = createDefaultUserPlannerData(user.fullName);
      db.plannerByUser[user.id] = data;
      writeDb(db);
    }
    res.json(data);
  });

  app.put('/api/planner', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as Partial<UserPlannerData> | undefined;

    if (
      !body ||
      !Array.isArray(body.subjects) ||
      !Array.isArray(body.assignments) ||
      !body.settings ||
      typeof body.settings !== 'object'
    ) {
      res.status(400).json({ error: 'Invalid planner payload.' });
      return;
    }

    if (body.subjects.length > 100 || body.assignments.length > 1000) {
      res.status(400).json({ error: 'Planner storage limit exceeded.' });
      return;
    }

    const db = readDb();
    db.plannerByUser[user.id] = {
      subjects: body.subjects,
      assignments: body.assignments,
      settings: body.settings,
    };
    writeDb(db);
    res.json({ ok: true });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyFlow server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
