import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createAccount, findAccountByPhone } from '../db/database';
import { t } from '../lib/i18n';
import { hashPassword } from '../lib/security';
import type { Lang, Profile } from '../types';
import { Screen, showError } from '../ui/components';
import { digitsOnly, LineField } from '../ui/fields';
import { Label, LanguageButtons, LedgerButton, LedgerHeader } from '../ui/ledger';
import { ledger } from '../ui/theme';

const EMPTY = { ownerName: '', shopName: '', phone: '', city: '', password: '', confirmPassword: '' };
type Form = typeof EMPTY;

export function SignupScreen(props: {
  lang: Lang;
  onLanguage: (lang: Lang) => void;
  onBack: () => void;
  onSignIn: () => void;
  onDone: (account: Profile) => void;
}) {
  const { lang } = props;
  const [form, setForm] = useState<Form>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  /** A number found to have an account already. */
  const [taken, setTaken] = useState('');

  const errors: Partial<Form> = {};
  if (!form.ownerName.trim()) errors.ownerName = t(lang, 'errRequired');
  if (!form.shopName.trim()) errors.shopName = t(lang, 'errRequired');
  if (!/^[6-9]\d{9}$/.test(form.phone)) errors.phone = t(lang, 'errPhone');
  if (form.password.length < 6) errors.password = t(lang, 'errPasswordShort');
  if (form.confirmPassword !== form.password || !form.confirmPassword) errors.confirmPassword = t(lang, 'errPasswordMatch');

  const set = (key: keyof Form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const field = (key: keyof Form) => ({
    lang,
    value: form[key],
    error: submitted ? errors[key] : undefined,
    onChangeText: set(key),
  });
  const secret = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false } as const;

  const submit = async () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      if (await findAccountByPhone(form.phone)) {
        setTaken(form.phone);
        setBusy(false);
        return;
      }
      const account = await createAccount({
        ownerName: form.ownerName.trim(),
        shopName: form.shopName.trim(),
        phone: form.phone,
        city: form.city.trim(),
        language: lang,
        ...(await hashPassword(form.password)),
      });
      props.onDone(account);
    } catch (error) {
      showError(lang, error);
      setBusy(false);
    }
  };

  const phoneTaken = taken !== '' && taken === form.phone;

  return (
    <Screen>
      <View style={styles.page}>
        <LedgerHeader lang={lang} title={t(lang, 'createTitle')} onBack={props.onBack} />
        <Text style={styles.secondary}>{t(lang, 'tagline')}</Text>

        <LineField label={t(lang, 'ownerName')} autoCapitalize="words" {...field('ownerName')} />
        <LineField label={t(lang, 'shopName')} autoCapitalize="words" {...field('shopName')} />
        <View>
          <LineField
            label={t(lang, 'phone')}
            prefix="+91"
            keyboardType="number-pad"
            maxLength={10}
            {...field('phone')}
            error={phoneTaken ? t(lang, 'phoneTaken') : field('phone').error}
            onChangeText={(value) => set('phone')(digitsOnly(value))}
          />
          {phoneTaken && (
            <Pressable onPress={props.onSignIn} style={styles.link} accessibilityRole="button">
              <Text style={styles.linkText}>{t(lang, 'signIn')}</Text>
            </Pressable>
          )}
        </View>
        <LineField label={t(lang, 'city')} autoCapitalize="words" {...field('city')} />

        <View style={styles.group}>
          <Label lang={lang} style={styles.muted}>
            {t(lang, 'language')}
          </Label>
          <LanguageButtons value={lang} onChange={props.onLanguage} />
        </View>

        <LineField label={t(lang, 'password')} {...secret} {...field('password')} />
        <LineField label={t(lang, 'confirmPassword')} {...secret} {...field('confirmPassword')} />

        <LedgerButton lang={lang} label={t(lang, 'createAccount')} onPress={submit} disabled={busy} />
        <Text style={[styles.secondary, styles.centered]}>{t(lang, 'privacyNote')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24, paddingHorizontal: 4 },
  group: { gap: 8 },
  secondary: { fontSize: 15, color: ledger.muted },
  muted: { color: ledger.muted },
  centered: { textAlign: 'center' },
  link: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontSize: 15, fontWeight: '600', color: ledger.ink, textDecorationLine: 'underline' },
});
