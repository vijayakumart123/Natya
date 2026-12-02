const PRODUCTION_API_URL = 'https://natya-ecru.vercel.app/api';

// Configure your Vercel Preview deployment API URL here (ending with /api),
// or provide NATYA_PREVIEW_API_URL / NATYA_API_URL via environment configuration.
const PREVIEW_API_URL = '';

function normalizeApiUrl(url) {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '');
}

export function resolveApiEnvironment({
  envName = typeof process !== 'undefined' ? process.env?.NATYA_API_ENV : '',
  isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : false,
} = {}) {
  const normalized = String(envName || '')
    .trim()
    .toLowerCase();
  if (normalized === 'preview' || normalized === 'production') {
    return normalized;
  }
  return isDev ? 'preview' : 'production';
}

export function resolveApiUrl({
  envApiUrl = typeof process !== 'undefined' ? process.env?.NATYA_API_URL : '',
  previewApiUrl = typeof process !== 'undefined'
    ? process.env?.NATYA_PREVIEW_API_URL || PREVIEW_API_URL
    : PREVIEW_API_URL,
  envName = typeof process !== 'undefined' ? process.env?.NATYA_API_ENV : '',
  isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : false,
} = {}) {
  const explicitUrl = normalizeApiUrl(envApiUrl);
  if (explicitUrl) {
    return explicitUrl;
  }
  if (resolveApiEnvironment({ envName, isDev }) === 'preview') {
    const previewUrl = normalizeApiUrl(previewApiUrl);
    if (previewUrl) {
      return previewUrl;
    }
  }
  return PRODUCTION_API_URL;
}

export const API_ENV = resolveApiEnvironment();
export const API_URL = resolveApiUrl();

let sessionToken = null;
export const setSessionToken = token => {
  sessionToken = token;
};
export async function api(path, options = {}) {
  const { authToken, ...requestOptions } = options;
  const token = authToken || sessionToken;
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...requestOptions,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(requestOptions.headers || {}),
      },
    });
  } catch (cause) {
    const error = new Error(
      `Cannot reach ${API_URL}. Confirm the backend is running and the phone/emulator can access this computer. (${cause.message})`,
    );
    console.warn(
      `[API] Network request ${
        requestOptions.method || 'GET'
      } ${API_URL}${path} failed: ${cause.message}`,
    );
    throw error;
  }
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json')
    ? await response.json()
    : await response.text();
  if (!response.ok) {
    const error = new Error(
      data?.error ||
        (typeof data === 'string' && data.trim()) ||
        `Request failed (${response.status})`,
    );
    error.status = response.status;
    console.warn(
      `[API] ${requestOptions.method || 'GET'} ${path} failed (${
        response.status
      }): ${error.message}`,
    );
    throw error;
  }
  return data;
}
