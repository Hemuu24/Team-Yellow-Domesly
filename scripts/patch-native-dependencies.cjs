const fs = require('node:fs');
const path = require('node:path');

// Expo Speech exposes the installed voices but omits Android's network-required flag.
// Enforce offline delivery in the native library so the device cannot fall back to a network voice.
const speech = path.join(
  path.dirname(require.resolve('expo-speech/package.json')),
  'android/src/main/java/expo/modules/speech/SpeechModule.kt',
);
const file = fs.readFileSync(speech, 'utf8').replace(/\r\n/g, '\n');
const marker = '// Voice Khata offline voices only';
if (!file.includes(marker)) {
  const voiceList = 'return nativeVoices.map {';
  const start = file.indexOf('    textToSpeech.language =');
  const end = file.indexOf('    val params = Bundle()', start);
  if (!file.includes(voiceList) || start === -1 || end === -1) {
    throw new Error('Expo Speech changed. Review the Android offline voice patch.');
  }
  const replacement = `    ${marker}
    val voice = textToSpeech.voices.firstOrNull {
      isOfflineVoice(it) && it.name == options.voice
    }
    if (voice == null || textToSpeech.setVoice(voice) != TextToSpeech.SUCCESS) {
      sendEvent(speakingErrorEvent, idToMap(id))
      return
    }

`;
  const patched = (file.slice(0, start) + replacement + file.slice(end))
    .replace(voiceList, 'return nativeVoices.filter(::isOfflineVoice).map {')
    .replace('  private fun getVoices()', `  private fun isOfflineVoice(voice: Voice): Boolean =
    !voice.isNetworkConnectionRequired &&
      !voice.features.orEmpty().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)

  private fun getVoices()`)
    .replace('      textToSpeech.stop()', '      delayedUtterances.clear()\n      textToSpeech.stop()')
    .replace(
      '    textToSpeech.speak(\n      text,\n      TextToSpeech.QUEUE_ADD,\n      params,\n      id\n    )',
      '    if (textToSpeech.speak(text, TextToSpeech.QUEUE_ADD, params, id) == TextToSpeech.ERROR) {\n' +
        '      sendEvent(speakingErrorEvent, idToMap(id))\n    }',
    )
    .replace('import java.util.IllformedLocaleException\n', '')
    .replace('import java.util.Locale\n', '');
  fs.writeFileSync(speech, patched);
}

const whisperPackage = path.join(__dirname, '../node_modules/whisper.rn/package.json');
const whisper = JSON.parse(fs.readFileSync(whisperPackage, 'utf8'));
let exportsChanged = false;
for (const [key, conditions] of Object.entries(whisper.exports)) {
  // TypeScript uses Expo's react-native condition. Prefer the published declarations there.
  if (conditions.types && Object.keys(conditions)[0] !== 'types') {
    const { types, ...rest } = conditions;
    whisper.exports[key] = { types, ...rest };
    exportsChanged = true;
  }
}
if (exportsChanged) fs.writeFileSync(whisperPackage, JSON.stringify(whisper, null, 2) + '\n');

const whisperAndroid = path.join(path.dirname(whisperPackage), 'android');
function updateWhisperAndroid(relativePath, original, replacement) {
  const target = path.join(whisperAndroid, relativePath);
  const source = fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
  if (source.includes(replacement)) return;
  if (!source.includes(original)) throw new Error(`Whisper Android changed: ${relativePath}`);
  fs.writeFileSync(target, source.replace(original, replacement));
}

// The library uses a BuildConfig field and compiles under the app's newer AGP.
updateWhisperAndroid('build.gradle', 'buildFeatures {\n    prefab = true', 'buildFeatures {\n    buildConfig = true\n    prefab = true');
// RN 0.88 exposes the invoker directly on ReactContext, including in bridgeless mode.
updateWhisperAndroid(
  'src/newarch/java/com/rnwhisper/RNWhisperModule.java',
  'context.getCatalystInstance().getJSCallInvokerHolder()',
  'context.getJSCallInvokerHolder()',
);
