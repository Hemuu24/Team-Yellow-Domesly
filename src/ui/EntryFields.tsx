import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { listCustomers } from '../db/database';
import { t } from '../lib/i18n';
import type { EntryType, Lang } from '../types';
import { ErrorLine, Label, LedgerButton } from './ledger';
import { ledger } from './theme';

export interface EntryDraft {
  name: string;
  /** Kept as typed text so "75." can be edited. */
  amount: string;
  type: EntryType | null;
}

export type DraftErrors = Partial<Record<keyof EntryDraft, string>>;

export function draftAmount(draft: EntryDraft): number {
  const text = draft.amount.replace(/,/g, '').trim();
  return /^\d+(\.\d*)?$|^\.\d+$/.test(text) ? Number(text) : 0;
}

export function validateDraft(draft: EntryDraft, lang: Lang): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = t(lang, 'errRequired');
  const amount = draftAmount(draft);
  if (amount < 0.01 || !Number.isSafeInteger(Math.round(amount * 100))) errors.amount = t(lang, 'errAmount');
  if (!draft.type) errors.type = t(lang, 'errType');
  return errors;
}

export function EntryFields(props: {
  lang: Lang;
  draft: EntryDraft;
  errors: DraftErrors;
  onChange: (draft: EntryDraft) => void;
}) {
  const { lang, draft, errors, onChange } = props;
  const [names, setNames] = useState<string[]>([]);

  useEffect(() => {
    listCustomers()
      .then((customers) => setNames(customers.map((c) => c.name)))
      .catch(() => setNames([])); // suggestions are optional
  }, []);

  const typed = draft.name.trim().toLowerCase();
  // Once a full name is in the box, offer the others so it can be switched in one tap.
  const complete = names.some((name) => name.toLowerCase() === typed);
  const suggestions = names
    .filter((name) => name.toLowerCase() !== typed && (complete || name.toLowerCase().includes(typed)))
    .sort((a, b) => Number(b.toLowerCase().startsWith(typed)) - Number(a.toLowerCase().startsWith(typed)))
    .slice(0, 5);

  return (
    <View style={styles.wrap}>
      <View style={styles.group}>
        <Label lang={lang}>{t(lang, 'customerName')}</Label>
        <TextInput
          value={draft.name}
          onChangeText={(name) => onChange({ ...draft, name })}
          autoCapitalize="words"
          accessibilityLabel={t(lang, 'customerName')}
          style={[styles.input, styles.name, !!errors.name && styles.inputError]}
        />
        {!!errors.name && <ErrorLine message={errors.name} />}
        {suggestions.length > 0 && (
          <View style={styles.existing}>
            <Label lang={lang} style={styles.muted}>
              {t(lang, 'existingCustomers')}
            </Label>
            <View style={styles.chips}>
              {suggestions.map((name) => (
                <Pressable
                  key={name}
                  onPress={() => onChange({ ...draft, name })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>

      <View style={styles.group}>
        <Label lang={lang}>{t(lang, 'amount')}</Label>
        <TextInput
          value={draft.amount}
          onChangeText={(amount) => onChange({ ...draft, amount })}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={ledger.line}
          accessibilityLabel={t(lang, 'amount')}
          style={[styles.input, styles.amount, !!errors.amount && styles.inputError]}
        />
        {!!errors.amount && <ErrorLine message={errors.amount} />}
      </View>

      <View style={styles.group}>
        <View style={styles.types}>
          {(['credit', 'payment'] as const).map((type) => (
            <LedgerButton
              key={type}
              lang={lang}
              label={t(lang, type === 'credit' ? 'creditLong' : 'paymentLong')}
              variant={draft.type === type ? 'filled' : 'outline'}
              selected={draft.type === type}
              onPress={() => onChange({ ...draft, type })}
              style={styles.flex}
            />
          ))}
        </View>
        {!!errors.type && <ErrorLine message={errors.type} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  group: { gap: 4 },
  flex: { flex: 1 },
  muted: { color: ledger.muted },
  input: { paddingHorizontal: 0, color: ledger.ink, borderBottomWidth: 1.5, borderBottomColor: ledger.ink },
  inputError: { borderBottomWidth: 3 },
  name: { minHeight: 48, fontSize: 18, fontWeight: '600' },
  amount: { paddingVertical: 4, fontSize: 56, fontWeight: '800', fontVariant: ['tabular-nums'] },
  existing: { gap: 8, paddingTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chip: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 999, borderWidth: 1.5, borderColor: ledger.ink },
  chipText: { fontSize: 15, color: ledger.ink },
  types: { flexDirection: 'row', gap: 8 },
  pressed: { opacity: 0.6 },
});
