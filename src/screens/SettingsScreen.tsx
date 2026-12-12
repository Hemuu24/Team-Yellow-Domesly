import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { seedSampleData } from '../db/database';
import { t } from '../lib/i18n';
import { useApp } from '../navigation';
import { confirmDelete, Screen, showError } from '../ui/components';
import { Label, LanguageButtons, LedgerButton, LedgerHeader } from '../ui/ledger';
import { ledger } from '../ui/theme';

export function SettingsScreen() {
  const { lang, profile, pop, changeLanguage, signOut, resetApp } = useApp();
  /** Customers added by the last tap; null before the first tap. */
  const [added, setAdded] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = [
    { label: t(lang, 'owner'), value: profile.ownerName },
    { label: t(lang, 'shop'), value: profile.shopName },
    { label: t(lang, 'mobile'), value: `+91 ${profile.phone.slice(0, 5)} ${profile.phone.slice(5)}` },
    { label: t(lang, 'town'), value: profile.city || '—' },
  ];

  const addSample = async () => {
    setBusy(true);
    try {
      setAdded(await seedSampleData());
    } catch (error) {
      showError(lang, error);
    }
    setBusy(false);
  };

  const actionRow = (label: string, onPress: () => void, divider = false, disabled = false) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, styles.actionRow, divider && styles.divider, pressed && styles.pressed]}
    >
      <Label lang={lang}>{label}</Label>
      <Text style={styles.chevron}>{'\u203A'}</Text>
    </Pressable>
  );

  const heading = (text: string) => (
    <Label lang={lang} style={styles.muted}>
      {text}
    </Label>
  );

  return (
    <Screen>
      <View style={styles.page}>
        <LedgerHeader lang={lang} title={t(lang, 'settings')} onBack={pop} />

        <View style={styles.section}>
          {heading(t(lang, 'shopProfile'))}
          <View style={styles.list}>
            {rows.map((row, index) => (
              <View key={row.label} style={[styles.row, index > 0 && styles.divider]}>
                {heading(row.label)}
                <Text style={styles.value}>{row.value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          {heading(t(lang, 'language'))}
          <LanguageButtons value={lang} onChange={(next) => changeLanguage(next).catch((e) => showError(lang, e))} />
        </View>

        <View>
          <View style={styles.list}>
            {actionRow(t(lang, 'addSample'), addSample, false, busy)}
          </View>
          {added !== null && (
            <Text style={[styles.muted, styles.note]}>{t(lang, added > 0 ? 'sampleAdded' : 'sampleExists')}</Text>
          )}
        </View>

        <LedgerButton lang={lang} label={t(lang, 'signOut')} onPress={() => signOut().catch((e) => showError(lang, e))} />

        <View style={styles.danger}>
          <LedgerButton
            lang={lang}
            label={t(lang, 'deleteAll')}
            variant="outline"
            onPress={() =>
              confirmDelete(lang, t(lang, 'resetTitle'), t(lang, 'resetBody'), () => {
                resetApp().catch((error) => showError(lang, error));
              })
            }
          />
          <Text style={[styles.muted, styles.note]}>{t(lang, 'deleteWarning')}</Text>
        </View>

        <Text style={[styles.muted, styles.note, styles.centered]}>{t(lang, 'dataNote')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 32, paddingHorizontal: 4 },
  section: { gap: 8 },
  muted: { color: ledger.muted },
  note: { fontSize: 15, paddingTop: 8 },
  centered: { textAlign: 'center' },
  list: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: ledger.line },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingVertical: 16 },
  actionRow: { minHeight: 56 },
  divider: { borderTopWidth: 1, borderTopColor: ledger.line },
  value: { flex: 1, textAlign: 'right', fontSize: 16, fontWeight: '600', color: ledger.ink },
  chevron: { fontSize: 24, lineHeight: 26, color: ledger.ink },
  danger: { borderTopWidth: 1, borderTopColor: ledger.line, paddingTop: 16 },
  pressed: { opacity: 0.6 },
});
