# Voice Khata (Phase 1)

An offline ledger (udhaar/khata) for small shopkeepers, in English and Hindi. Typed sentences stand in for voice in this phase. All data stays on the phone.

## Run it

You need Node and **Expo Go for SDK 58** on an Android phone.

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. The phone and laptop must be on the same Wi-Fi. If they cannot reach each other, connect by USB and run `npx expo start --localhost --android`.

Expo Go downloads the app code from the laptop, so keep `expo start` running. The app itself makes no network requests. A standalone build that runs in airplane mode comes with Phase 2.

## Check it

```bash
npx tsc --noEmit
npx tsx scripts/parser-test.ts   # downloads tsx on first run
```

## Try it

1. On the Welcome screen tap **Sign up** (name, shop, 10-digit mobile starting 6-9, password of 6 or more characters).
2. On Home, tap **Add sample data**.
3. Tap **New entry**, type `Ramesh ko 100 rupaye udhaar`, tap **Understand**, then **Save**.
4. Type `Ramesh ka kitna baaki hai?` to hear the balance.

Hindi speech needs the Hindi voice installed: Android Settings → Text-to-speech → Google → Install voice data.

## Layout

| Path | Contents |
| --- | --- |
| `App.tsx` | Loading / welcome, sign in, sign up / signed in, screen stack, back button |
| `src/db/database.ts` | SQLite tables and queries |
| `src/lib/` | Parser, translations, speech, password hashing, formatting, voice stub |
| `src/screens/`, `src/ui/` | Screens and shared components |

## Phase 2: adding Whisper

Voice plugs in at [src/lib/voice.ts](src/lib/voice.ts):

1. Make `listenOnce(lang)` record 16 kHz mono audio and return the transcript (`whisper.rn`, multilingual Base model).
2. Set `VOICE_AVAILABLE` to `true`. The mic button on the Record screen then feeds the transcript into the same parser and confirm card.

`whisper.rn` is a native module, so it does not run in Expo Go. Phase 2 needs a development build (`npx expo run:android` or EAS).

## Known limits

- "diye" alone means payment, so `Ramesh ko 100 diye` reads as a payment. Check the type on the confirm card.
- `Ramesh` and `रमेश` are saved as two different customers. Pick the existing name from the suggestions.
- The password keeps casual users out. The database itself is not encrypted.
