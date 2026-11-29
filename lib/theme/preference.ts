export type ThemePreference = 'light' | 'dark';

export const THEME_COOKIE_NAME = 'nalamatika_theme';

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'dark') {
    return 'dark';
  }
  return 'light';
}
