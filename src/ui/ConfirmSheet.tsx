import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Lang } from '../types';
import { LedgerButton } from './ledger';
import { ledger } from './theme';

/** A yes/no question that slides over the bottom of the screen. Back and the dimmed area mean no. */
export function ConfirmSheet(props: {
  lang: Lang;
  visible: boolean;
  title: string;
  body: string;
  noLabel: string;
  yesLabel: string;
  onNo: () => void;
  onYes: () => void;
}) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onNo}
    >
      <View style={styles.root}>
        <Pressable style={styles.scrim} onPress={props.onNo} accessibilityLabel={props.noLabel} />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.text}>
            <Text style={styles.title} accessibilityRole="header">
              {props.title}
            </Text>
            <Text style={styles.body}>{props.body}</Text>
          </View>
          <View style={styles.buttons}>
            <LedgerButton lang={props.lang} label={props.noLabel} variant="outline" onPress={props.onNo} style={styles.flex} />
            <LedgerButton lang={props.lang} label={props.yesLabel} onPress={props.onYes} style={styles.flex} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,23,17,0.4)' },
  // Extra bottom padding clears the Android navigation bar.
  sheet: { backgroundColor: ledger.surface, borderTopWidth: 1.5, borderTopColor: ledger.ink, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 48, gap: 24 },
  text: { gap: 8 },
  title: { fontSize: 30, fontWeight: '800', color: ledger.ink, textTransform: 'uppercase' },
  body: { fontSize: 15, color: ledger.muted },
  buttons: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
