import * as Speech from 'expo-speech';
import { Platform, TurboModuleRegistry } from 'react-native';
import type { EntryType, Lang } from '../types';
import { t } from './i18n';
import { generateBalanceResponse, generateConfirmation } from './speechTemplates';

let speechRequest = 0;

export async function stopSpeaking(): Promise<void> {
  speechRequest++;
  await Speech.stop().catch(() => {});
}

export async function speak(text: string, lang: Lang, onUnavailable?: () => void): Promise<void> {
  const request = ++speechRequest;
  const language = lang === 'hi' ? 'hi-IN' : 'en-IN';
  try {
    await Speech.stop();
    if (request !== speechRequest) return;
    // Only a native app carrying our Expo Speech offline-voice filter may speak on Android.
    if (Platform.OS === 'android' && !TurboModuleRegistry.get('RNWhisper')) {
      onUnavailable?.();
      return;
    }
    const voices = await Speech.getAvailableVoicesAsync();
    if (request !== speechRequest) return;
    const voice = voices.find((item) => item.language.replace('_', '-').toLowerCase() === language.toLowerCase());
    if (!voice) {
      onUnavailable?.();
      return;
    }
    Speech.speak(text, {
      language,
      voice: voice.identifier,
      rate: 0.95,
      onError: () => { if (request === speechRequest) onUnavailable?.(); },
    });
  } catch {
    if (request === speechRequest) onUnavailable?.();
  }
}

export function voiceInstallMessage(uiLang: Lang, speechLang: Lang): string {
  return t(uiLang, 'voiceInstall', { language: t(uiLang, speechLang === 'hi' ? 'hindiVoice' : 'englishVoice') });
}

export function balanceSentence(lang: Lang, name: string, balance: number): string {
  return generateBalanceResponse(name, balance, lang);
}

export function confirmationSentence(
  lang: Lang,
  name: string,
  amount: number,
  type: EntryType,
  balance: number,
): string {
  return generateConfirmation(name, amount, type, balance, lang);
}
