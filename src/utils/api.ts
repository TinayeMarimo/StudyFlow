import {
  Assignment,
  AuthUser,
  StudentSettings,
  Subject,
  TutorHelpMode,
  TutorSource,
} from '../types/planner';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export interface PlannerStatePayload {
  subjects: Subject[];
  assignments: Assignment[];
  settings: StudentSettings;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
  message?: string;
}

async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return (await res.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

function notifyIfUnauthorized(res: Response): void {
  if (res.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('studyflow:auth-expired'));
  }
}

function buildHeaders(token: string | null, includeJson = false): HeadersInit {
  const headers: Record<string, string> = {
    'X-Requested-With': 'StudyFlow',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchCurrentUser(token: string | null): Promise<AuthUser | null> {
  const res = await fetch(`${API_BASE}/api/auth/me`, {
    method: 'GET',
    credentials: 'include',
    headers: buildHeaders(token),
  });
  if (!res.ok) return null;
  const data = await parseJsonSafe<{ user?: AuthUser }>(res);
  return data.user ?? null;
}

export async function signUpAccount(payload: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  gradeLevel?: string;
  school?: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/signup`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(null, true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<AuthResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to create account. Please try again.');
  }
  return data;
}

export async function loginAccount(payload: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(null, true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<AuthResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Invalid email or password.');
  }
  return data;
}

export async function logoutAccount(token: string | null): Promise<void> {
  await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(token, true),
    body: JSON.stringify({}),
  });
}

export async function requestPasswordReset(email: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(null, true),
    body: JSON.stringify({ email }),
  });
  const data = await parseJsonSafe<{ message?: string }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to process password reset request.');
  }
  return data.message || 'Recovery request processed.';
}

export async function fetchPlannerData(token: string | null): Promise<PlannerStatePayload> {
  const res = await fetch(`${API_BASE}/api/planner`, {
    method: 'GET',
    credentials: 'include',
    headers: buildHeaders(token),
  });
  notifyIfUnauthorized(res);
  const data = await parseJsonSafe<PlannerStatePayload>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load your planner data.');
  }
  return data;
}

export async function savePlannerDataToServer(
  token: string | null,
  payload: PlannerStatePayload
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/planner`, {
    method: 'PUT',
    credentials: 'include',
    headers: buildHeaders(token, true),
    body: JSON.stringify(payload),
  });
  notifyIfUnauthorized(res);
  if (!res.ok) {
    const data = await parseJsonSafe<Record<string, unknown>>(res);
    throw new Error(data.error || 'Failed to save planner changes.');
  }
}

export async function askStudyTutor(
  token: string | null,
  payload: {
    messages: { role: 'user' | 'model'; text: string }[];
    subjectName?: string;
    gradeLevel?: string;
    helpMode: TutorHelpMode;
    fastMode?: boolean;
    useSearch?: boolean;
    assignmentContext?: {
      title: string;
      description: string;
      dueDate: string;
      priority: string;
    } | null;
  }
): Promise<{ reply: string; sources: TutorSource[] }> {
  const res = await fetch('/api/ai/tutor', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(token, true),
    body: JSON.stringify(payload),
  });
  notifyIfUnauthorized(res);
  const data = await parseJsonSafe<{ reply?: string; sources?: TutorSource[] }>(res);
  if (!res.ok || !data.reply) {
    throw new Error(
      data.error || 'Unable to reach the AI Study Helper right now.'
    );
  }
  return {
    reply: data.reply,
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}

export async function transcribeAudioClip(
  token: string | null,
  payload: { audioBase64: string; mimeType: string }
): Promise<string> {
  const res = await fetch('/api/ai/transcribe', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(token, true),
    body: JSON.stringify(payload),
  });
  notifyIfUnauthorized(res);
  const data = await parseJsonSafe<{ transcript?: string }>(res);
  if (!res.ok || typeof data.transcript !== 'string') {
    throw new Error(
      data.error || 'Unable to transcribe audio right now.'
    );
  }
  return data.transcript;
}

export async function createLiveVoiceTicket(
  token: string | null
): Promise<string> {
  const res = await fetch('/api/ai/live-ticket', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(token, true),
    body: JSON.stringify({}),
  });
  notifyIfUnauthorized(res);
  const data = await parseJsonSafe<{ ticket?: string }>(res);
  if (!res.ok || !data.ticket) {
    throw new Error(
      data.error || 'Unable to start live voice session.'
    );
  }
  return data.ticket;
}
