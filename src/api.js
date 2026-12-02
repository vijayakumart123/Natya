export const API_URL = 'https://natya-ecru.vercel.app/api';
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
