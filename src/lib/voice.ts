import { AudioModule, requestRecordingPermissionsAsync } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { getInfoAsync } from 'expo-file-system/legacy';
import { AppState, Platform, TurboModuleRegistry } from 'react-native';
import type { WhisperContext } from 'whisper.rn/index';
import type { Lang } from '../types';
import { stopSpeaking } from './speech';

const MODEL_NAME = 'ggml-base.bin';
const MODEL_SIZE = 147951465;
const MODEL_MD5 = '335f34f382e396519b6359d32c786317';
const SAMPLE_RATE = 16000;
const MAX_RECORDING_MS = 20_000;

export const VOICE_AVAILABLE =
  Platform.OS === 'android' && TurboModuleRegistry.get('RNWhisper') !== null;

export type VoicePhase = 'loading' | 'recording' | 'processing';
export type VoiceFailure = 'modelMissing' | 'modelInvalid' | 'modelLoad' | 'micDenied' | 'noSpeech' | 'voiceError';
export class VoiceError extends Error {
  constructor(readonly reason: VoiceFailure) {
    super(reason);
  }
}

type CaptureOptions = {
  onPhase?: (phase: VoicePhase) => void;
  customerNames?: string[];
};
type Capture = {
  cancelled: boolean;
  finish?: () => void;
  abort?: () => Promise<void>;
};

let context: WhisperContext | undefined;
let active: Capture | undefined;
let importing = false;
let releasing: Promise<void> | undefined;

if (VOICE_AVAILABLE) {
  AppState.addEventListener('change', (state) => {
    if (state === 'background' && !active) void releaseVoice().catch(() => {});
  });
}

const localModel = () => new File(Paths.document, MODEL_NAME);

export function hasVoiceModel(): boolean {
  return localModel().size === MODEL_SIZE;
}

export async function importVoiceModel(): Promise<boolean> {
  if (active || importing || context) return false;
  importing = true;
  let picked: File | undefined;
  try {
    const selection = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (selection.canceled) return false;
    const asset = selection.assets[0];
    if (!asset.uri.startsWith('file://')) throw new VoiceError('modelInvalid');
    picked = new File(asset.uri);
    if (asset.name !== MODEL_NAME || picked.size !== MODEL_SIZE) throw new VoiceError('modelInvalid');
    const info = await getInfoAsync(picked.uri, { md5: true });
    if (!info.exists || info.md5?.toLowerCase() !== MODEL_MD5) throw new VoiceError('modelInvalid');
    await picked.move(localModel(), { overwrite: true });
    picked = undefined;
    return true;
  } finally {
    importing = false;
    if (picked?.exists) picked.delete();
  }
}

export function stopListening(): void {
  active?.finish?.();
}

export function cancelListening(): void {
  if (!active) return;
  active.cancelled = true;
  active.finish?.();
  void active.abort?.().catch(() => {});
}

async function releaseVoice(): Promise<void> {
  if (active) return;
  const previous = context;
  context = undefined;
  if (!previous) return;
  releasing = previous.release().finally(() => { releasing = undefined; });
  await releasing;
}

async function record(capture: Capture, onPhase?: CaptureOptions['onPhase']): Promise<ArrayBuffer> {
  // AudioStream is a native property on the default Expo Audio module object.
  // eslint-disable-next-line import/namespace
  const stream = new AudioModule.AudioStream({ sampleRate: SAMPLE_RATE, channels: 1, encoding: 'int16' });
  const pcm = new Uint8Array(SAMPLE_RATE * 2 * MAX_RECORDING_MS / 1000);
  let byteCount = 0;
  const subscription = stream.addListener('audioStreamBuffer', ({ data }) => {
    const bytes = new Uint8Array(data);
    const count = Math.min(bytes.length, pcm.length - byteCount);
    pcm.set(bytes.subarray(0, count), byteCount);
    byteCount += count;
    if (byteCount === pcm.length) capture.finish?.();
  });
  const status = stream.addListener('audioStreamStatus', ({ isStreaming }) => {
    if (!isStreaming) capture.finish?.();
  });

  try {
    await stream.start();
    if (stream.sampleRate !== SAMPLE_RATE || stream.channels !== 1) throw new VoiceError('voiceError');
    if (!capture.cancelled) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => capture.finish?.(), MAX_RECORDING_MS);
        capture.finish = () => {
          clearTimeout(timer);
          resolve();
        };
        onPhase?.('recording');
      });
    }
  } finally {
    capture.finish = undefined;
    subscription.remove();
    status.remove();
    try {
      stream.stop();
    } finally {
      stream.release();
    }
  }
  return pcm.buffer.slice(0, byteCount);
}

function hasSignal(pcm: ArrayBuffer): boolean {
  const samples = new Int16Array(pcm);
  if (samples.length < SAMPLE_RATE / 4) return false;
  return samples.some((sample) => Math.abs(sample) >= 96);
}

export async function listenOnce(lang: Lang, options: CaptureOptions = {}): Promise<string> {
  if (!VOICE_AVAILABLE || active || importing) throw new VoiceError('voiceError');
  const capture: Capture = { cancelled: false };
  active = capture;
  let appState: ReturnType<typeof AppState.addEventListener> | undefined;
  try {
    options.onPhase?.('loading');
    if (!hasVoiceModel()) throw new VoiceError('modelMissing');
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) throw new VoiceError('micDenied');
    if (capture.cancelled || AppState.currentState === 'background') return '';
    appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') cancelListening();
    });
    await releasing;
    if (capture.cancelled) return '';
    if (!context) {
      const started = performance.now();
      try {
        // Defer loading the native module until we are in a build that actually has it.
        const { initWhisper } = await import('whisper.rn/index');
        context = await initWhisper({ filePath: localModel().uri, useGpu: false });
        console.info(`[Voice Khata] Model loaded in ${Math.round(performance.now() - started)} ms`);
      } catch {
        throw new VoiceError('modelLoad');
      }
    }
    await stopSpeaking();
    if (capture.cancelled) return '';
    const pcm = await record(capture, options.onPhase);
    if (capture.cancelled) return '';
    if (!hasSignal(pcm)) throw new VoiceError('noSpeech');

    options.onPhase?.('processing');
    const inferenceStart = performance.now();
    const vocabulary = lang === 'hi' ? 'उधार, जमा, बाकी, रुपये' : 'credit, payment, balance, rupees';
    const names = (options.customerNames ?? []).slice(0, 12).map((name) => name.slice(0, 24));
    const job = context.transcribeData(pcm, { language: lang, translate: false, prompt: [vocabulary, ...names].join(', ') });
    capture.abort = job.stop;
    const result = await job.promise;
    console.info(`[Voice Khata] ${lang} inference took ${Math.round(performance.now() - inferenceStart)} ms`);
    if (capture.cancelled || result.isAborted) return '';
    const transcript = result.result.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/[\p{L}\p{N}]/u.test(transcript)) throw new VoiceError('noSpeech');
    return transcript;
  } catch (error) {
    if (capture.cancelled) return '';
    throw error instanceof VoiceError ? error : new VoiceError('voiceError');
  } finally {
    appState?.remove();
    active = undefined;
    if (AppState.currentState === 'background') void releaseVoice().catch(() => {});
  }
}
