'use client';

import { useState, useTransition } from 'react';
import { LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import {
  setThemePreferenceAction,
  signOutAction,
  updateProfileNameAction,
} from '@/lib/actions/auth';
import { APP_COPY } from '@/lib/config/copy';
import type { ThemePreference } from '@/lib/theme/preference';

export interface ProfileSettingsFormProps {
  initialName: string;
  email: string;
  roleLabel: string;
  teacherName: string | null;
  initialTheme: ThemePreference;
}

export function ProfileSettingsForm({
  initialName,
  email,
  roleLabel,
  teacherName,
  initialTheme,
}: ProfileSettingsFormProps) {
  const [nameInput, setNameInput] = useState(initialName);
  const [theme, setTheme] = useState<ThemePreference>(initialTheme);
  const [nameFeedback, setNameFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);

  const [isSavingName, startSaveName] = useTransition();
  const [isSavingTheme, startSaveTheme] = useTransition();

  function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    setNameFeedback(null);
    startSaveName(async () => {
      const res = await updateProfileNameAction(nameInput);
      if (res.ok) {
        setNameFeedback({ ok: true, text: APP_COPY.profile.nameSaved });
      } else {
        setNameFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  function handleSelectTheme(nextTheme: ThemePreference) {
    setTheme(nextTheme);
    setThemeFeedback(null);
    if (nextTheme === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', nextTheme);
    }

    startSaveTheme(async () => {
      const res = await setThemePreferenceAction(nextTheme);
      if (res.ok) {
        setThemeFeedback(APP_COPY.profile.themeSaved);
      }
    });
  }

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="profile-identity-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2
          id="profile-identity-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          Informasi akun
        </h2>

        <dl className="mt-4 grid grid-cols-1 gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold text-[var(--ink-muted)]">
              {APP_COPY.profile.emailLabel}
            </dt>
            <dd className="mt-0.5 text-sm font-medium text-[var(--ink)]">{email}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[var(--ink-muted)]">
              {APP_COPY.profile.roleLabel}
            </dt>
            <dd className="mt-0.5 text-sm font-medium text-[var(--ink)]">{roleLabel}</dd>
          </div>
          {teacherName !== null && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                {APP_COPY.profile.teacherLabel}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{teacherName}</dd>
            </div>
          )}
        </dl>

        <form onSubmit={handleSaveName} className="mt-5 max-w-[440px] space-y-4">
          {nameFeedback && (
            <StatusBanner tone={nameFeedback.ok ? 'ok' : 'bad'}>{nameFeedback.text}</StatusBanner>
          )}

          <TextField
            id="profile-fullname"
            name="fullName"
            label={APP_COPY.profile.nameLabel}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" loading={isSavingName}>
            {APP_COPY.profile.saveName}
          </Button>
        </form>
      </section>

      <section
        aria-labelledby="profile-theme-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2 id="profile-theme-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.profile.themeTitle}
        </h2>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">{APP_COPY.profile.themeDescription}</p>

        {themeFeedback && (
          <div className="mt-3">
            <StatusBanner tone="ok">{themeFeedback}</StatusBanner>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {APP_COPY.profile.themeOptions.map((option) => {
            const active = theme === option.value;
            const Icon = option.value === 'light' ? Sun : option.value === 'dark' ? Moon : Monitor;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                disabled={isSavingTheme}
                onClick={() => handleSelectTheme(option.value)}
                className={[
                  'flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border px-4 py-2.5 text-sm font-semibold transition-colors duration-120',
                  active
                    ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
                ].join(' ')}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="profile-session-heading"
        className="flex flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="space-y-0.5">
          <h2
            id="profile-session-heading"
            className="font-display text-xl font-bold text-[var(--ink)]"
          >
            {APP_COPY.profile.sessionTitle}
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Keluar dari akun Nalamatika di perangkat ini.
          </p>
        </div>

        <form action={signOutAction}>
          <Button type="submit" variant="secondary">
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{APP_COPY.nav.logout}</span>
          </Button>
        </form>
      </section>
    </div>
  );
}
