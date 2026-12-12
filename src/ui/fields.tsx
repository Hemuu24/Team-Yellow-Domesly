import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import type { Lang } from '../types';
import { ErrorLine, Label } from './ledger';
import { ledger } from './theme';

export const digitsOnly = (value: string) => value.replace(/\D/g, '');

/** Underlined input with a label, an optional fixed prefix and a trailing control. */
export function LineField(props: TextInputProps & { lang: Lang; label: string; error?: string; prefix?: string; accessory?: ReactNode }) {
  const { lang, label, error, prefix, accessory, ...input } = props;
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Label lang={lang}>{label}</Label>
      <View style={[styles.line, focused && styles.focused, !!error && styles.error]}>
        {!!prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={ledger.muted}
          style={styles.input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {accessory}
      </View>
      {!!error && <ErrorLine message={error} />}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderBottomWidth: 1.5, borderBottomColor: ledger.ink },
  focused: { borderBottomWidth: 2.5 },
  error: { borderBottomWidth: 3 },
  prefix: { fontSize: 16, fontWeight: '600', color: ledger.muted },
  input: { flex: 1, paddingHorizontal: 0, paddingVertical: 8, fontSize: 16, fontWeight: '600', color: ledger.ink },
});
