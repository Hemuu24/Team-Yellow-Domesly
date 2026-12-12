import type { ComponentRef, ReactNode, Ref } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet } from 'react-native';
import { t } from '../lib/i18n';
import type { Lang } from '../types';
import { ledger } from './theme';

const TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 54;

export function Screen(props: { children: ReactNode; scrollRef?: Ref<ComponentRef<typeof ScrollView>> }) {
  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScrollView ref={props.scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {props.children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function confirmDelete(lang: Lang, title: string, body: string, onConfirm: () => void) {
  Alert.alert(title, body, [
    { text: t(lang, 'cancel'), style: 'cancel' },
    { text: t(lang, 'delete'), style: 'destructive', onPress: onConfirm },
  ]);
}

export function showError(lang: Lang, error: unknown) {
  Alert.alert(t(lang, 'error'), error instanceof Error ? error.message : String(error));
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ledger.surface },
  // Extra bottom space keeps the last button clear of the Android navigation bar.
  content: { flexGrow: 1, padding: 16, paddingTop: TOP_INSET + 8, paddingBottom: 64, gap: 12 },
});
