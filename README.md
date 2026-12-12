# Voice Khata

An offline ledger for Android, with English and Hindi voice input, typed commands, and manual entries. The native build uses on-device Whisper Base multilingual, a TypeScript parser, the existing SQLite ledger, and installed Android text-to-speech voices.

## Run and build

Use Node.js 22.13 or newer in the 22.x series. For a local Android build, set up Android Studio with JDK 17 or later and point `JAVA_HOME` and `ANDROID_HOME` to the JDK and SDK. Install Android SDK Platform 37, Build Tools 37.0.0, Platform Tools, NDK 27.1.12297006, and CMake through SDK Manager. Accept the SDK licenses in SDK Manager and add the SDK's platform-tools directory to PATH for `adb`. [Android SDK and NDK setup](https://developer.android.com/studio/projects/install-ndk)

```powershell
npm ci
npx expo run:android
```

This creates a native development build. On later development sessions, start Metro with `npx expo start --dev-client`. For the typed workflow in a compatible Expo Go client, use `npx expo start --go`.

To build a standalone demo APK locally on Windows, run the following from the mobile repository root.

```powershell
npm ci
npx expo prebuild --platform android --no-install
.\android\gradlew.bat -p android :app:assembleRelease
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

The preview configuration also supports `npx eas-cli@latest build --platform android --profile preview` after you sign in and link the project to your Expo account. The preview profile builds an APK with its JavaScript bundled. It can launch without Expo Go or Metro. OTA update checks are disabled.

## Put the model on the demo phone

1. Copy the existing `Voice-Khata-AI/models/ggml-base.bin` to the phone's **Internal storage → Download** by USB file transfer. From this repository you can also use `adb push ../models/ggml-base.bin /sdcard/Download/ggml-base.bin`.
2. Install and open the native APK, sign in or create a local account, then open **New entry → Import Whisper model**. In Android's file picker, choose **Downloads → ggml-base.bin**. Use the multilingual Base file with 147,951,465 bytes. Allow enough free storage for the original file and the app's temporary copy.
3. The app validates the file and moves it to `Paths.document/ggml-base.bin` in app-private storage. On Android this is typically `/data/user/0/com.voicekhata.app/files/ggml-base.bin`. Once the microphone is enabled, the original file in Downloads is optional. Clearing the app's storage or reinstalling can remove the private copy.
4. Install the English (India) and Hindi (India) voices under **Android Settings → Text-to-speech → Install voice data**. Check the speech engine's offline voice availability on the demo phone before turning on airplane mode.

The app imports the model from local storage. For a separate checkout without the original file, obtain the same multilingual weights from the [whisper.cpp model repository](https://huggingface.co/ggerganov/whisper.cpp/blob/main/ggml-base.bin).

## Try it offline

In **New entry**, choose the language, tap the microphone, allow the Android microphone permission, speak one command, then tap the microphone again to stop. Recordings end automatically after 20 seconds. Review or edit the visible transcript and tap **Understand** again after editing. Review customer, amount and type before tapping **Save**.

| Operation | English | Hindi or Hinglish |
| --- | --- | --- |
| Credit | “Add five hundred rupees credit to Ramesh Kumar.” | “रमेश को पाँच सौ रुपये उधार दिए।” |
| Payment | “Received 200 rupees from Ramesh.” | “रमेश ने दो सौ रुपये जमा किए।” |
| Balance | “How much does Ramesh owe?” | “Ramesh ka kitna baaki hai?” |

A shopkeeper can add a verified alias such as `रमेश` in Ramesh's customer details. When customer matching offers suggestions, choose the actual customer before reading the balance or saving the entry. Use the customer field to correct or enter the name manually.

Turn on airplane mode, verify Wi-Fi is off, and repeat a credit, a payment, and a balance enquiry. Check the balance in customer details after each transaction. Edit the credit, delete the payment, ask for the balance again, and confirm the enquiry left the transaction history unchanged. Force-close and reopen the APK to check persistence.

## Checks

```powershell
npm test
npm run test:ledger
npx tsc --noEmit
npx expo lint
npx expo install --check
npx expo-doctor
npx expo export --platform android --output-dir dist
```

See [AI-INTEGRATION.md](AI-INTEGRATION.md) for test results and the device checklist. The parser handles one ledger operation per command. Customer names, short utterances and background noise can affect recognition. Spoken responses require installed offline voices. The ledger stores rupee amounts in SQLite and uses the existing local sign-in. The SQLite database is unencrypted.
