import type { ApiResponse } from '../types';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path}`;
}

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(resolveApiUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const json = (await res.json()) as ApiResponse<{ accessToken: string }>;
      accessToken = json.data.accessToken;
      return accessToken;
    } catch {
      accessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export class ApiError extends Error {
  public status: number;
  public code: string;
  public details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers, body, ...rest } = options;
  const isFormData = body instanceof FormData;

  const finalHeaders: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(headers as Record<string, string> | undefined),
  };

  if (accessToken) {
    finalHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const fullUrl = resolveApiUrl(path);

  let response = await fetch(fullUrl, {
    ...rest,
    headers: finalHeaders,
    body,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRefresh && !path.includes('/api/auth/')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      finalHeaders.Authorization = `Bearer ${newToken}`;
      response = await fetch(fullUrl, {
        ...rest,
        headers: finalHeaders,
        body,
        credentials: 'include',
      });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json') && response.status === 404) {
    throw new ApiError(
      'Backend API server is not connected yet. Please deploy the Node.js + MySQL backend (e.g. Render) and configure VITE_API_URL.',
      404,
      'BACKEND_NOT_CONNECTED'
    );
  }

  const json = (await response.json().catch(() => ({}))) as ApiResponse<T>;
  if (!response.ok || json.success === false) {
    throw new ApiError(
      json.error?.message || `Request failed (${response.status})`,
      response.status,
      json.error?.code || 'REQUEST_FAILED',
      json.error?.details
    );
  }

  return json.data;
}

export function uploadWithProgress<T>(
  url: string,
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveApiUrl(url));
    xhr.withCredentials = true;
    if (accessToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    }

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText) as ApiResponse<T>;
        if (xhr.status >= 200 && xhr.status < 300 && json.success) {
          resolve(json.data);
        } else {
          reject(
            new ApiError(
              json.error?.message || 'Upload failed',
              xhr.status,
              json.error?.code || 'UPLOAD_FAILED'
            )
          );
        }
      } catch {
        reject(new ApiError('Invalid server response', xhr.status, 'PARSE_ERROR'));
      }
    };

    xhr.onerror = () => reject(new ApiError('Network error during upload', 0, 'NETWORK_ERROR'));
    xhr.send(formData);
  });
}
