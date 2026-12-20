import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { BackHeader, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { describeError } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme';

/**
 * Sign-in and security. A Telegram or Google sign-in has no password, so this is
 * where an account gets a second way in (an email and a password) in case the
 * provider is ever unreachable. The page says what the account uses now, then
 * offers one action: add an email and password, or change the password.
 *
 * A Telegram sign-in (supabase/functions/telegram-auth) starts with a made-up
 * tg_<id>@telegram.local address and no password; that address is never shown.
 * An email added here stays "pending" (user.new_email) until its link is opened.
 */

type AccountUser = ReturnType<typeof useAuth>['user'];

const TELEGRAM_EMAIL = /^tg_(\d+)@telegram\.local$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The saved session can be stale (an email confirmed elsewhere), so ask the server once and again after a change. */
function useFreshUser(saved: AccountUser): [AccountUser, () => void] {
  const [fresh, setFresh] = useState<AccountUser>(null);
  const refresh = useCallback(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (data.user) setFresh(data.user);
      })
      .catch(() => {});
  }, []);
  useEffect(refresh, [refresh]);
  return [fresh ?? saved, refresh];
}

/** Copies on the web; on phones it opens the share sheet (which has Copy), so no new native module is needed. */
async function copyText(value: string): Promise<'copied' | 'shared'> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return 'copied';
  }
  await Share.share({ message: value });
  return 'shared';
}

/** 0 to 4: length, longer, letters and digits, and a symbol or capital. */
function passwordStrength(value: string): number {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/i.test(value) && /\d/.test(value)) score += 1;
  if (/[^a-z0-9]/i.test(value) || (/[a-z]/.test(value) && /[A-Z]/.test(value))) score += 1;
  return score;
}

export default function SecurityScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { user: savedUser } = useAuth();
  const [user, refresh] = useFreshUser(savedUser);

  const email = user?.email ?? '';
  const realEmail = Boolean(email) && !email.endsWith('@telegram.local');
  const pendingEmail = typeof user?.new_email === 'string' ? user.new_email : '';
  const telegramRaw = user?.user_metadata?.telegram_id ?? TELEGRAM_EMAIL.exec(email)?.[1] ?? null;
  const telegramId = telegramRaw == null ? null : String(telegramRaw);
  const hasGoogle = Boolean(user?.identities?.some((identity) => identity.provider === 'google'));

  const [resent, setResent] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);

  async function resend() {
    setResendError(null);
    try {
      const { error } = await supabase.auth.resend({ type: 'email_change', email: pendingEmail });
      if (error) setResendError(error.message);
      else setResent(true);
    } catch (cause) {
      setResendError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  return (
    <View style={styles.fill}>
      <BackHeader size="form" label={t('tabs.profile')} />
      <Screen size="form" scroll>
        <View style={[styles.container, { gap: theme.spacing.lg, paddingTop: theme.spacing.xl, paddingBottom: theme.spacing['2xl'] }]}>
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="display">{t('security.title')}</Text>
            <Text variant="body" color="textMuted">
              {t('security.subtitle')}
            </Text>
          </View>

          <Card>
            <Text variant="heading">{t('security.methods')}</Text>
            <View style={{ marginTop: theme.spacing.sm }}>
              {telegramId ? (
                <MethodRow icon="✈" title={t('security.method.telegram')} detail={t('security.telegramIdValue', { id: telegramId })} status={t('security.status.connected')} copyValue={telegramId} first />
              ) : null}
              {hasGoogle ? <MethodRow icon="G" title={t('security.method.google')} detail={t('security.googleDetail')} status={t('security.status.connected')} first={!telegramId} /> : null}
              {realEmail ? (
                <MethodRow icon="@" title={t('security.method.email')} detail={email} status={t('security.status.active')} copyValue={email} first={!telegramId && !hasGoogle} />
              ) : pendingEmail ? (
                <MethodRow icon="@" title={t('security.method.email')} detail={pendingEmail} status={t('security.status.pending')} warn copyValue={pendingEmail} first={!telegramId && !hasGoogle} />
              ) : (
                <MethodRow icon="@" title={t('security.method.email')} detail={t('security.notAdded')} status={t('security.status.none')} off first={!telegramId && !hasGoogle} />
              )}
            </View>
          </Card>

          {pendingEmail && !realEmail ? (
            <View style={[styles.banner, { backgroundColor: theme.colors.accentSoft, borderRadius: 14 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="caption" style={{ color: theme.colors.accentOnSoft, fontWeight: '700' }}>
                  {t('security.account.pending')}
                </Text>
                <Text variant="caption" style={{ color: theme.colors.accentOnSoft }}>
                  {t('security.account.pendingHint', { email: pendingEmail })}
                </Text>
                {resendError ? (
                  <Text variant="caption" color="danger">
                    {resendError}
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={() => void resend()} disabled={resent} accessibilityRole="button" style={{ opacity: resent ? 0.6 : 1 }}>
                <Text variant="caption" style={{ color: theme.colors.accentOnSoft, fontWeight: '800', textDecorationLine: 'underline' }}>
                  {resent ? t('security.account.resent') : t('security.account.resend')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {realEmail ? <ChangePasswordCard onSaved={refresh} /> : <AddEmailCard onSaved={refresh} />}
          {realEmail ? <ChangeEmailCard onSaved={refresh} /> : null}
        </View>
      </Screen>
    </View>
  );
}

function MethodRow({
  icon,
  title,
  detail,
  status,
  copyValue,
  warn,
  off,
  first,
}: {
  icon: string;
  title: string;
  detail: string;
  status: string;
  copyValue?: string;
  warn?: boolean;
  off?: boolean;
  first?: boolean;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const [done, setDone] = useState(false);

  async function copy() {
    if (!copyValue) return;
    try {
      const result = await copyText(copyValue);
      if (result === 'copied') {
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }
    } catch {
      // The sheet was closed or the browser refused: nothing to do.
    }
  }

  const chipBg = warn ? theme.colors.accentSoft : off ? theme.colors.surfaceSunken : theme.colors.primarySoft;
  const chipFg = warn ? theme.colors.accentOnSoft : off ? theme.colors.textMuted : theme.colors.primaryOnSoft;
  const copyLabel = Platform.OS === 'web' ? t('security.account.copy') : t('security.account.share');

  return (
    <View style={[styles.method, { borderTopColor: theme.colors.border }, first && { borderTopWidth: 0 }]}>
      <View style={[styles.icon, { backgroundColor: off ? theme.colors.surfaceSunken : theme.colors.primarySoft }]}>
        <Text variant="label" style={{ color: off ? theme.colors.textMuted : theme.colors.primaryOnSoft, fontWeight: '800' }}>
          {icon}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body" style={{ fontWeight: '700' }}>
          {title}
        </Text>
        <Text variant="caption" color="textMuted" selectable>
          {detail}
        </Text>
      </View>
      <View style={[styles.chip, { backgroundColor: chipBg }]}>
        <Text variant="caption" style={{ color: chipFg, fontWeight: '700' }}>
          {status}
        </Text>
      </View>
      {copyValue ? (
        <Pressable
          onPress={() => void copy()}
          accessibilityRole="button"
          accessibilityLabel={`${copyLabel}: ${title}`}
          style={[styles.copy, { backgroundColor: theme.colors.surfaceSunken }]}
        >
          <Text variant="caption" style={{ fontWeight: '700' }}>
            {done ? t('security.account.copied') : copyLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The strength bar and the two small requirements under a new password. */
function PasswordHelp({ password, confirm }: { password: string; confirm: string }) {
  const theme = useTheme();
  const { t } = useI18n();
  const score = passwordStrength(password);
  const longEnough = password.length >= 8;
  const matches = password.length > 0 && password === confirm;
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View style={styles.strength}>
        {[1, 2, 3, 4].map((step) => (
          <View key={step} style={[styles.strengthBar, { backgroundColor: score >= step ? theme.colors.primary : theme.colors.border }]} />
        ))}
      </View>
      <Text variant="caption" style={{ color: longEnough ? theme.colors.primary : theme.colors.textMuted }}>
        {longEnough ? '✓' : '○'} {t('security.req.length')}
      </Text>
      <Text variant="caption" style={{ color: matches ? theme.colors.primary : theme.colors.textMuted }}>
        {matches ? '✓' : '○'} {t('security.req.match')}
      </Text>
    </View>
  );
}

function useUpdate(onSaved: () => void) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function run(attributes: { email?: string; password?: string }, done: string, after?: () => void) {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser(attributes);
      if (updateError) throw updateError;
      setMessage(done);
      after?.();
      onSaved();
    } catch (cause) {
      setError(describeError(cause, t));
    } finally {
      setSaving(false);
    }
  }
  return { error, message, saving, run };
}

function Feedback({ error, message }: { error: string | null; message: string | null }) {
  return (
    <>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      {message ? (
        <Text variant="caption" color="success">
          {message}
        </Text>
      ) : null}
    </>
  );
}

/** For an account with no email yet (a Telegram sign-in): an email and a password, confirmed through the emailed link. */
function AddEmailCard({ onSaved }: { onSaved: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const { error, message, saving, run } = useUpdate(onSaved);

  function save() {
    const next: typeof fieldErrors = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = t('auth.invalidEmail');
    if (password.length < 8) next.password = t('auth.passwordTooShort');
    if (password !== confirm) next.confirm = t('security.passwordMismatch');
    setFieldErrors(next);
    if (Object.keys(next).length > 0) return;
    void run({ email: email.trim(), password }, t('security.emailAndPasswordSaved'), () => {
      setPassword('');
      setConfirm('');
    });
  }

  return (
    <Card>
      <View style={{ gap: theme.spacing.md }}>
        <View>
          <Text variant="heading">{t('security.addTitle')}</Text>
          <Text variant="caption" color="textMuted">
            {t('security.confirmEmailNotice')}
          </Text>
        </View>
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          textContentType="emailAddress"
          error={fieldErrors.email}
        />
        <TextField label={t('security.newPassword')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" error={fieldErrors.password} />
        <TextField
          label={t('security.confirmPassword')}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={fieldErrors.confirm}
          onSubmitEditing={save}
          returnKeyType="go"
        />
        <PasswordHelp password={password} confirm={confirm} />
        <Feedback error={error} message={message} />
        <Button title={t('security.addButton')} fullWidth loading={saving} onPress={save} />
      </View>
    </Card>
  );
}

/** For an account that already has a confirmed email. */
function ChangePasswordCard({ onSaved }: { onSaved: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const { error, message, saving, run } = useUpdate(onSaved);

  function save() {
    const next: typeof fieldErrors = {};
    if (password.length < 8) next.password = t('auth.passwordTooShort');
    if (password !== confirm) next.confirm = t('security.passwordMismatch');
    setFieldErrors(next);
    if (Object.keys(next).length > 0) return;
    void run({ password }, t('security.passwordSaved'), () => {
      setPassword('');
      setConfirm('');
    });
  }

  return (
    <Card>
      <View style={{ gap: theme.spacing.md }}>
        <Text variant="heading">{t('security.changeTitle')}</Text>
        <TextField label={t('security.newPassword')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" error={fieldErrors.password} />
        <TextField
          label={t('security.confirmPassword')}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={fieldErrors.confirm}
          onSubmitEditing={save}
          returnKeyType="go"
        />
        <PasswordHelp password={password} confirm={confirm} />
        <Feedback error={error} message={message} />
        <Button title={t('security.changeButton')} fullWidth loading={saving} onPress={save} />
      </View>
    </Card>
  );
}

/** Folded away by default: changing the email is rare and it needs a confirmation link. */
function ChangeEmailCard({ onSaved }: { onSaved: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const { error, message, saving, run } = useUpdate(onSaved);

  function save() {
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFieldError(t('auth.invalidEmail'));
      return;
    }
    setFieldError(undefined);
    void run({ email: email.trim() }, t('security.emailAndPasswordSaved'), () => setEmail(''));
  }

  return (
    <Card>
      <Pressable onPress={() => setOpen((value) => !value)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.fold}>
        <Text variant="body" style={{ fontWeight: '700' }}>
          {t('security.changeEmail')}
        </Text>
        <Text variant="body" color="textMuted">
          {open ? '⌃' : '⌄'}
        </Text>
      </Pressable>
      {open ? (
        <View style={{ gap: theme.spacing.md, marginTop: theme.spacing.md }}>
          <TextField
            label={t('auth.email')}
            hint={t('security.confirmEmailNotice')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            textContentType="emailAddress"
            error={fieldError}
            onSubmitEditing={save}
            returnKeyType="go"
          />
          <Feedback error={error} message={message} />
          <Button title={t('security.changeEmailButton')} fullWidth loading={saving} onPress={save} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  container: { width: '100%', alignSelf: 'center' },
  method: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 },
  copy: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  strength: { flexDirection: 'row', gap: 5 },
  strengthBar: { flex: 1, height: 5, borderRadius: 9 },
  fold: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
