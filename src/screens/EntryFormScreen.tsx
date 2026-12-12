import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addEntry, deleteEntry, getCustomer, getEntry, updateEntry } from '../db/database';
import { formatINR } from '../lib/format';
import { t } from '../lib/i18n';
import { useApp } from '../navigation';
import type { Entry } from '../types';
import { Screen, showError } from '../ui/components';
import { ConfirmSheet } from '../ui/ConfirmSheet';
import { draftAmount, EntryFields, validateDraft, type DraftErrors, type EntryDraft } from '../ui/EntryFields';
import { LedgerButton, LedgerHeader, TrashIcon } from '../ui/ledger';

export function EntryFormScreen({ customerId, entryId }: { customerId?: number; entryId?: number }) {
  const { lang, pop } = useApp();
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [busy, setBusy] = useState(false);
  /** The entry as saved, so the delete question never quotes unsaved edits. */
  const [saved, setSaved] = useState<Entry | null>(null);
  const [asking, setAsking] = useState(false);
  const editing = entryId !== undefined;

  useEffect(() => {
    const load = async () => {
      if (entryId !== undefined) {
        const entry = await getEntry(entryId);
        if (!entry) return pop();
        setSaved(entry);
        setDraft({ name: entry.customerName, amount: String(entry.amount), type: entry.type });
      } else {
        const customer = customerId === undefined ? null : await getCustomer(customerId);
        setDraft({ name: customer?.name ?? '', amount: '', type: 'credit' });
      }
    };
    load().catch((error) => showError(lang, error));
  }, [customerId, entryId, lang, pop]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      pop();
    } catch (error) {
      showError(lang, error);
      setBusy(false);
    }
  };

  const save = () => {
    if (!draft) return;
    const found = validateDraft(draft, lang);
    setErrors(found);
    if (Object.keys(found).length || !draft.type) return;
    const input = { name: draft.name, amount: draftAmount(draft), type: draft.type };
    run(() => (entryId !== undefined ? updateEntry(entryId, input) : addEntry(input)));
  };

  return (
    <Screen>
      <View style={styles.top}>
        <LedgerHeader lang={lang} title={t(lang, editing ? 'editEntry' : 'addEntry')} onBack={pop} />
        {draft && <EntryFields lang={lang} draft={draft} errors={errors} onChange={setDraft} />}
      </View>
      {draft && (
        <View style={styles.actions}>
          <LedgerButton lang={lang} label={t(lang, 'save')} onPress={save} disabled={busy} />
          {entryId !== undefined && (
            <LedgerButton
              lang={lang}
              label={t(lang, 'delete')}
              icon={<TrashIcon />}
              variant="outline"
              disabled={busy}
              onPress={() => setAsking(true)}
            />
          )}
        </View>
      )}
      {saved && (
        <ConfirmSheet
          lang={lang}
          visible={asking}
          title={t(lang, 'deleteEntryTitle')}
          body={t(lang, saved.type === 'credit' ? 'deleteCreditBody' : 'deletePaymentBody', {
            amount: formatINR(saved.amount),
            name: saved.customerName,
          })}
          noLabel={t(lang, 'no')}
          yesLabel={t(lang, 'yesDelete')}
          onNo={() => setAsking(false)}
          onYes={() => {
            setAsking(false);
            run(() => deleteEntry(saved.id));
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Grows to push the actions to the bottom of the screen.
  top: { flexGrow: 1, gap: 24, paddingHorizontal: 4 },
  actions: { gap: 8, paddingTop: 16, paddingHorizontal: 4 },
});
