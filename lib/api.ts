import { clearAuth } from './auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

function getToken() {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem('authToken');
}

export interface AppErrorDetail {
  title: string;
  message: string;
  status?: number;
}

export function notifyUserError(detail: AppErrorDetail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<AppErrorDetail>('app:api-error', { detail }));
  }
}

function buildFriendlyError(status: number, rawText: string, path: string): AppErrorDetail {
  let parsedMessage = '';
  try {
    const json = JSON.parse(rawText);
    if (Array.isArray(json.message)) {
      parsedMessage = json.message.join('. ');
    } else if (typeof json.message === 'string') {
      parsedMessage = json.message;
    }
  } catch {
    parsedMessage = rawText?.trim() || '';
  }

  switch (status) {
    case 400:
      return {
        title: 'Please Check Your Input',
        message: parsedMessage || 'Some of the information you entered is invalid. Please review the form and try again.',
        status,
      };
    case 401: {
      const isPasswordLogin = path.includes('/auth/login');
      const isGoogleLogin = path.includes('/auth/google');
      return {
        title: isPasswordLogin || isGoogleLogin ? 'Sign In Failed' : 'Session Expired',
        message: isPasswordLogin
          ? 'The email or password you entered is incorrect. Please try again.'
          : isGoogleLogin
            ? parsedMessage || 'Google sign-in failed. Please use your registered @univ.jfn.ac.lk account.'
            : 'Your session has expired. Please sign in again to continue.',
        status,
      };
    }
    case 403:
      return {
        title: 'Access Denied',
        message: 'You do not have permission to perform this action. Please contact an administrator if needed.',
        status,
      };
    case 404:
      return {
        title: 'Record Not Found',
        message: parsedMessage || 'The requested item could not be found. It may have been removed.',
        status,
      };
    case 409:
      return {
        title: 'Duplicate Record',
        message: parsedMessage || 'This record already exists. Please check for duplicate IDs, NIC numbers, or emails.',
        status,
      };
    case 413:
      return {
        title: 'File Too Large',
        message: 'The uploaded image is too large. Please choose a smaller image (under 1 MB).',
        status,
      };
    case 429:
      return {
        title: 'Too Many Attempts',
        message: 'You have made too many requests in a short time. Please wait a minute and try again.',
        status,
      };
    case 502:
    case 503:
      return {
        title: 'Email / Service Unavailable',
        message: parsedMessage || 'A required service is currently unavailable. Please try again later.',
        status,
      };
    default:
      return {
        title: 'Something Went Wrong',
        message: 'The server encountered an unexpected error. Please try again in a moment.',
        status,
      };
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');

  const token = getToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const method = (options.method ?? 'GET').toUpperCase();
  const url = `${API_URL}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      cache: 'no-store',
    });
  } catch (networkError) {
    const friendly: AppErrorDetail = {
      title: 'Connection Problem',
      message: 'Unable to reach the server. Please check your internet connection or make sure the backend server is running.',
    };
    console.error('[API Network Error]', {
      method,
      url,
      timestamp: new Date().toISOString(),
      error: networkError,
    });
    notifyUserError(friendly);
    throw new Error(friendly.message);
  }

  if (!response.ok) {
    const rawText = await response.text();
    const friendly = buildFriendlyError(response.status, rawText, path);

    // Detailed developer diagnostics in browser console (never logs passwords)
    console.error(`[API Error ${response.status}] ${method} ${url}`, {
      status: response.status,
      statusText: response.statusText,
      path,
      friendlyTitle: friendly.title,
      friendlyMessage: friendly.message,
      rawResponse: rawText,
      timestamp: new Date().toISOString(),
    });

    notifyUserError(friendly);

    if (response.status === 401 && typeof window !== 'undefined' && !path.includes('/auth/login')) {
      clearAuth();
      if (window.location.pathname !== '/login') {
        window.setTimeout(() => {
          window.location.href = '/login';
        }, 1200);
      }
    }

    throw new Error(friendly.message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function login(email: string, password: string) {
  return apiRequest<{
    accessToken: string;
    mustChangePassword?: boolean;
    user: { id: number; email: string; role: string; fullName: string; mustChangePassword?: boolean };
  }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function loginWithGoogle(credential: string) {
  return apiRequest<{
    accessToken: string;
    mustChangePassword?: boolean;
    user: { id: number; email: string; role: string; fullName: string; mustChangePassword?: boolean };
  }>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
}
