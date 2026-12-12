import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View, ScrollView } from 'react-native';
import { addEntry, getCustomer, listVoiceCustomers } from '../db/database';
import { t, type StringKey } from '../lib/i18n';
import { matchCustomer, normalizeNameKey, type CustomerCandidate } from '../lib/nlp/customer';
import { parseEntry } from '../lib/parser';
import { balanceSentence, confirmationSentence, speak, stopSpeaking, voiceInstallMessage } from '../lib/speech';
import {
  cancelListening, hasVoiceModel, importVoiceModel, listenOnce, stopListening,
  VOICE_AVAILABLE, VoiceError, type VoicePhase,
} from '../lib/voice';
import { useApp } from '../navigation';
import type { Lang } from '../types';
import { Screen, showError } from '../ui/components';
import { draftAmount, EntryFields, validateDraft, type DraftErrors, type EntryDraft } from '../ui/EntryFields';
import { ErrorLine, Label, LanguageButtons, LedgerButton, LedgerHeader, MicIcon, SpeakerIcon } from '../ui/ledger';
import { ledger } from '../ui/theme';

const EMPTY: EntryDraft = { name: '', amount: '', type: null };

type VoiceStatus = VoicePhase | 'idle' | 'transcribed' | 'parsed' | 'cancelled' | 'importing';
type CustomerReview = { name: string; candidates: CustomerCandidate[] };

const voiceLabels: Record<VoiceStatus, StringKey> = {
  idle: 'voiceReady',
  loading: 'voiceLoading',
  recording: 'voiceRecording',
  processing: 'voiceProcessing',
  transcribed: 'voiceTranscribed',
  parsed: 'voiceParsed',
  cancelled: 'voiceCancelled',
  importing: 'importingModel',
};

export function RecordScreen() {
  const { lang, pop } = useApp();
  const [sentenceLang, setSentenceLang] = useState<Lang>(lang);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<EntryDraft>(EMPTY);
  const [fromSentence, setFromSentence] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [answer, setAnswer] = useState('');
  const [speechNotice, setSpeechNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [voiceError, setVoiceError] = useState<StringKey | null>(null);
  const [modelReady, setModelReady] = useState(() => VOICE_AVAILABLE && hasVoiceModel());
  const [customerId, setCustomerId] = useState<number | undefined>();
  const [review, setReview] = useState<CustomerReview | null>(null);
  const [balanceLookup, setBalanceLookup] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customers, setCustomers] = useState<CustomerCandidate[]>([]);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const confirmTop = useRef(0);
  const operation = useRef(false);
  const committed = useRef(false);
  const mounted = useRef(false);
  const speakingVersion = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelListening();
    };
  }, []);

  const clearResult = () => {
    if (fromSentence) setDraft(EMPTY);
    setFromSentence(false);
    setErrors({});
    setAnswer('');
    setSpeechNotice(false);
    setBalanceLookup(false);
    setReview(null);
    setCustomerId(undefined);
    speakingVersion.current++;
    void stopSpeaking();
  };

  const readAnswer = (spoken: string) => {
    const version = ++speakingVersion.current;
    setSpeechNotice(false);
    void speak(spoken, sentenceLang, () => {
      if (mounted.current && speakingVersion.current === version) setSpeechNotice(true);
    });
  };

  const showBalance = async (id: number, searchName: string) => {
    const customer = await getCustomer(id);
    if (!mounted.current) return;
    if (!customer) {
      setAnswer(t(sentenceLang, 'noCustomer', { name: searchName }));
      return;
    }
    setReview(null);
    const spoken = balanceSentence(sentenceLang, customer.name, customer.balance);
    setAnswer(spoken);
    readAnswer(spoken);
  };

  const understand = async (sentence: string, known?: CustomerCandidate[]) => {
    clearResult();
    Keyboard.dismiss();
    const parsed = parseEntry(sentence, sentenceLang);
    const all = known ?? await listVoiceCustomers();
    if (!mounted.current) return;
    const match = matchCustomer(parsed.name ?? '', all);
    const verified = match.status === 'exact' || match.status === 'alias' ? match.matched : null;
    setCustomers(all);

    if (parsed.intent === 'entry') {
      const needsSelection = match.status === 'fuzzy' || match.status === 'ambiguous';
      setDraft({
        name: verified?.name ?? (needsSelection ? '' : parsed.name ?? ''),
        amount: parsed.amount?.toString() ?? '',
        type: parsed.type,
      });
      setCustomerId(verified?.id);
      if (needsSelection) {
        setReview({ name: parsed.name ?? '', candidates: match.candidates });
      }
      setFromSentence(true);
      scroll.current?.scrollTo({ y: confirmTop.current, animated: true });
      return;
    }

    setDraft(EMPTY);
    setBalanceLookup(true);
    setCustomerQuery('');
    if (verified) {
      await showBalance(verified.id, verified.name);
    } else {
      const name = parsed.name ?? '';
      setReview({ name, candidates: match.candidates });
      if (match.status === 'none') {
        setAnswer(name ? t(sentenceLang, 'noCustomer', { name }) : t(sentenceLang, 'noName'));
      }
    }
  };

  const run = async (work: () => Promise<void>) => {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      if (mounted.current) showError(lang, error);
    } finally {
      operation.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const listen = () => {
    if (voiceStatus === 'recording') {
      stopListening();
      return;
    }
    void run(async () => {
      setVoiceError(null);
      setVoiceStatus('loading');
      clearResult();
      try {
        const known = await listVoiceCustomers();
        if (!mounted.current) return;
        const transcript = await listenOnce(sentenceLang, {
          customerNames: known.flatMap((customer) => [customer.name, ...(customer.aliases ?? [])]),
          onPhase: (phase) => { if (mounted.current) setVoiceStatus(phase); },
        });
        if (!mounted.current) return;
        if (!transcript) {
          setVoiceStatus('cancelled');
          return;
        }
        setText(transcript);
        setVoiceStatus('transcribed');
        await understand(transcript, known);
        if (mounted.current) setVoiceStatus('parsed');
      } catch (error) {
        if (!mounted.current) return;
        setVoiceStatus('idle');
        setVoiceError(error instanceof VoiceError ? error.reason : 'voiceError');
      }
    });
  };

  const importModel = () => run(async () => {
    setVoiceError(null);
    setVoiceStatus('importing');
    try {
      await importVoiceModel();
      if (mounted.current) setModelReady(hasVoiceModel());
    } catch (error) {
      if (mounted.current) setVoiceError(error instanceof VoiceError ? error.reason : 'modelInvalid');
    } finally {
      if (mounted.current) setVoiceStatus('idle');
    }
  });

  const changeDraft = (next: EntryDraft) => {
    if (operation.current) return;
    if (next.name !== draft.name) setCustomerId(undefined);
    setDraft(next);
  };

  const chooseCustomer = (candidate: CustomerCandidate) => {
    if (operation.current) return;
    if (balanceLookup) {
      void run(() => showBalance(candidate.id, candidate.name));
      return;
    }
    setCustomerId(candidate.id);
    setDraft({ ...draft, name: candidate.name });
    setErrors({});
    setReview(null);
  };

  const save = () => run(async () => {
    if (balanceLookup || committed.current) return;
    const found = validateDraft(draft, lang);
    setErrors(found);
    if (Object.keys(found).length || !draft.type) return;
    const amount = draftAmount(draft);
    const transcript = fromSentence ? text.trim() : '';
    const saved = await addEntry({ customerId, name: draft.name, amount, type: draft.type, transcript });
    committed.current = true;
    if (!mounted.current) return;
    const spoken = confirmationSentence(sentenceLang, saved.name, amount, draft.type, saved.balance);
    void speak(spoken, sentenceLang, () =>
      Alert.alert(t(lang, 'entrySaved'), `${spoken}\n\n${voiceInstallMessage(lang, sentenceLang)}`),
    );
    pop();
  });

  const incomplete = fromSentence && (!draft.name.trim() || !draftAmount(draft) || !draft.type);
  const query = normalizeNameKey(customerQuery);
  const candidates = !review ? [] : balanceLookup
    ? (query
      ? customers.filter((customer) => [customer.name, ...(customer.aliases ?? [])].some((name) => normalizeNameKey(name).includes(query)))
      : review.candidates.length ? review.candidates : customers)
    : review.candidates;

  return (
    <Screen scrollRef={scroll}>
      <View style={styles.page}>
        <LedgerHeader lang={lang} title={t(lang, 'newEntry')} onBack={pop} />

        <LanguageButtons value={sentenceLang} onChange={(language) => {
          if (operation.current || language === sentenceLang) return;
          clearResult();
          setSentenceLang(language);
        }} />

        <View style={styles.voice}>
          <Pressable
            onPress={listen}
            disabled={!VOICE_AVAILABLE || !modelReady || (busy && voiceStatus !== 'recording')}
            accessibilityRole="button"
            accessibilityLabel={t(lang, 'mic')}
            style={[styles.micButton, (!VOICE_AVAILABLE || !modelReady) && styles.micOff]}
          >
            <View style={styles.micLarge}>
              <MicIcon />
            </View>
          </Pressable>
          <Text accessibilityLiveRegion="polite" style={[styles.secondary, styles.centered]}>
            {t(lang, !VOICE_AVAILABLE ? 'micNote' : !modelReady && voiceStatus === 'idle' ? 'modelMissing' : voiceLabels[voiceStatus])}
          </Text>
          {voiceError && <ErrorLine message={t(lang, voiceError)} />}
          {VOICE_AVAILABLE && (!modelReady || voiceError === 'modelLoad') && (
            <LedgerButton lang={lang} label={t(lang, 'importModel')} variant="outline" disabled={busy} onPress={importModel} />
          )}
          {(voiceStatus === 'recording' || voiceStatus === 'processing') && (
            <LedgerButton lang={lang} label={t(lang, 'cancel')} variant="plain" onPress={cancelListening} />
          )}
        </View>

        <View style={styles.group}>
          <Label lang={lang}>{t(lang, 'typeSentence')}</Label>
          <TextInput
            value={text}
            editable={!busy}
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

        <LedgerButton lang={lang} label={t(lang, 'understand')} onPress={() => run(() => understand(text))} disabled={busy || !text.trim()} />

        {!!answer && (
          <View style={styles.result}>
            <Text style={styles.resultText}>{answer}</Text>
            {!review && (
              <Pressable
                onPress={() => { if (!operation.current) readAnswer(answer); }}
                accessibilityRole="button"
                accessibilityLabel={t(lang, 'readAloud')}
                style={({ pressed }) => [styles.speakButton, pressed && styles.pressed]}
              >
                <SpeakerIcon />
              </Pressable>
            )}
          </View>
        )}
        {speechNotice && <ErrorLine message={voiceInstallMessage(lang, sentenceLang)} />}

        {review && (
          <View style={styles.group}>
            <Label lang={lang}>{t(lang, 'chooseCustomer')}</Label>
            {!!review.name && <Text style={styles.secondary}>{review.name}</Text>}
            {balanceLookup && (
              <TextInput
                value={customerQuery}
                editable={!busy}
                accessibilityLabel={t(lang, 'customerName')}
                placeholder={t(lang, 'customerName')}
                onChangeText={setCustomerQuery}
                style={styles.sentence}
              />
            )}
            {candidates.slice(0, 12).map((candidate) => (
              <LedgerButton key={candidate.id} lang={lang} label={candidate.name} variant="outline"
                disabled={busy} onPress={() => chooseCustomer(candidate)} />
            ))}
            {!balanceLookup && review.name && (
              <LedgerButton lang={lang} label={t(lang, 'useNewName', { name: review.name })}
                variant="plain" disabled={busy} onPress={() => {
                  setCustomerId(undefined);
                  setDraft({ ...draft, name: review.name });
                  setErrors({});
                  setReview(null);
                }} />
            )}
          </View>
        )}

        {!balanceLookup && <View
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
          <EntryFields lang={lang} draft={draft} errors={errors} onChange={changeDraft} />
          <View style={styles.actions}>
            <LedgerButton lang={lang} label={t(lang, 'save')} onPress={save} disabled={busy} />
            <LedgerButton lang={lang} label={t(lang, 'cancel')} variant="plain" onPress={pop} />
            {incomplete ? (
              <ErrorLine message={t(lang, 'completeHint')} />
            ) : (
              <Text style={[styles.secondary, styles.centered]}>ⓘ {t(lang, 'checkHint')}</Text>
            )}
          </View>
        </View>}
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
