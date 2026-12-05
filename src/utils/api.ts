import { Assignment, AuthUser, StudentSettings, Subject } from '../types/planner';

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
  if (!res.ok) {
    const data = await parseJsonSafe<Record<string, unknown>>(res);
    throw new Error(data.error || 'Failed to save planner changes.');
  }
}
