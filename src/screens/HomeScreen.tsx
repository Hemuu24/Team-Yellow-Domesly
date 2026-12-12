import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { getSummary, listCustomers, seedSampleData } from '../db/database';
import { formatINR } from '../lib/format';
import { t } from '../lib/i18n';
import { useApp } from '../navigation';
import type { Customer, Lang, Summary } from '../types';
import { Screen, showError } from '../ui/components';
import { MicIcon, StatusBadge } from '../ui/ledger';
import { ledger } from '../ui/theme';

function lastActivity(ms: number, lang: Lang): string {
  const startOfDay = (value: number) => new Date(value).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(Date.now()) - startOfDay(ms)) / 86_400_000);
  if (days <= 0) return t(lang, 'today');
  if (days === 1) return t(lang, 'yesterday');
  return t(lang, 'daysAgo', { count: days });
}

export function HomeScreen() {
  const { lang, profile, push } = useApp();
  const [data, setData] = useState<{ customers: Customer[]; summary: Summary } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData({ customers: await listCustomers(), summary: await getSummary() });
    } catch (error) {
      showError(lang, error);
    }
  }, [lang]);

  useEffect(() => {
    load();
  }, [load]);

  const addSample = async () => {
    setBusy(true);
    try {
      await seedSampleData();
      await load();
    } catch (error) {
      showError(lang, error);
    }
    setBusy(false);
  };

  // Tight tracking and line height suit Latin capitals but clip and split Devanagari.
  const latin = (style: TextStyle) => (lang === 'en' ? style : null);
  const label = [styles.label, latin(styles.tracked)];
  const counts = [
    { label: t(lang, 'customers'), value: data?.summary.customerCount ?? 0 },
    { label: t(lang, 'entriesToday'), value: data?.summary.entriesToday ?? 0 },
  ];

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.between}>
          <View style={styles.pill}>
            <Text style={label}>{t(lang, 'offline')}</Text>
          </View>
          <Pressable
            onPress={() => push({ name: 'settings' })}
            accessibilityRole="button"
            accessibilityLabel={t(lang, 'settings')}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            {/* ︎ asks for the plain text glyph instead of the colour emoji. */}
            <Text style={styles.gear}>{'⚙︎'}</Text>
          </Pressable>
        </View>
        <Text style={[styles.shopName, latin(styles.shopNameLatin)]}>{profile.shopName}</Text>
        <Text style={styles.secondary}>
          {profile.ownerName}
          {profile.city ? ` · ${profile.city}` : ''}
        </Text>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroBlock}>
          <Text style={[label, styles.onHeroMuted]}>{t(lang, 'toCollect')}</Text>
          <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatINR(data?.summary.toCollect ?? 0)}
          </Text>
        </View>
        <View style={styles.heroCounts}>
          {counts.map((item, index) => (
            <View key={item.label} style={[styles.heroCount, index > 0 && styles.heroDivider]}>
              <Text style={[label, styles.onHeroMuted]}>{item.label}</Text>
              <Text style={styles.heroCountValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => push({ name: 'record' })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, styles.actionPrimary, pressed && styles.pressed]}
        >
          <MicIcon />
          <Text style={[label, styles.onHero]}>{t(lang, 'newEntry')}</Text>
        </Pressable>
        <Pressable
          onPress={() => push({ name: 'entry' })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, styles.actionSecondary, pressed && styles.pressed]}
        >
          <Text style={label}>{t(lang, 'addManually')}</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={[label, styles.mutedText]}>{t(lang, 'yourCustomers')}</Text>

        {data?.customers.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.rowName}>{t(lang, 'emptyTitle')}</Text>
            <Text style={styles.secondary}>{t(lang, 'emptyBody')}</Text>
            <Pressable
              onPress={addSample}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, styles.actionSecondary, (pressed || busy) && styles.pressed]}
            >
              <Text style={label}>{t(lang, 'addSample')}</Text>
            </Pressable>
          </View>
        )}

        {!!data?.customers.length && (
          <View style={styles.list}>
            {data.customers.map((customer, index) => {
              const count =
                customer.entryCount === 1
                  ? t(lang, 'oneEntry')
                  : t(lang, 'entryCount', { count: customer.entryCount });
              return (
                <Pressable
                  key={customer.id}
                  onPress={() => push({ name: 'customer', id: customer.id })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.pressed]}
                >
                  <View style={styles.initial}>
                    <Text style={styles.initialText}>{Array.from(customer.name)[0]?.toUpperCase()}</Text>
                  </View>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {customer.name}
                    </Text>
                    <Text style={styles.secondary} numberOfLines={1}>
                      {count}
                      {customer.lastAt ? ` · ${lastActivity(customer.lastAt, lang)}` : ''}
                    </Text>
                  </View>
                  <View style={styles.rowEnd}>
                    <Text style={styles.rowAmount}>{formatINR(Math.abs(customer.balance))}</Text>
                    <StatusBadge lang={lang} balance={customer.balance} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <Text style={[styles.secondary, styles.note]}>{t(lang, 'dataNote')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 8, paddingHorizontal: 4 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { borderWidth: 1, borderColor: ledger.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  iconButton: { width: 48, height: 48, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  gear: { fontSize: 24, color: ledger.ink },
  label: { fontSize: 12, fontWeight: '600', color: ledger.ink, textTransform: 'uppercase', textAlign: 'center' },
  tracked: { letterSpacing: 0.5 },
  shopName: { fontSize: 34, fontWeight: '800', color: ledger.ink, textTransform: 'uppercase' },
  shopNameLatin: { fontSize: 40, lineHeight: 42, letterSpacing: -1.2 },
  secondary: { fontSize: 15, color: ledger.muted },
  mutedText: { color: ledger.muted, textAlign: 'left' },

  hero: { backgroundColor: ledger.ink, borderRadius: 2, padding: 24, gap: 24, marginTop: 12 },
  heroBlock: { gap: 8, alignItems: 'flex-start' },
  heroAmount: { alignSelf: 'stretch', fontSize: 56, fontWeight: '800', color: ledger.surface, fontVariant: ['tabular-nums'] },
  heroCounts: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: ledger.onInkLine, paddingTop: 16, gap: 16 },
  heroCount: { flex: 1, gap: 4, alignItems: 'flex-start' },
  heroDivider: { borderLeftWidth: 1, borderLeftColor: ledger.onInkLine, paddingLeft: 16 },
  heroCountValue: { fontSize: 18, fontWeight: '600', color: ledger.surface, fontVariant: ['tabular-nums'] },
  onHero: { color: ledger.surface },
  onHeroMuted: { color: ledger.onInkMuted, textAlign: 'left' },

  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  action: { flex: 1, minHeight: 56, borderRadius: 2, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  actionPrimary: { backgroundColor: ledger.ink },
  actionSecondary: { borderWidth: 1.5, borderColor: ledger.ink },
  pressed: { opacity: 0.6 },

  section: { gap: 8, marginTop: 12 },
  empty: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: ledger.line, paddingVertical: 16, gap: 8, alignItems: 'stretch' },
  list: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: ledger.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 },
  rowDivider: { borderTopWidth: 1, borderTopColor: ledger.line },
  initial: { width: 48, height: 48, borderRadius: 2, borderWidth: 1.5, borderColor: ledger.ink, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontSize: 18, fontWeight: '600', color: ledger.ink },
  rowMain: { flex: 1, gap: 4 },
  rowName: { fontSize: 16, fontWeight: '600', color: ledger.ink },
  rowEnd: { alignItems: 'flex-end', gap: 4 },
  rowAmount: { fontSize: 22, fontWeight: '800', color: ledger.ink, fontVariant: ['tabular-nums'] },
  note: { textAlign: 'center', marginTop: 12 },
});
