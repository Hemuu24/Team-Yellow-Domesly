import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clearFailedSignIns, findAccountByPhone, getLockedUntil, recordFailedSignIn, startSession } from '../db/database';
import { t } from '../lib/i18n';
import { verifyPassword } from '../lib/security';
import type { Lang, Profile } from '../types';
import { Screen, showError } from '../ui/components';
import { ConfirmSheet } from '../ui/ConfirmSheet';
import { digitsOnly, LineField } from '../ui/fields';
import { ErrorLine, LedgerButton, LedgerHeader } from '../ui/ledger';
import { ledger } from '../ui/theme';

export function SignInScreen(props: {
  lang: Lang;
  onBack: () => void;
  onCreate: () => void;
  onDone: (account: Profile) => void;
  onErase: () => Promise<void>;
}) {
  const { lang } = props;
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const seconds = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  useEffect(() => {
    getLockedUntil().then(setLockedUntil).catch(() => {});
  }, []);

  // Ticks only while the countdown is on screen.
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [seconds > 0]);

  const ready = phone.length === 10 && password.length > 0 && seconds === 0 && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const account = await findAccountByPhone(phone);
      if (account && (await verifyPassword(password, account.salt, account.passwordHash))) {
        await clearFailedSignIns();
        await startSession(account);
        return props.onDone(account);
      }
      const until = await recordFailedSignIn();
      setNow(Date.now());
      setLockedUntil(until);
      setWrong(true);
    } catch (error) {
      showError(lang, error);
    }
    setBusy(false);
  };

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setWrong(false);
  };

  return (
    <Screen>
      <View style={styles.page}>
        <LedgerHeader lang={lang} title={t(lang, 'signInTitle')} onBack={props.onBack} />
        <LineField
          lang={lang}
          label={t(lang, 'phone')}
          prefix="+91"
          value={phone}
          keyboardType="number-pad"
          maxLength={10}
          onChangeText={edit((value) => setPhone(digitsOnly(value)))}
        />
        <LineField
          lang={lang}
          label={t(lang, 'password')}
          value={password}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={edit(setPassword)}
          onSubmitEditing={submit}
          accessory={
            <Pressable
              onPress={() => setVisible(!visible)}
              hitSlop={8}
              style={styles.eye}
              accessibilityRole="button"
              accessibilityLabel={t(lang, visible ? 'hidePassword' : 'showPassword')}
            >
              <Feather name={visible ? 'eye-off' : 'eye'} size={20} color={ledger.ink} />
            </Pressable>
          }
        />
        {seconds > 0 ? (
          <ErrorLine message={t(lang, 'lockedOut', { seconds })} />
        ) : (
          wrong && <ErrorLine message={t(lang, 'wrongCredentials')} />
        )}
        <LedgerButton lang={lang} label={t(lang, 'signIn')} onPress={submit} disabled={!ready} />
        <Pressable onPress={props.onCreate} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>{t(lang, 'newHere')}</Text>
        </Pressable>
        <View style={styles.spacer} />
        <Pressable onPress={() => setAsking(true)} style={styles.link} accessibilityRole="button">
          <Text style={styles.forgot}>{t(lang, 'forgotPassword')}</Text>
        </Pressable>
      </View>
      <ConfirmSheet
        lang={lang}
        visible={asking}
        title={t(lang, 'resetTitle')}
        body={t(lang, 'eraseBody')}
        noLabel={t(lang, 'cancel')}
        yesLabel={t(lang, 'erase')}
        onNo={() => setAsking(false)}
        onYes={() => {
          setAsking(false);
          props.onErase().catch((error) => showError(lang, error));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, gap: 24, paddingHorizontal: 4 },
  eye: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: '600', color: ledger.ink, textDecorationLine: 'underline' },
  spacer: { flexGrow: 1 },
  forgot: { fontSize: 13, color: ledger.muted, textAlign: 'center' },
});
