import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { deleteCustomer, getCustomer, listEntries } from '../db/database';
import { formatDateTime, formatINR } from '../lib/format';
import { t } from '../lib/i18n';
import { balanceSentence, speak } from '../lib/speech';
import { useApp } from '../navigation';
import type { Customer, Entry } from '../types';
import { confirmDelete, Screen, showError } from '../ui/components';
import { Label, LedgerHeader, SpeakerIcon, StatusBadge, TrashIcon } from '../ui/ledger';
import { ledger } from '../ui/theme';

export function CustomerScreen({ id }: { id: number }) {
  const { lang, push, pop } = useApp();
  const [data, setData] = useState<{ customer: Customer; entries: Entry[] } | null>(null);

  const load = useCallback(async () => {
    try {
      const customer = await getCustomer(id);
      if (!customer) return pop();
      setData({ customer, entries: await listEntries(id) });
    } catch (error) {
      showError(lang, error);
    }
  }, [id, lang, pop]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <Screen>
        <LedgerHeader lang={lang} title="" onBack={pop} />
      </Screen>
    );
  }
  const { customer, entries } = data;

  const remove = () =>
    confirmDelete(lang, t(lang, 'deleteCustomer'), t(lang, 'deleteCustomerBody', { name: customer.name }), () => {
      deleteCustomer(id)
        .then(pop)
        .catch((error) => showError(lang, error));
    });

  const action = (label: string, icon: ReactNode, onPress: () => void, filled = false) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, filled ? styles.filled : styles.outline, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>{icon}</View>
      <Label lang={lang} style={[styles.centered, filled && styles.onFilled]}>
        {label}
      </Label>
    </Pressable>
  );

  return (
    <Screen>
      <View style={styles.page}>
        <LedgerHeader lang={lang} title={customer.name} onBack={pop} />

        <View style={styles.balanceBlock}>
          <Label lang={lang} style={styles.muted}>
            {t(lang, 'balance')}
          </Label>
          <View style={styles.balanceRow}>
            <Text style={styles.balance} numberOfLines={1} adjustsFontSizeToFit>
              {formatINR(Math.abs(customer.balance))}
            </Text>
            <View style={styles.badgeSpace}>
              <StatusBadge lang={lang} balance={customer.balance} />
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          {action(
            t(lang, 'addEntry'),
            <Text style={[styles.glyph, styles.onFilled]}>+</Text>,
            () => push({ name: 'entry', customerId: id }),
            true,
          )}
          {action(t(lang, 'speakBalance'), <SpeakerIcon />, () =>
            speak(balanceSentence(lang, customer.name, customer.balance), lang),
          )}
          {action(
            t(lang, 'deleteCustomer'),
            <TrashIcon />,
            remove,
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Label lang={lang} style={styles.muted}>
              {t(lang, 'entries')}
            </Label>
            {entries.length > 0 && <Text style={styles.secondary}>{t(lang, 'tapToEdit')}</Text>}
          </View>

          <View style={styles.list}>
            {entries.length === 0 && <Text style={[styles.secondary, styles.empty]}>{t(lang, 'noEntries')}</Text>}
            {entries.map((entry, index) => {
              const credit = entry.type === 'credit';
              return (
                <Pressable
                  key={entry.id}
                  onPress={() => push({ name: 'entry', customerId: id, entryId: entry.id })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.pressed]}
                >
                  <View style={[styles.circle, credit ? styles.filled : styles.outline]}>
                    <Text style={[styles.arrow, credit && styles.onFilled]}>
                      {/* \uFE0E asks for the plain text glyph instead of the colour emoji. */}
                      {credit ? '\u2197\uFE0E' : '\u2199\uFE0E'}
                    </Text>
                  </View>
                  <View style={styles.rowMain}>
                    <Label lang={lang}>{t(lang, entry.type)}</Label>
                    <Text style={styles.secondary}>{formatDateTime(entry.createdAt, lang)}</Text>
                    {!!entry.transcript && <Text style={[styles.secondary, styles.italic]}>“{entry.transcript}”</Text>}
                  </View>
                  <Text style={styles.amount}>
                    {credit ? '+' : '\u2212'}
                    {formatINR(entry.amount)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24, paddingHorizontal: 4 },
  muted: { color: ledger.muted },
  secondary: { fontSize: 15, color: ledger.muted },
  centered: { textAlign: 'center' },
  italic: { fontStyle: 'italic' },
  balanceBlock: { gap: 8 },
  badgeSpace: { marginBottom: 12 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  balance: { flex: 1, fontSize: 96, fontWeight: '800', color: ledger.ink, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 88, borderRadius: 2, padding: 8, gap: 6, alignItems: 'center', justifyContent: 'center' },
  actionIcon: { height: 24, justifyContent: 'center' },
  filled: { backgroundColor: ledger.ink },
  outline: { borderWidth: 1.5, borderColor: ledger.ink },
  onFilled: { color: ledger.surface },
  glyph: { fontSize: 26, lineHeight: 28 },
  section: { gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  list: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: ledger.line },
  empty: { paddingVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingVertical: 16 },
  rowDivider: { borderTopWidth: 1, borderTopColor: ledger.line },
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 18, color: ledger.ink },
  rowMain: { flex: 1, gap: 4 },
  amount: { fontSize: 22, fontWeight: '800', color: ledger.ink, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.6 },
});
