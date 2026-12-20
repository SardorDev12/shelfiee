import { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { BackHeader, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

/**
 * Lets a Google or Telegram sign-in add a password, so the account is not
 * stranded if that provider is ever unreachable or de-authorized.
 *
 * Neither provider leaves the account with a password — Telegram's sign-in
 * (supabase/functions/telegram-auth) mints a synthetic tg_<id>@telegram.local
 * address with no password at all, and a Google sign-in has a real email but
 * still no password, since OAuth never sets one. That split is what decides
 * whether the email field below is editable: a Google user already has a
 * usable address, a Telegram user needs a real one before they can use it to
 * sign in.
 */
export default function SecurityScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { user, profile } = useAuth();

  const currentEmail = user?.email ?? '';
  const hasRealEmail = Boolean(currentEmail) && !currentEmail.endsWith('@telegram.local');

  const [email, setEmail] = useState(hasRealEmail ? currentEmail : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function validate() {
    const next: typeof fieldErrors = {};
    if (!hasRealEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = t('auth.invalidEmail');
    if (password.length < 8) next.password = t('auth.passwordTooShort');
    if (password !== confirmPassword) next.confirm = t('security.passwordMismatch');
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function save() {
    if (!validate()) return;

    setError(null);
    setSaved(false);
    setSaving(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser(
        hasRealEmail ? { password } : { email: email.trim(), password }
      );
      if (updateError) throw updateError;

      setSaved(true);
      setPassword('');
      setConfirmPassword('');
    } catch (cause) {
      setError(describeError(cause, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.fill}>
      <BackHeader size="form" label={t('tabs.profile')} />
      <Screen size="form" scroll>
        <View style={[styles.container, { gap: theme.spacing.lg, paddingTop: theme.spacing.xl }]}>
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="display">{t('security.title')}</Text>
          <Text variant="body" color="textMuted">
            {t('security.subtitle')}
          </Text>
        </View>

        <AccountCard user={user} isAdmin={Boolean(profile?.is_admin)} hasRealEmail={hasRealEmail} />

        {hasRealEmail ? null : (
          <TextField
            label={t('auth.email')}
            hint={t('security.emailHint')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            textContentType="emailAddress"
            error={fieldErrors.email}
          />
        )}

        <TextField
          label={t('security.newPassword')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={fieldErrors.password}
        />

        <TextField
          label={t('security.confirmPassword')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={fieldErrors.confirm}
          onSubmitEditing={save}
          returnKeyType="go"
        />

        {!hasRealEmail ? (
          <Text variant="caption" color="textSubtle">
            {t('security.confirmEmailNotice')}
          </Text>
        ) : null}

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        {saved ? (
          <Text variant="caption" color="success">
            {hasRealEmail ? t('security.passwordSaved') : t('security.emailAndPasswordSaved')}
          </Text>
        ) : null}

        <Button title={t('common.save')} fullWidth loading={saving} onPress={save} />
        </View>
      </Screen>
    </View>
  );
}

type AccountUser = ReturnType<typeof useAuth>['user'];

const TELEGRAM_EMAIL = /^tg_(\d+)@telegram\.local$/;

/** Copies on the web; on phones it opens the share sheet (which has Copy), so no new native module is needed. */
async function copyText(value: string): Promise<'copied' | 'shared'> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return 'copied';
  }
  await Share.share({ message: value });
  return 'shared';
}

function AccountCard({ user: savedUser, isAdmin }: { user: AccountUser; isAdmin: boolean; hasRealEmail: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  // The saved session can be stale (an email confirmed in another tab or on another device), so ask the server once.
  const [fresh, setFresh] = useState<AccountUser>(null);
  const [resent, setResent] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (alive && data.user) setFresh(data.user);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const user = fresh ?? savedUser;

  const email = user?.email ?? '';
  const realEmail = Boolean(email) && !email.endsWith('@telegram.local');
  // Added on this page but not confirmed yet: Supabase keeps the old address until the link is opened.
  const pendingEmail = !realEmail && typeof user?.new_email === 'string' ? user.new_email : '';
  const telegramId = TELEGRAM_EMAIL.exec(email)?.[1] ?? null;
  const provider = telegramId ? 'telegram' : String(user?.app_metadata?.provider ?? 'email');
  const via = provider === 'telegram' || provider === 'google' || provider === 'apple' ? provider : 'email';
  const viaLabel = {
    telegram: t('security.account.via.telegram'),
    google: t('security.account.via.google'),
    apple: t('security.account.via.apple'),
    email: t('security.account.via.email'),
  }[via];
  const name = typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';

  async function resend() {
    try {
      const { error } = await supabase.auth.resend({ type: 'email_change', email: pendingEmail });
      if (!error) setResent(true);
    } catch {
      // Not sent; the button stays so it can be tried again.
    }
  }

  return (
    <Card>
      <Text variant="label" color="textMuted">
        {t('security.account.heading')}
      </Text>
      <Text variant="body" style={{ marginTop: 6, fontWeight: '700' }}>
        {viaLabel}
      </Text>
      {via === 'telegram' && name ? (
        <Text variant="caption" color="textMuted">
          {name}
        </Text>
      ) : null}
      <View style={{ marginTop: theme.spacing.sm }}>
        {telegramId ? <AccountLine label={t('security.account.telegramId')} value={telegramId} copyable /> : null}
        {realEmail ? (
          <AccountLine label={t('auth.email')} value={email} copyable />
        ) : pendingEmail ? (
          <AccountLine label={t('auth.email')} value={pendingEmail} copyable />
        ) : (
          <AccountLine label={t('auth.email')} value={t('security.account.noEmail')} muted />
        )}
        {pendingEmail ? (
          <View style={[styles.line, { borderTopColor: theme.colors.border, alignItems: 'flex-start' }]}>
            <Text variant="caption" color="textMuted" style={styles.lineLabel}>
              {t('security.account.pending')}
            </Text>
            <Text variant="caption" style={styles.lineValue}>
              {t('security.account.pendingHint', { email: pendingEmail })}
            </Text>
            <Pressable
              onPress={() => void resend()}
              disabled={resent}
              accessibilityRole="button"
              style={[styles.copy, { backgroundColor: theme.colors.surfaceSunken, opacity: resent ? 0.6 : 1 }]}
            >
              <Text variant="caption" style={{ fontWeight: '700' }}>
                {resent ? t('security.account.resent') : t('security.account.resend')}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {user?.id ? <AccountLine label={t('security.account.userId')} value={user.id} copyable small /> : null}
        <AccountLine label={t('security.account.role')} value={isAdmin ? t('security.account.admin') : t('security.account.member')} />
      </View>
    </Card>
  );
}

function AccountLine({ label, value, copyable, muted, small }: { label: string; value: string; copyable?: boolean; muted?: boolean; small?: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [done, setDone] = useState(false);

  async function copy() {
    try {
      const result = await copyText(value);
      if (result === 'copied') {
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }
    } catch {
      // The reader closed the sheet or the browser refused: nothing to do.
    }
  }

  return (
    <View style={[styles.line, { borderTopColor: theme.colors.border }]}>
      <Text variant="caption" color="textMuted" style={styles.lineLabel}>
        {label}
      </Text>
      <Text variant={small ? 'caption' : 'body'} color={muted ? 'textMuted' : 'text'} style={styles.lineValue} selectable>
        {value}
      </Text>
      {copyable ? (
        <Pressable
          onPress={() => void copy()}
          accessibilityRole="button"
          accessibilityLabel={`${Platform.OS === 'web' ? t('security.account.copy') : t('security.account.share')}: ${label}`}
          style={[styles.copy, { backgroundColor: theme.colors.surfaceSunken }]}
        >
          <Text variant="caption" style={{ fontWeight: '700' }}>
            {done ? t('security.account.copied') : Platform.OS === 'web' ? t('security.account.copy') : t('security.account.share')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  lineLabel: { width: 96 },
  lineValue: { flex: 1, minWidth: 0 },
  copy: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  fill: { flex: 1 },
  container: { width: '100%', alignSelf: 'center' },
});
