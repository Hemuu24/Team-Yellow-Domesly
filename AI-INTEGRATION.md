# Phase 2 AI integration

## Device pipeline

1. **Capture.** `src/lib/voice.ts` requests Android microphone permission, stops any pending speech, and uses the Expo SDK 58 AudioStream to capture 16 kHz mono signed 16-bit little-endian PCM. The app limits capture to 20 seconds, rejects short or essentially silent clips, and sends the PCM directly to Whisper. Audio stays in memory. Stop, cancel, backgrounding, and navigation back release the recorder.
2. **Recognition.** `whisper.rn` 0.7.4 loads a private file with multilingual Whisper Base weights and reuses the context during the foreground session. It transcribes with `en` or `hi` and provides a short vocabulary prompt that can include names and verified aliases from the current shop. Its logs contain timing and language code. Initializing and transcribing are serialized across Record screens.
3. **Parsing.** `src/lib/parser.ts` keeps the mobile `parseEntry(text, lang?)` contract. It uses the prototype number and intent rules in `src/lib/nlp/`, alongside the mobile token fallback for recognizable customer names. The normalizer unifies Devanagari digits, separators and currency notation. The amount parser recognizes English, Hindi and Roman Hindi number words and leaves multiple unrelated amounts unresolved. Negation or conflicting directions leave the transaction type for manual review.
4. **Customer resolution.** The matcher checks literal and normalized names, then verified aliases and local edit-distance suggestions. The shopkeeper can register or remove aliases from customer details. Suggestions require customer selection. An unknown name can become a new customer after an explicit Save. A balance enquiry with an unknown or uncertain name prompts for selection and queries SQLite by account-scoped customer ID.
5. **Ledger.** `src/db/database.ts` adds an account-scoped alias table alongside the existing schema. The existing ledger continues storing rupee values. The explicit Save action locks duplicate taps, creates a customer if needed, inserts the entry, and queries the balance in one native SQLite transaction. Customer and dashboard screens reload as the user returns. A balance enquiry only reads the ledger. Existing screens handle editing and deletion.
6. **Speech.** `src/lib/speechTemplates.ts` uses the prototype's deterministic English and Hindi templates for positive, zero, and advance balances. `src/lib/speech.ts` selects installed `en-IN` and `hi-IN` voices. The Android Expo Speech build rejects network-required or unavailable voices at the native boundary. When a voice is missing, the app shows the response and the Android voice-data instructions.

## Model and native build choices

The app imports the original model from Downloads. Keeping the weights outside the APK avoids large tracked files and APK asset size overhead. The import checks the filename, the byte count of **147,951,465 bytes**, and MD5 `335f34f382e396519b6359d32c786317` against the downloaded model in the prototype workspace. The copy is private to the app and accessible in airplane mode.

Package installation applies the local native compatibility fixes through `scripts/patch-native-dependencies.cjs`. The Expo Speech Android code is compiled from source to expose only installed offline voices and require an explicit offline voice for each utterance. The Whisper package exports prioritize its published TypeScript declarations for the `whisper.rn/index` entry point. The React Native bundle still uses Whisper's native entry. The Android library explicitly enables BuildConfig with the app's Android Gradle Plugin, and obtains the JSI call invoker from the RN 0.88 bridgeless context. The `buffer` package satisfies Whisper's `safe-buffer` import on Metro. Use the normal `npm ci` lifecycle scripts.

The package identifier is `com.voicekhata.app`. The dev client and EAS preview profiles are configured in `eas.json`. The ordinary Expo Go client can run the typed workflow and shows why microphone input requires a native build.

## Changes by area

| Area | Files |
| --- | --- |
| Native integration | `app.json`, `eas.json`, `package.json`, `package-lock.json`, `scripts/patch-native-dependencies.cjs`, `src/lib/voice.ts` |
| Recognition and replies | `src/lib/parser.ts`, `src/lib/nlp/`, `src/lib/speech.ts`, `src/lib/speechTemplates.ts`, `src/lib/i18n.ts` |
| Ledger and customer review | `src/db/database.ts`, `src/screens/RecordScreen.tsx`, `src/screens/CustomerScreen.tsx`, `src/ui/EntryFields.tsx` |
| Verification and setup | `scripts/parser-test.ts`, `scripts/ledger-test.ts`, `eslint.config.js`, `.gitignore`, `README.md` |

## Automated verification

| Check | Observed result |
| --- | --- |
| Original mobile parser and TypeScript baseline | 54 assertions passed, typecheck exited successfully |
| Expanded parser and template suite | 156 assertions passed, 0 failed |
| Parser latency | 0.038 ms per call across 3,000 Node.js calls in the final clean-install run |
| SQLite integration | Existing version-2 records preserved. Credit ₹500, payment ₹200, edit credit to ₹600, then delete payment yielded balances ₹500, ₹300, ₹400 and ₹600. The enquiry added no entry. Verified rollback, alias persistence within the test ledger, and account isolation. |
| Android JavaScript and assets | Metro Android release export succeeded |
| Expo SDK | Expo Doctor passed 20/20, dependency versions matched Expo SDK 58, and Android autolinking discovered Whisper. |
| Native APK | Gradle reached app configuration with a local JDK, then reported that the Android SDK location was missing. No APK was produced. |
| Lint | Existing React hook findings remain warnings. Lint reported no errors. |

The ledger test uses the real mobile SQL and real SQLite in an isolated in-memory database, with a Node adapter for Expo's native transport. Run the on-device checklist to exercise the Android transport and restart persistence. The package audit reported three moderate entries along the existing Expo fingerprint dependency chain.

## Device checklist

- Launch the standalone APK without a Metro server. Try denying microphone permission first, then grant it in Android Settings.
- Import the model from Downloads, test valid initialization, stop and cancel a capture, and start a second capture.
- Speak the English and Hindi examples with a verification customer. Check transcript, name, amount and type before saving.
- Register a Hindi alias for the customer, try an uncertain match, and correct the selected customer manually.
- Check the dashboard, customer list, history, and balances after saving, editing and deleting. Ask for the balance and verify the entry count stays the same.
- Force-close and reopen. Confirm the model, aliases and ledger are still present.
- Repeat the credit, payment and balance flows in airplane mode with Wi-Fi off and USB disconnected. Check installed speech voices in both languages and the text fallback when a voice is missing.
- Read model initialization and English/Hindi inference times from the device logs by filtering for `[Voice Khata]`. Compare recognized fields against labeled human recordings to measure extraction accuracy.

Android microphone behavior, on-device numerical timings, offline speech voices, APK startup and the physical airplane-mode run require device verification.
