import { describe, expect, it } from 'vitest';

import { safeInternalPath } from './pendingRoute';

describe('safeInternalPath', () => {
  it('keeps an in-app path with its query', () => {
    expect(safeInternalPath('/reading/year?year=2026&utm_medium=shared_link')).toBe('/reading/year?year=2026&utm_medium=shared_link');
  });
  it('drops the home page, auth screens and anything that could leave the app', () => {
    for (const bad of ['/', '/?utm_medium=x', '/sign-in', '/(auth)/sign-in', '/auth/callback', '/onboarding', '//evil.com', 'https://evil.com', '/\\evil.com', '', null, undefined]) {
      expect(safeInternalPath(bad as never)).toBeNull();
    }
  });
});
