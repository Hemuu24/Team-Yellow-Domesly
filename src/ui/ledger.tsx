import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { t } from '../lib/i18n';
import type { Lang } from '../types';
import { ledger } from './theme';

/** Small uppercase text. Tracking is for Latin only, because it splits Devanagari. */
export function Label({ lang, children, style }: { lang: Lang; children: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, lang === 'en' && styles.tracked, style]}>{children}</Text>;
}

export function LedgerHeader({ lang, title, onBack }: { lang: Lang; title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={t(lang, 'back')}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Text style={styles.arrow}>{'\u2190'}</Text>
      </Pressable>
      <Text style={[styles.title, lang === 'en' && styles.titleLatin]}>{title}</Text>
    </View>
  );
}

export function LedgerButton(props: {
  lang: Lang;
  label: string;
  onPress: () => void;
  variant?: 'filled' | 'outline' | 'plain';
  disabled?: boolean;
  selected?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const variant = props.variant ?? 'filled';
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected, disabled: props.disabled }}
      style={({ pressed }) => [
        styles.button,
        variant === 'filled' && styles.filled,
        variant === 'outline' && styles.outline,
        (pressed || props.disabled) && styles.pressed,
        props.style,
      ]}
    >
      {props.icon}
      <Label lang={props.lang} style={[styles.centered, variant === 'filled' && styles.onFilled]}>
        {props.label}
      </Label>
    </Pressable>
  );
}

export function MicIcon() {
  return (
    <View style={styles.mic} accessible={false}>
      <View style={styles.micHead} />
      <View style={styles.micCradle} />
      <View style={styles.micStem} />
    </View>
  );
}

export function SpeakerIcon() {
  return (
    <View style={styles.speaker} accessible={false}>
      <View style={styles.speakerBox} />
      <View style={styles.speakerCone} />
      <View style={styles.wave} />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '600', color: ledger.ink, textTransform: 'uppercase' },
  tracked: { letterSpacing: 0.5 },
  centered: { textAlign: 'center' },
  header: { gap: 8 },
  back: { width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 26, color: ledger.ink },
  title: { fontSize: 34, fontWeight: '800', color: ledger.ink, textTransform: 'uppercase' },
  titleLatin: { fontSize: 44, lineHeight: 46, letterSpacing: -1.3 },
  button: { flexDirection: 'row', gap: 8, minHeight: 56, borderRadius: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  filled: { backgroundColor: ledger.ink },
  outline: { borderWidth: 1.5, borderColor: ledger.ink },
  onFilled: { color: ledger.surface },
  pressed: { opacity: 0.6 },
  mic: { width: 16, height: 18, alignItems: 'center' },
  micHead: { width: 7, height: 11, borderRadius: 4, borderWidth: 1.5, borderColor: ledger.surface },
  micCradle: { position: 'absolute', top: 6, width: 13, height: 8, borderWidth: 1.5, borderTopWidth: 0, borderColor: ledger.surface, borderBottomLeftRadius: 7, borderBottomRightRadius: 7 },
  micStem: { position: 'absolute', top: 14, width: 1.5, height: 4, backgroundColor: ledger.surface },
  speaker: { flexDirection: 'row', alignItems: 'center' },
  speakerBox: { width: 5, height: 8, backgroundColor: ledger.ink },
  speakerCone: { width: 0, height: 16, borderTopWidth: 4, borderBottomWidth: 4, borderRightWidth: 7, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: ledger.ink },
  wave: { width: 6, height: 12, marginLeft: 3, borderWidth: 1.5, borderLeftWidth: 0, borderColor: ledger.ink, borderTopRightRadius: 8, borderBottomRightRadius: 8 },
});

/** Filled when money is owed, outlined when settled, dashed for an advance. */
export function StatusBadge({ lang, balance }: { lang: Lang; balance: number }) {
  const owes = balance > 0;
  return (
    <View style={[badge.base, owes && badge.filled, balance < 0 && badge.dashed]}>
      <Label lang={lang} style={owes ? badge.onFilled : undefined}>
        {t(lang, owes ? 'pendingBadge' : balance < 0 ? 'advance' : 'settled')}
      </Label>
    </View>
  );
}

const badge = StyleSheet.create({
  base: { borderWidth: 1.5, borderColor: ledger.ink, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  filled: { backgroundColor: ledger.ink },
  dashed: { borderStyle: 'dashed' },
  onFilled: { color: ledger.surface },
});

export function LanguageButtons({ value, onChange }: { value: Lang; onChange: (lang: Lang) => void }) {
  return (
    <View style={language.row} accessibilityRole="radiogroup">
      {(['en', 'hi'] as const).map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[language.button, selected && language.selected]}
          >
            <Text style={[option === 'en' ? language.en : language.hi, selected && language.onSelected]}>
              {option === 'en' ? 'ENGLISH' : 'हिन्दी'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const language = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, height: 56, borderRadius: 2, borderWidth: 1.5, borderColor: ledger.ink, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: ledger.ink },
  en: { fontSize: 18, fontWeight: '600', color: ledger.ink },
  hi: { fontSize: 22, fontWeight: '800', color: ledger.ink },
  onSelected: { color: ledger.surface },
});

export function TrashIcon() {
  return (
    <View accessible={false} style={trash.wrap}>
      <View style={trash.handle} />
      <View style={trash.lid} />
      <View style={trash.can} />
    </View>
  );
}

const trash = StyleSheet.create({
  wrap: { alignItems: 'center' },
  handle: { width: 7, height: 3, borderWidth: 1.5, borderBottomWidth: 0, borderColor: ledger.ink },
  lid: { width: 18, height: 1.5, backgroundColor: ledger.ink },
  can: { width: 13, height: 14, borderWidth: 1.5, borderTopWidth: 0, borderColor: ledger.ink, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
});

export function ErrorLine({ message }: { message: string }) {
  return (
    <View style={errorStyles.line} accessibilityRole="alert">
      <View style={errorStyles.icon}>
        <Text style={errorStyles.mark}>!</Text>
      </View>
      <Text style={errorStyles.text}>{message}</Text>
    </View>
  );
}

const errorStyles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4 },
  icon: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: ledger.ink, alignItems: 'center', justifyContent: 'center' },
  mark: { fontSize: 10, lineHeight: 12, fontWeight: '800', color: ledger.ink },
  text: { flex: 1, fontSize: 15, color: ledger.ink },
});
