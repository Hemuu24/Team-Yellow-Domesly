import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, ScrollView } from 'react-native';
import { addEntry, findCustomerByName } from '../db/database';
import { formatINR } from '../lib/format';
import { t } from '../lib/i18n';
import { parseEntry } from '../lib/parser';
import { balanceSentence, confirmationSentence, speak } from '../lib/speech';
import { listenOnce, VOICE_AVAILABLE } from '../lib/voice';
import { useApp } from '../navigation';
import type { Lang } from '../types';
import { Screen, showError } from '../ui/components';
import { draftAmount, EntryFields, validateDraft, type DraftErrors, type EntryDraft } from '../ui/EntryFields';
import { ErrorLine, Label, LanguageButtons, LedgerButton, LedgerHeader, MicIcon, SpeakerIcon } from '../ui/ledger';
import { ledger } from '../ui/theme';

const EMPTY: EntryDraft = { name: '', amount: '', type: null };

export function RecordScreen() {
  const { lang, pop } = useApp();
  const [sentenceLang, setSentenceLang] = useState<Lang>(lang);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<EntryDraft>(EMPTY);
  // True while the fields hold what was read from the current sentence.
  const [fromSentence, setFromSentence] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  /** Answer to a balance question: what is shown and what is read aloud. */
  const [answer, setAnswer] = useState<{ shown: string; spoken: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const confirmTop = useRef(0);

  const clearResult = () => {
    // Fields filled from an old sentence are stale; fields typed by hand are kept.
    if (fromSentence) setDraft(EMPTY);
    setFromSentence(false);
    setErrors({});
    setAnswer(null);
  };

  const reply = (shown: string, spoken: string) => {
    setAnswer({ shown, spoken });
    speak(spoken, sentenceLang);
  };

  const understand = async (sentence: string) => {
    clearResult();
    Keyboard.dismiss();
    const parsed = parseEntry(sentence, sentenceLang);
    if (parsed.intent === 'entry') {
      setDraft({ name: parsed.name ?? '', amount: parsed.amount?.toString() ?? '', type: parsed.type });
      setFromSentence(true);
      scroll.current?.scrollTo({ y: confirmTop.current, animated: true });
      return;
    }
    try {
      if (!parsed.name) return reply(t(sentenceLang, 'noName'), t(sentenceLang, 'noName'));
      const customer = await findCustomerByName(parsed.name);
      if (!customer) {
        const missing = t(sentenceLang, 'noCustomer', { name: parsed.name });
        return reply(missing, missing);
      }
      const { name, balance } = customer;
      const spoken = balanceSentence(sentenceLang, name, balance);
      const amount = formatINR(Math.abs(balance));
      const shown =
        balance === 0 ? spoken : t(sentenceLang, balance > 0 ? 'showOwes' : 'showAdvance', { name, amount });
      reply(shown, spoken);
    } catch (error) {
      showError(lang, error);
    }
  };

  const listen = async () => {
    try {
      const heard = await listenOnce(sentenceLang);
      setText(heard);
      await understand(heard);
    } catch (error) {
      showError(lang, error);
    }
  };

  const save = async () => {
    const found = validateDraft(draft, lang);
    setErrors(found);
    if (Object.keys(found).length || !draft.type) return;
    setBusy(true);
    try {
      const amount = draftAmount(draft);
      const transcript = fromSentence ? text.trim() : '';
      const saved = await addEntry({ name: draft.name, amount, type: draft.type, transcript });
      speak(confirmationSentence(sentenceLang, saved.name, amount, draft.type, saved.balance), sentenceLang);
      pop();
    } catch (error) {
      showError(lang, error);
      setBusy(false);
    }
  };

  const incomplete = fromSentence && (!draft.name.trim() || !draftAmount(draft) || !draft.type);

  return (
    <Screen scrollRef={scroll}>
      <View style={styles.page}>
        <LedgerHeader lang={lang} title={t(lang, 'newEntry')} onBack={pop} />

        <LanguageButtons value={sentenceLang} onChange={setSentenceLang} />

        <View style={styles.voice}>
          <Pressable
            onPress={listen}
            disabled={!VOICE_AVAILABLE}
            accessibilityRole="button"
            accessibilityLabel={t(lang, 'mic')}
            style={[styles.micButton, !VOICE_AVAILABLE && styles.micOff]}
          >
            <View style={styles.micLarge}>
              <MicIcon />
            </View>
          </Pressable>
          {!VOICE_AVAILABLE && <Text style={[styles.secondary, styles.centered]}>{t(lang, 'micNote')}</Text>}
        </View>

        <View style={styles.group}>
          <Label lang={lang}>{t(lang, 'typeSentence')}</Label>
          <TextInput
            value={text}
            multiline
            accessibilityLabel={t(lang, 'typeSentence')}
            placeholder={t(sentenceLang, 'examplePlaceholder')}
            placeholderTextColor={ledger.muted}
            style={styles.sentence}
            onChangeText={(value) => {
              setText(value);
              clearResult();
            }}
          />
        </View>

        <LedgerButton lang={lang} label={t(lang, 'understand')} onPress={() => understand(text)} disabled={!text.trim()} />

        {!!answer && (
          <View style={styles.result}>
            <Text style={styles.resultText}>{answer.shown}</Text>
            <Pressable
              onPress={() => speak(answer.spoken, sentenceLang)}
              accessibilityRole="button"
              accessibilityLabel={t(lang, 'readAloud')}
              style={({ pressed }) => [styles.speakButton, pressed && styles.pressed]}
            >
              <SpeakerIcon />
            </Pressable>
          </View>
        )}

        <View
          style={styles.confirm}
          onLayout={(event) => {
            confirmTop.current = event.nativeEvent.layout.y;
          }}
        >
          {fromSentence && (
            <View style={styles.quote}>
              <Text style={styles.quoteText}>“{text.trim()}”</Text>
            </View>
          )}
          <Label lang={lang} style={styles.muted}>
            {t(lang, 'confirmEntry')}
          </Label>
          <EntryFields lang={lang} draft={draft} errors={errors} onChange={setDraft} />
          <View style={styles.actions}>
            <LedgerButton lang={lang} label={t(lang, 'save')} onPress={save} disabled={busy} />
            <LedgerButton lang={lang} label={t(lang, 'cancel')} variant="plain" onPress={pop} />
            {incomplete ? (
              <ErrorLine message={t(lang, 'completeHint')} />
            ) : (
              <Text style={[styles.secondary, styles.centered]}>ⓘ {t(lang, 'checkHint')}</Text>
            )}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24, paddingHorizontal: 4 },
  group: { gap: 4 },
  secondary: { fontSize: 15, color: ledger.muted },
  centered: { textAlign: 'center' },
  muted: { color: ledger.muted },
  voice: { alignItems: 'center', gap: 16, paddingVertical: 8 },
  micButton: { width: 96, height: 96, borderRadius: 48, backgroundColor: ledger.ink, alignItems: 'center', justifyContent: 'center' },
  micOff: { opacity: 0.4 },
  micLarge: { transform: [{ scale: 1.8 }] },
  sentence: { minHeight: 80, paddingHorizontal: 0, paddingVertical: 8, textAlignVertical: 'top', fontSize: 18, fontWeight: '600', color: ledger.ink, borderBottomWidth: 1.5, borderBottomColor: ledger.ink },
  result: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1.5, borderColor: ledger.ink, borderRadius: 2, padding: 24 },
  resultText: { flex: 1, fontSize: 30, fontWeight: '800', color: ledger.ink, textTransform: 'uppercase' },
  speakButton: { width: 48, height: 48, borderRadius: 2, borderWidth: 1.5, borderColor: ledger.ink, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  confirm: { gap: 24, borderTopWidth: 1, borderTopColor: ledger.line, paddingTop: 24 },
  quote: { borderWidth: 1, borderColor: ledger.line, borderRadius: 2, padding: 16 },
  quoteText: { fontSize: 16, fontWeight: '600', color: ledger.ink },
  actions: { gap: 8 },
});
