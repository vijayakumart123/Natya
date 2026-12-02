import { resolveApiEnvironment, resolveApiUrl } from '../src/api';

describe('API base URL environment resolution', () => {
  test('uses Preview URL in dev/testing builds when configured', () => {
    expect(resolveApiEnvironment({ isDev: true })).toBe('preview');
    expect(
      resolveApiUrl({
        isDev: true,
        previewApiUrl: 'https://natya-preview-example.vercel.app/api/',
      }),
    ).toBe('https://natya-preview-example.vercel.app/api');
  });

  test('always uses Production URL in release builds', () => {
    expect(resolveApiEnvironment({ isDev: false })).toBe('production');
    expect(
      resolveApiUrl({
        isDev: false,
        previewApiUrl: 'https://natya-preview-example.vercel.app/api',
      }),
    ).toBe('https://natya-ecru.vercel.app/api');
  });

  test('supports explicit NATYA_API_URL and NATYA_API_ENV overrides', () => {
    expect(
      resolveApiUrl({
        envApiUrl: 'https://custom-preview.vercel.app/api/',
        isDev: false,
      }),
    ).toBe('https://custom-preview.vercel.app/api');
    expect(
      resolveApiEnvironment({ envName: 'production', isDev: true }),
    ).toBe('production');
  });
});
