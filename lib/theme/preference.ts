export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_COOKIE_NAME = 'nalamatika_theme';

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}
