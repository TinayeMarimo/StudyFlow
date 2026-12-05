import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Modality, ThinkingLevel } from '@google/genai';
import type { LiveServerMessage } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';

dotenv.config();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const SESSION_COOKIE = 'studyflow_session';
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'studyflow-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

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

const revokedTokens = new Map<string, number>();

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [tokenHash, expiresAt] of revokedTokens.entries()) {
    if (expiresAt <= now) {
      revokedTokens.delete(tokenHash);
    }
  }
}

function revokeSessionToken(token: string): void {
  const payload = verifySessionToken(token);
  if (!payload) return;
  if (revokedTokens.size > 1000) {
    pruneRevokedTokens();
  }
  revokedTokens.set(hashSessionToken(token), payload.exp);
}

function verifySessionToken(token: string): SessionPayload | null {
  if (revokedTokens.has(hashSessionToken(token))) {
    return null;
  }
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
    if (!key) continue;
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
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

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(y, m - 1, d);
  return (
    check.getFullYear() === y &&
    check.getMonth() === m - 1 &&
    check.getDate() === d
  );
}

const WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'letmein1',
  'welcome1',
  'admin123',
  'studyflow1',
]);

function validateStrictPassword(password: string, emailLocalPart: string): string | null {
  if (password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters long.';
  }
  if (/\s/.test(password)) {
    return 'Password cannot contain spaces.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include uppercase and lowercase letters plus at least one number.';
  }
  if (WEAK_PASSWORDS.has(password.toLowerCase())) {
    return 'Please choose a stronger, less common password.';
  }
  if (emailLocalPart.length >= 4 && password.toLowerCase().includes(emailLocalPart.toLowerCase())) {
    return 'Password should not contain your email username.';
  }
  return null;
}

type ServerGradeStage =
  | 'early-elementary'
  | 'upper-elementary'
  | 'middle-school'
  | 'high-school'
  | 'undergraduate'
  | 'graduate';

function classifyGradeStage(gradeLevel: string): {
  stage: ServerGradeStage;
  dailyGoalHours: number;
  pedagogy: string;
} {
  const lower = gradeLevel.toLowerCase();
  if (/kinder|pre-?k|grade\s*[1-3]\b/.test(lower)) {
    return {
      stage: 'early-elementary',
      dailyGoalHours: 1,
      pedagogy:
        'Use warm, simple everyday words, very short sentences, and playful concrete examples (like apples, blocks, or coins). Keep steps super easy to follow.',
    };
  }
  if (/grade\s*[4-5]\b|upper elementary/.test(lower)) {
    return {
      stage: 'upper-elementary',
      dailyGoalHours: 1.5,
      pedagogy:
        'Explain ideas clearly in friendly, encouraging language for ages 9–11. Use visual analogies, clear arithmetic/fraction steps, and simple vocabulary definitions.',
    };
  }
  if (/grade\s*[6-8]\b|middle/.test(lower)) {
    return {
      stage: 'middle-school',
      dailyGoalHours: 2,
      pedagogy:
        'Use structured middle-school clarity: define key academic terms first, bridge arithmetic to pre-algebra/scientific reasoning, and organize answers in clean numbered steps.',
    };
  }
  if (/phd|doctor|master|med|law|graduate/.test(lower)) {
    return {
      stage: 'graduate',
      dailyGoalHours: 5,
      pedagogy:
        'Provide rigorous graduate/professional precision: cite standard analytical frameworks, formal derivations, edge cases, and academic accuracy without oversimplifying.',
    };
  }
  if (/college|undergrad|bachelor|associate|trade|vocational/.test(lower)) {
    return {
      stage: 'undergraduate',
      dailyGoalHours: 4,
      pedagogy:
        'Provide university-level analytical depth, clear mathematical/scientific derivations, structured thesis/methodology guidance, and rigorous verification.',
    };
  }
  return {
    stage: 'high-school',
    dailyGoalHours: 3,
    pedagogy:
      'Use clear high-school academic rigor (grades 9–12 / AP / IB): connect concepts to standard formulas, essay structure, and exam-ready problem-solving steps.',
  };
}

const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();
const ipRateTracker = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function checkRateLimit(
  bucket: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (ipRateTracker.size > 2000) {
    for (const [k, v] of ipRateTracker.entries()) {
      if (v.resetAt <= now) ipRateTracker.delete(k);
    }
  }
  const existing = ipRateTracker.get(bucket);
  if (!existing || existing.resetAt <= now) {
    ipRateTracker.set(bucket, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function createDefaultUserPlannerData(
  fullName: string,
  gradeLevel = 'Grade 10 · High School',
  school = 'Northbridge Academy'
): UserPlannerData {
  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const yesterdayStr = toLocalDateStr(addDays(now, -1));
  const twoDaysAgoStr = toLocalDateStr(addDays(now, -2));
  const tomorrowStr = toLocalDateStr(addDays(now, 1));
  const inTwoDaysStr = toLocalDateStr(addDays(now, 2));
  const inThreeDaysStr = toLocalDateStr(addDays(now, 3));
  const inFiveDaysStr = toLocalDateStr(addDays(now, 5));
  const inSevenDaysStr = toLocalDateStr(addDays(now, 7));

  const cleanGrade = gradeLevel.trim().slice(0, 80) || 'Grade 10 · High School';
  const cleanSchool = school.trim().slice(0, 120) || 'Northbridge Academy';
  const { stage, dailyGoalHours } = classifyGradeStage(cleanGrade);

  return {
    subjects: [
      { id: 'subj-math', name: 'Mathematics', color: '#8B5CF6' },
      { id: 'subj-eng', name: 'English', color: '#3B82F6' },
      { id: 'subj-sci', name: 'Science', color: '#10B981' },
      { id: 'subj-phys', name: 'Physics', color: '#0EA5E9' },
      { id: 'subj-chem', name: 'Chemistry', color: '#14B8A6' },
      { id: 'subj-bio', name: 'Biology', color: '#22C55E' },
      { id: 'subj-geo', name: 'Geography', color: '#F59E0B' },
      { id: 'subj-hist', name: 'History', color: '#EC4899' },
      { id: 'subj-cs', name: 'Computer Science', color: '#06B6D4' },
      { id: 'subj-soc', name: 'Social Studies & Civics', color: '#F97316' },
      { id: 'subj-econ', name: 'Economics', color: '#84CC16' },
      { id: 'subj-lang', name: 'Foreign Languages', color: '#A855F7' },
      { id: 'subj-art', name: 'Art & Design', color: '#E11D48' },
      { id: 'subj-music', name: 'Music', color: '#6366F1' },
      { id: 'subj-pe', name: 'Physical Education', color: '#EF4444' },
      { id: 'subj-health', name: 'Health Education', color: '#059669' },
      { id: 'subj-rel', name: 'Religious & Moral Studies', color: '#D946EF' },
      { id: 'subj-bus', name: 'Business Studies', color: '#64748B' },
      { id: 'subj-psych', name: 'Psychology', color: '#7C3AED' },
      { id: 'subj-phil', name: 'Philosophy', color: '#4F46E5' },
    ],
    assignments:
      stage === 'early-elementary' || stage === 'upper-elementary'
        ? [
            {
              id: 'assign-1',
              title: 'Fun Math Practice: Word Problems Set',
              subjectId: 'subj-math',
              description:
                'Solve the 10 story problems and draw a quick sketch or number line to check your work.',
              dueDate: tomorrowStr,
              priority: 'High',
              completed: false,
              completedAt: null,
              createdAt: addDays(now, -2).toISOString(),
            },
            {
              id: 'assign-2',
              title: 'Reading Journal: Favorite Chapter Summary',
              subjectId: 'subj-eng',
              description:
                'Write 4–6 sentences describing the main character and what happened next.',
              dueDate: inThreeDaysStr,
              priority: 'Medium',
              completed: false,
              completedAt: null,
              createdAt: addDays(now, -3).toISOString(),
            },
            {
              id: 'assign-3',
              title: 'Solar System & Planets Mini-Poster',
              subjectId: 'subj-sci',
              description:
                'Label the planets in order from the Sun and include one cool fact for each.',
              dueDate: inFiveDaysStr,
              priority: 'Medium',
              completed: false,
              completedAt: null,
              createdAt: addDays(now, -2).toISOString(),
            },
            {
              id: 'assign-4',
              title: 'Weekly Spelling & Vocabulary Review',
              subjectId: 'subj-eng',
              description:
                'Practice spelling all 12 words aloud and use three of them in your own sentences.',
              dueDate: todayStr,
              priority: 'Low',
              completed: true,
              completedAt: now.toISOString(),
              createdAt: addDays(now, -4).toISOString(),
            },
          ]
        : stage === 'middle-school'
        ? [
            {
              id: 'assign-1',
              title: 'Pre-Algebra Linear Equations Worksheet',
              subjectId: 'subj-math',
              description:
                'Solve equations 1–16 showing each balancing step clearly.',
              dueDate: tomorrowStr,
              priority: 'High',
              completed: false,
              completedAt: null,
              createdAt: addDays(now, -3).toISOString(),
            },
            {
              id: 'assign-2',
              title: 'Persuasive Paragraph Outline & Topic Sentences',
              subjectId: 'subj-eng',
              description:
                'Draft a strong claim statement with two supporting pieces of evidence.',
              dueDate: inThreeDaysStr,
              priority: 'High',
              completed: false,
              completedAt: null,
              createdAt: addDays(now, -4).toISOString(),
            },
            {
              id: 'assign-3',
              title: 'Plant & Animal Cell Organelles Lab Diagram',
              subjectId: 'subj-bio',
              description:
                'Compare mitochondria, chloroplasts, and cell walls in your lab notebook.',
              dueDate: yesterdayStr,
              priority: 'High',
              completed: false,
              completedAt: null,
              createdAt: addDays(now, -5).toISOString(),
            },
            {
              id: 'assign-4',
              title: 'World Geography Map Quiz Prep',
              subjectId: 'subj-geo',
              description:
                'Review major mountain ranges, rivers, and climate regions.',
              dueDate: todayStr,
              priority: 'Medium',
              completed: true,
              completedAt: now.toISOString(),
              createdAt: addDays(now, -2).toISOString(),
            },
          ]
        : [
            {
              id: 'assign-1',
              title:
                stage === 'undergraduate' || stage === 'graduate'
                  ? 'Calculus Problem Set 4: Integration by Parts'
                  : 'Quadratic Equations & Functions Practice Set 4',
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
        gradeOrProgram: cleanGrade,
        school: cleanSchool,
        dailyGoalHours,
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
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '6mb' }));

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const rate = checkRateLimit(`signup:${getClientIp(req)}`, 15, 15 * 60 * 1000);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many signup attempts. Please wait ${rate.retryAfterSec}s before trying again.`,
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
    const emailRaw = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
    const acceptTerms = body?.acceptTerms === true;
    const gradeLevel =
      typeof body?.gradeLevel === 'string' && body.gradeLevel.trim()
        ? body.gradeLevel.trim().slice(0, 80)
        : 'Grade 10 · High School';
    const school =
      typeof body?.school === 'string' && body.school.trim()
        ? body.school.trim().slice(0, 120)
        : 'Northbridge Academy';

    if (fullName.length < 2 || fullName.length > 60) {
      res.status(400).json({ error: 'Full name must be between 2 and 60 characters.' });
      return;
    }
    if (!/[A-Za-z]/.test(fullName)) {
      res.status(400).json({ error: 'Please enter a valid student name.' });
      return;
    }
    if (!isValidEmail(emailRaw) || emailRaw.length > 120) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const emailLocalPart = emailRaw.split('@')[0] || '';
    const passwordIssue = validateStrictPassword(password, emailLocalPart);
    if (passwordIssue) {
      res.status(400).json({ error: passwordIssue });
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
    db.plannerByUser[newUser.id] = createDefaultUserPlannerData(
      fullName,
      gradeLevel,
      school
    );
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

    const attemptKey = `${getClientIp(req)}:${emailRaw}`;
    const now = Date.now();
    const record = failedLoginTracker.get(attemptKey);
    if (record && record.resetAt > now && record.count >= 6) {
      const waitMins = Math.max(1, Math.ceil((record.resetAt - now) / 60_000));
      res.status(429).json({
        error: `Too many failed login attempts. Please wait about ${waitMins} minute${waitMins === 1 ? '' : 's'} before trying again.`,
      });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.email === emailRaw);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      if (!record || record.resetAt <= now) {
        failedLoginTracker.set(attemptKey, { count: 1, resetAt: now + 15 * 60 * 1000 });
      } else {
        record.count += 1;
      }
      res.status(401).json({
        error: 'Invalid email or password. Please check your credentials and try again.',
      });
      return;
    }

    failedLoginTracker.delete(attemptKey);

    const token = signSessionToken(user, rememberMe);
    setSessionCookie(req, res, token, rememberMe);

    res.json({
      user: sanitizeUser(user),
      token,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const hasBearer =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ');
    if (!hasBearer && !verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const bearerToken = hasBearer ? authHeader.slice(7).trim() : '';
    const cookieToken = cookies[SESSION_COOKIE] || '';
    if (bearerToken) revokeSessionToken(bearerToken);
    if (cookieToken && cookieToken !== bearerToken) revokeSessionToken(cookieToken);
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
    const body = req.body as
      | { subjects?: unknown; assignments?: unknown; settings?: unknown }
      | undefined;

    if (
      !body ||
      !Array.isArray(body.subjects) ||
      !Array.isArray(body.assignments) ||
      !body.settings ||
      typeof body.settings !== 'object' ||
      Array.isArray(body.settings)
    ) {
      res.status(400).json({ error: 'Invalid planner payload.' });
      return;
    }

    if (body.subjects.length > 100 || body.assignments.length > 1000) {
      res.status(400).json({ error: 'Planner storage limit exceeded.' });
      return;
    }

    const sanitizedSubjects: StoredSubject[] = [];
    const seenSubjectIds = new Set<string>();
    const seenSubjectNames = new Set<string>();
    for (const raw of body.subjects) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : '';
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 60) : '';
      const color =
        typeof item.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(item.color.trim())
          ? item.color.trim()
          : '#8B5CF6';
      if (
        id &&
        name.length >= 2 &&
        /[A-Za-z0-9]/.test(name) &&
        !seenSubjectIds.has(id) &&
        !seenSubjectNames.has(name.toLowerCase())
      ) {
        seenSubjectIds.add(id);
        seenSubjectNames.add(name.toLowerCase());
        sanitizedSubjects.push({ id, name, color });
      }
    }

    const sanitizedAssignments: StoredAssignment[] = [];
    const seenAssignmentIds = new Set<string>();
    for (const raw of body.assignments) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : '';
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
      const rawSubjectId =
        typeof item.subjectId === 'string' ? item.subjectId.trim().slice(0, 80) : '';
      const subjectId = seenSubjectIds.has(rawSubjectId) ? rawSubjectId : '';
      const description =
        typeof item.description === 'string' ? item.description.slice(0, 1600) : '';
      const dueDate =
        typeof item.dueDate === 'string' && isValidCalendarDate(item.dueDate)
          ? item.dueDate
          : toLocalDateStr(new Date());
      const priority: 'Low' | 'Medium' | 'High' =
        item.priority === 'High' || item.priority === 'Low' ? item.priority : 'Medium';
      const completed = item.completed === true;
      const completedAt =
        completed && typeof item.completedAt === 'string' ? item.completedAt : null;
      const createdAt =
        typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString();

      if (id && title.length >= 2 && !seenAssignmentIds.has(id)) {
        seenAssignmentIds.add(id);
        sanitizedAssignments.push({
          id,
          title,
          subjectId,
          description,
          dueDate,
          priority,
          completed,
          completedAt,
          createdAt,
        });
      }
    }

    const rawSettings = body.settings as Record<string, unknown>;
    const rawProfile =
      rawSettings.profile && typeof rawSettings.profile === 'object'
        ? (rawSettings.profile as Record<string, unknown>)
        : {};
    const rawNotifications =
      rawSettings.notifications && typeof rawSettings.notifications === 'object'
        ? (rawSettings.notifications as Record<string, unknown>)
        : {};
    const parsedGoal = Number(rawProfile.dailyGoalHours);

    const sanitizedSettings: StoredSettings = {
      theme: rawSettings.theme === 'light' ? 'light' : 'dark',
      profile: {
        name:
          typeof rawProfile.name === 'string' && rawProfile.name.trim().length >= 2
            ? rawProfile.name.trim().slice(0, 60)
            : user.fullName,
        gradeOrProgram:
          typeof rawProfile.gradeOrProgram === 'string' && rawProfile.gradeOrProgram.trim()
            ? rawProfile.gradeOrProgram.trim().slice(0, 80)
            : 'Grade 10 · High School',
        school:
          typeof rawProfile.school === 'string'
            ? rawProfile.school.trim().slice(0, 120)
            : '',
        dailyGoalHours:
          Number.isFinite(parsedGoal) && parsedGoal >= 0.5 && parsedGoal <= 14
            ? Math.round(parsedGoal * 2) / 2
            : 3,
      },
      notifications: {
        deadlineReminders: rawNotifications.deadlineReminders !== false,
        overdueAlerts: rawNotifications.overdueAlerts !== false,
        weeklySummary: rawNotifications.weeklySummary !== false,
      },
    };

    const db = readDb();
    db.plannerByUser[user.id] = {
      subjects: sanitizedSubjects,
      assignments: sanitizedAssignments,
      settings: sanitizedSettings,
    };
    writeDb(db);
    res.json({ ok: true });
  });

  app.post('/api/ai/tutor', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as {
      messages?: { role?: unknown; text?: unknown }[];
      subjectName?: unknown;
      gradeLevel?: unknown;
      helpMode?: unknown;
      assignmentContext?: {
        title?: unknown;
        description?: unknown;
        dueDate?: unknown;
        priority?: unknown;
      } | null;
    } | undefined;

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please enter a question for the AI Study Helper.' });
      return;
    }

    const rawMessages = body.messages
      .slice(-16)
      .filter(
        (m): m is { role: 'user' | 'model'; text: string } =>
          (m.role === 'user' || m.role === 'model') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      );

    // Ensure clean role alternation so consecutive same-role entries never confuse the model
    const sanitizedMessages: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const m of rawMessages) {
      const cleanedText = m.text.trim().slice(0, 4000);
      const last = sanitizedMessages[sanitizedMessages.length - 1];
      if (last && last.role === m.role) {
        last.parts[0].text = `${last.parts[0].text}\n\n${cleanedText}`;
      } else {
        sanitizedMessages.push({
          role: m.role,
          parts: [{ text: cleanedText }],
        });
      }
    }

    if (
      sanitizedMessages.length === 0 ||
      sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
    ) {
      res.status(400).json({ error: 'Please send a valid student question.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI Study Helper is not connected to a Gemini API key yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const subjectName =
      typeof body.subjectName === 'string' && body.subjectName.trim()
        ? body.subjectName.trim().slice(0, 80)
        : 'General Schoolwork';
    const gradeLevel =
      typeof body.gradeLevel === 'string' && body.gradeLevel.trim()
        ? body.gradeLevel.trim().slice(0, 80)
        : 'School student';
    const helpMode =
      typeof body.helpMode === 'string' ? body.helpMode : 'step-by-step';
    const fastMode = (body as { fastMode?: unknown }).fastMode === true;
    const useSearch = (body as { useSearch?: unknown }).useSearch === true;

    const modeGuidance: Record<string, string> = {
      explain:
        'State the accurate answer or core concept clearly first, then explain it in plain, easy-to-understand language with a concrete, factually accurate example.',
      'step-by-step':
        'Solve the problem carefully and verify every intermediate calculation or fact first. Present clear numbered steps and state the exact verified final answer cleanly at the end (or upfront for simple direct questions).',
      hint:
        'Work out the true solution internally first so every hint is 100% mathematically and factually valid, then give helpful nudges and guiding questions without spoiling the final answer.',
      'check-work':
        'Independently solve the problem from scratch first to determine the exact correct answer. Then compare the student’s attempt step-by-step: confirm what is right, pinpoint any exact mistake, and show the corrected solution.',
      quiz:
        'Create 3 short, accurate, solvable practice questions at the student’s level with unambiguous wording, and wait for their answers before revealing solutions.',
      'study-tips':
        'Provide practical, evidence-based, actionable study tips and academic advice tailored to the student’s grade level and subject. Focus on proven techniques like active recall, spaced repetition, and practice testing.',
    };

    const assignmentLines: string[] = [];
    if (body.assignmentContext && typeof body.assignmentContext === 'object') {
      const title =
        typeof body.assignmentContext.title === 'string'
          ? body.assignmentContext.title.trim().slice(0, 160)
          : '';
      const desc =
        typeof body.assignmentContext.description === 'string'
          ? body.assignmentContext.description.trim().slice(0, 600)
          : '';
      const dueDate =
        typeof body.assignmentContext.dueDate === 'string'
          ? body.assignmentContext.dueDate.trim().slice(0, 32)
          : '';
      if (title) assignmentLines.push(`Assignment Title: ${title}`);
      if (desc) assignmentLines.push(`Assignment Details: ${desc}`);
      if (dueDate) assignmentLines.push(`Due Date: ${dueDate}`);
    }

    const currentDateStr = toLocalDateStr(new Date());
    const gradeProfile = classifyGradeStage(gradeLevel);
    const systemInstruction = [
      'You are StudyFlow AI Study Helper, a highly accurate, structured, grade-calibrated school tutor.',
      `Current date: ${currentDateStr}. Student grade/level: ${gradeLevel}. Subject: ${subjectName}.`,
      `Grade-level calibration: ${gradeProfile.pedagogy}`,
      assignmentLines.length > 0
        ? `Current assignment context:\n${assignmentLines.join('\n')}`
        : '',
      `Teaching approach: ${modeGuidance[helpMode] || modeGuidance['step-by-step']}`,
      [
        'Strict accuracy & formatting rules (follow without exception):',
        '1. Double-check all arithmetic, algebra, equations, unit conversions, scientific facts, historical dates, grammar rules, and code before writing your answer.',
        '2. Never guess or invent facts, formulas, citations, quotes, or page numbers. If a question is missing required text, numbers, or a diagram, clearly tell the student what is missing and ask for it.',
        '3. Match vocabulary, mathematical notation, and depth strictly to the student grade/level above.',
        '4. Use plain, readable math notation (for example ×, ÷, ², √, ≈, →) instead of raw LaTeX $...$ dollar signs so answers read cleanly.',
        '5. Keep explanations concise, structured, encouraging, and academically honest.',
      ].join('\n'),
    ]
      .filter(Boolean)
      .join('\n\n');

    const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> => {
      return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`TIMEOUT_${label}`));
        }, ms);
        promise.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          }
        );
      });
    };

    const extractSources = (
      chunks:
        | Array<{ web?: { uri?: string; title?: string } }>
        | undefined
    ): { title: string; url: string }[] => {
      if (!Array.isArray(chunks)) return [];
      const seen = new Set<string>();
      const out: { title: string; url: string }[] = [];
      for (const c of chunks) {
        const uri = c?.web?.uri?.trim();
        if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
        seen.add(uri);
        out.push({
          title: (c.web?.title || uri).trim().slice(0, 120),
          url: uri,
        });
        if (out.length >= 4) break;
      }
      return out;
    };

    const callTutorModel = async (
      modelId: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
      enableSearch: boolean,
      omitThinking = false
    ): Promise<{ reply: string; sources: { title: string; url: string }[] }> => {
      const needsDeepReasoning =
        assignmentLines.length > 0 ||
        helpMode === 'check-work' ||
        helpMode === 'step-by-step' ||
        helpMode === 'hint';

      const thinkingLevel =
        modelId === 'gemini-4-hydrogen'
          ? needsDeepReasoning
            ? ThinkingLevel.HIGH
            : ThinkingLevel.MEDIUM
          : fastMode
          ? ThinkingLevel.MEDIUM
          : needsDeepReasoning
          ? ThinkingLevel.HIGH
          : ThinkingLevel.MEDIUM;

      const config: {
        systemInstruction: string;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
        tools?: Array<{ googleSearch: Record<string, never> }>;
      } = {
        systemInstruction,
      };

      if (!omitThinking) {
        config.thinkingConfig = { thinkingLevel };
      }

      if (enableSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const timeoutMs = modelId === 'gemini-4-hydrogen' ? 22_000 : 25_000;
      const response = await withTimeout(
        ai.models.generateContent({
          model: modelId,
          contents: sanitizedMessages,
          config,
        }),
        timeoutMs,
        modelId
      );

      const replyText = response.text?.trim();
      if (!replyText) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }
      const sources = enableSearch
        ? extractSources(
            response.candidates?.[0]?.groundingMetadata?.groundingChunks
          )
        : [];
      return { reply: replyText, sources };
    };

    const cooldownPath = path.resolve(DATA_DIR, '.hydrogen-cooldown.json');
    const searchCooldownPath = path.resolve(DATA_DIR, '.search-cooldown.json');

    const getCooldownUntil = (filePath: string): number => {
      try {
        if (!fs.existsSync(filePath)) return 0;
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as { until?: number };
        return typeof parsed.until === 'number' ? parsed.until : 0;
      } catch {
        return 0;
      }
    };

    const setCooldown = (filePath: string, msg: string, defaultMs = 60 * 60 * 1000): void => {
      let delayMs = defaultMs;
      const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/);
      if (retryMatch) {
        const secs = Number(retryMatch[1]);
        if (Number.isFinite(secs) && secs > 0) {
          delayMs = Math.min(secs * 1000, 12 * 60 * 60 * 1000);
        }
      }
      try {
        ensureDbDir();
        fs.writeFileSync(filePath, JSON.stringify({ until: Date.now() + delayMs }), 'utf-8');
      } catch {
        // Ignore disk write failure
      }
    };

    const isAuthError = (msg: string): boolean =>
      msg.includes('API_KEY_INVALID') ||
      msg.includes('PERMISSION_DENIED') ||
      msg.includes('403');

    const isQuotaError = (msg: string): boolean =>
      msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429');

    try {
      const hydrogenInCooldown = getCooldownUntil(cooldownPath) > Date.now();
      const searchInCooldown = getCooldownUntil(searchCooldownPath) > Date.now();
      const shouldSearch = useSearch && !fastMode && !searchInCooldown;

      const attempts: Array<{
        model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
        search: boolean;
        omitThinking?: boolean;
      }> = [];

      if (fastMode || hydrogenInCooldown) {
        if (shouldSearch) {
          attempts.push({ model: 'gemini-3.1-flash-lite', search: true });
        }
        attempts.push({ model: 'gemini-3.1-flash-lite', search: false });
        attempts.push({ model: 'gemini-3.1-flash-lite', search: false, omitThinking: true });
        attempts.push({ model: 'gemini-3.1-flash-lite', search: false, omitThinking: true });
      } else {
        if (shouldSearch) {
          attempts.push({ model: 'gemini-4-hydrogen', search: true });
        }
        attempts.push({ model: 'gemini-4-hydrogen', search: false });
        attempts.push({ model: 'gemini-3.1-flash-lite', search: false });
        attempts.push({ model: 'gemini-3.1-flash-lite', search: false, omitThinking: true });
      }

      let result: { reply: string; sources: { title: string; url: string }[] } | null = null;
      let lastErr: unknown = null;

      for (let i = 0; i < attempts.length; i++) {
        const current = attempts[i];
        try {
          result = await callTutorModel(
            current.model,
            current.search,
            Boolean(current.omitThinking)
          );
          break;
        } catch (err: unknown) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(
            `[AI Tutor] attempt ${i + 1} (${current.model}, search=${current.search}, omitThinking=${Boolean(current.omitThinking)}) failed:`,
            msg
          );
          if (isAuthError(msg)) {
            throw err;
          }
          if (current.search) {
            if (isQuotaError(msg)) {
              setCooldown(searchCooldownPath, msg, 30 * 60 * 1000);
            }
            continue;
          }
          if (isQuotaError(msg)) {
            if (current.model === 'gemini-4-hydrogen') {
              setCooldown(cooldownPath, msg);
              continue;
            }
            throw err;
          }
          if (i < attempts.length - 1) {
            await new Promise((r) => setTimeout(r, 350 * (i + 1)));
          }
        }
      }

      if (!result) {
        throw lastErr instanceof Error ? lastErr : new Error('EMPTY_MODEL_RESPONSE');
      }

      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[AI Tutor] request failed:', message);
      if (isAuthError(message)) {
        res.status(403).json({
          error:
            'Your Gemini API key could not be verified. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (isQuotaError(message)) {
        res.status(429).json({
          error:
            'AI Study Helper reached its free-tier quota limit. Please wait a moment or select a billing-enabled API key in Settings > Secrets.',
        });
        return;
      }
      const isTimeoutOrBusy =
        message.startsWith('TIMEOUT_') ||
        message.includes('503') ||
        message.includes('UNAVAILABLE');
      res.status(502).json({
        error: isTimeoutOrBusy
          ? 'The AI service is temporarily busy and took too long to respond. Please click Try Again.'
          : 'Unable to get a response from AI Study Helper right now. Please try again.',
      });
    }
  });

  app.post('/api/ai/transcribe', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { audioBase64?: unknown; mimeType?: unknown } | undefined;
    const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';
    const baseMime = rawMime.split(';')[0].trim().toLowerCase();

    const allowedAudioMimes = new Set([
      'audio/webm',
      'audio/mp4',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/ogg',
      'audio/aac',
    ]);
    const mimeType = allowedAudioMimes.has(baseMime) ? baseMime : 'audio/webm';

    if (!audioBase64 || audioBase64.length > 5_500_000) {
      res.status(400).json({ error: 'Please record a short audio clip first.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Audio transcription is not connected to a Gemini API key yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe the spoken student audio accurately into plain text. Return only the spoken words.',
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'No speech was detected in that recording. Try speaking closer to the microphone.',
        });
        return;
      }

      res.json({ transcript });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'Your Gemini API key could not be verified. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Transcription rate limit reached. Please wait a moment and try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to transcribe your audio right now. Please try again.',
      });
    }
  });

  const liveTickets = new Map<
    string,
    { userId: string; fullName: string; expiresAt: number }
  >();

  app.post('/api/ai/live-ticket', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Voice Tutor is not connected to a Gemini API key yet. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const now = Date.now();
    for (const [k, v] of liveTickets.entries()) {
      if (v.expiresAt <= now) liveTickets.delete(k);
    }

    const ticket = crypto.randomBytes(24).toString('base64url');
    liveTickets.set(ticket, {
      userId: req.authUser!.id,
      fullName: req.authUser!.fullName,
      expiresAt: now + 60_000,
    });

    res.json({ ticket });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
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

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    if (parsedUrl.pathname !== '/api/ai/live') {
      return;
    }

    const ticket = parsedUrl.searchParams.get('ticket') || '';
    const ticketInfo = ticket ? liveTickets.get(ticket) : undefined;
    if (ticket) {
      liveTickets.delete(ticket);
    }

    let authedUserName = ticketInfo && ticketInfo.expiresAt > Date.now()
      ? ticketInfo.fullName
      : '';

    if (!authedUserName) {
      const cookies = parseCookies(req.headers.cookie);
      const sessionCookie = cookies[SESSION_COOKIE];
      const payload = sessionCookie ? verifySessionToken(sessionCookie) : null;
      if (payload) {
        const db = readDb();
        const found = db.users.find((u) => u.id === payload.sub);
        if (found) authedUserName = found.fullName;
      }
    }

    if (!authedUserName) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const subjectParam = (parsedUrl.searchParams.get('subject') || 'General Schoolwork').slice(0, 80);
    const gradeParam = (parsedUrl.searchParams.get('grade') || 'School student').slice(0, 80);
    const assignmentParam = (parsedUrl.searchParams.get('assignment') || '').slice(0, 160);

    wss.handleUpgrade(req, socket, head, async (clientWs: WebSocket) => {
      const ai = getGeminiClient();
      if (!ai) {
        clientWs.send(
          JSON.stringify({
            error: 'Gemini API key is missing. Configure GEMINI_API_KEY in Settings > Secrets.',
          })
        );
        clientWs.close();
        return;
      }

      const gradeProfile = classifyGradeStage(gradeParam);
      const systemInstruction = [
        `You are StudyFlow Voice Tutor speaking live with ${authedUserName} (${gradeParam}).`,
        `Current subject focus: ${subjectParam}.`,
        assignmentParam ? `Current assignment: ${assignmentParam}.` : '',
        `Grade calibration: ${gradeProfile.pedagogy}`,
        'Speak warmly, clearly, and concisely in short, friendly spoken sentences. Double-check facts and arithmetic carefully before speaking.',
      ]
        .filter(Boolean)
        .join(' ');

      let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
      let closed = false;

      try {
        liveSession = await ai.live.connect({
          model: 'gemini-3.8-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Zephyr' },
              },
            },
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              if (!closed && clientWs.readyState === clientWs.OPEN) {
                clientWs.send(JSON.stringify({ ready: true }));
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (closed || clientWs.readyState !== clientWs.OPEN) return;
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({ inputTranscript: content.inputTranscription.text })
                );
              }
              if (content?.outputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({ outputTranscript: content.outputTranscription.text })
                );
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                }
              }
              if (content?.interrupted) {
                clientWs.send(JSON.stringify({ interrupted: true }));
              }
              if (content?.turnComplete) {
                clientWs.send(JSON.stringify({ turnComplete: true }));
              }
            },
            onerror: () => {
              if (!closed && clientWs.readyState === clientWs.OPEN) {
                clientWs.send(
                  JSON.stringify({ error: 'Voice Tutor connection encountered an error.' })
                );
              }
            },
            onclose: () => {
              if (!closed && clientWs.readyState === clientWs.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to start live voice session.';
        if (clientWs.readyState === clientWs.OPEN) {
          clientWs.send(JSON.stringify({ error: msg }));
          clientWs.close();
        }
        return;
      }

      clientWs.on('message', (raw) => {
        if (!liveSession || closed) return;
        try {
          const parsed = JSON.parse(raw.toString()) as {
            audio?: string;
            text?: string;
          };
          if (typeof parsed.audio === 'string' && parsed.audio.length > 0) {
            liveSession.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (typeof parsed.text === 'string' && parsed.text.trim()) {
            liveSession.sendRealtimeInput({
              text: parsed.text.trim().slice(0, 1000),
            });
          }
        } catch {
          // Ignore malformed client frames
        }
      });

      const cleanup = () => {
        if (closed) return;
        closed = true;
        try {
          liveSession?.close();
        } catch {
          // Ignore close errors
        }
      };

      clientWs.on('close', cleanup);
      clientWs.on('error', cleanup);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyFlow server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
