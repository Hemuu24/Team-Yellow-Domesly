import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold';
import { InterTight_800ExtraBold } from '@expo-google-fonts/inter-tight/800ExtraBold';
import { useFonts } from 'expo-font';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { t } from '../lib/i18n';
import type { Lang } from '../types';
import { ledger } from '../ui/theme';

/** The light video's own background, so its edges cannot be seen. */
const VIDEO_BACKGROUND = '#F7F5EF';
const BUTTONS_AFTER_MS = 2600;
const TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 54;

/** The intro plays once per cold start. */
let introPlayed = false;
export function markIntroPlayed() {
  introPlayed = true;
}

export function WelcomeScreen(props: {
  lang: Lang;
  onLanguage: (lang: Lang) => void;
  onSignIn: () => void;
  onSignUp: () => void;
}) {
  const { lang } = props;
  const [fontsReady] = useFonts({ InterTight_600SemiBold, InterTight_800ExtraBold });
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const appear = useRef(new Animated.Value(0)).current;
  const revealed = useRef(false);

  const player = useVideoPlayer(require('../../assets/video/intro-light.mp4'), (p) => {
    p.loop = false;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers'; // a silent logo must not stop the shopkeeper's music
  });

  const reveal = useCallback(
    (animate = true) => {
      if (revealed.current) return;
      revealed.current = true;
      setShown(true);
      Animated.timing(appear, { toValue: 1, duration: animate ? 400 : 0, useNativeDriver: true }).start();
    },
    [appear],
  );

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let showLastFrame = false;

    const seekToEnd = () => {
      player.pause();
      player.currentTime = Math.max(0, player.duration - 0.05);
    };
    const onStatus = (status: string) => {
      if (status === 'error') {
        setFailed(true);
        reveal(false);
      } else if (status === 'readyToPlay' && showLastFrame) {
        showLastFrame = false;
        seekToEnd();
      }
    };
    const subscription = player.addListener('statusChange', ({ status }) => onStatus(status));

    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduceMotion) => {
        if (cancelled) return;
        if (reduceMotion || introPlayed) {
          showLastFrame = true;
          reveal(false);
        } else {
          player.play();
          timer = setTimeout(reveal, BUTTONS_AFTER_MS);
        }
        introPlayed = true;
        onStatus(player.status); // it may have loaded before the listener was attached
      });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [player, reveal]);

  const bold = fontsReady ? styles.fontBold : styles.systemBold;
  const semi = fontsReady ? styles.fontSemi : styles.systemSemi;

  return (
    <View style={styles.screen}>
      <Pressable style={styles.top} onPress={() => reveal()} accessibilityLabel={t(lang, 'skipIntro')}>
        {failed ? (
          <Text style={[styles.wordmark, bold]}>{'VOICE\nKHATA'}</Text>
        ) : (
          <View style={styles.videoWrap} pointerEvents="none">
            <VideoView
              player={player}
              style={styles.video}
              contentFit="contain"
              nativeControls={false}
              fullscreenOptions={{ enable: false }}
              allowsPictureInPicture={false}
              // A texture view shows the screen behind it until the first frame, not a black box.
              surfaceType="textureView"
            />
          </View>
        )}
      </Pressable>

      <Animated.View
        pointerEvents={shown ? 'auto' : 'none'}
        accessibilityElementsHidden={!shown}
        importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
        style={[
          styles.bottom,
          { opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
        ]}
      >
        <Pressable
          onPress={props.onSignIn}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, styles.solid, pressed && styles.pressed]}
        >
          <Text style={[styles.buttonText, semi, styles.onSolid]}>{t(lang, 'signIn')}</Text>
        </Pressable>
        <Pressable
          onPress={props.onSignUp}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, styles.outline, pressed && styles.pressed]}
        >
          <Text style={[styles.buttonText, semi]}>{t(lang, 'signUp')}</Text>
        </Pressable>
        <Text style={styles.note}>{t(lang, 'offlineNote')}</Text>
      </Animated.View>

      <View style={styles.toggle}>
        {(['en', 'hi'] as const).map((option, index) => (
          <Pressable
            key={option}
            onPress={() => props.onLanguage(option)}
            hitSlop={8}
            accessibilityRole="radio"
            accessibilityState={{ checked: option === lang }}
            style={styles.toggleItem}
          >
            <Text style={[styles.toggleText, option === lang && styles.toggleOn]}>
              {index > 0 ? ' ' : ''}
              {option === 'en' ? 'EN' : 'हिं'}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: VIDEO_BACKGROUND },
  top: { flex: 6, justifyContent: 'center' },
  videoWrap: { flex: 1, backgroundColor: VIDEO_BACKGROUND },
  video: { flex: 1 },
  wordmark: { fontSize: 56, lineHeight: 58, color: ledger.ink, textAlign: 'center' },
  bottom: { flex: 4, justifyContent: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 32 },
  button: { height: 56, borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: ledger.ink },
  outline: { borderWidth: 1.5, borderColor: ledger.ink },
  buttonText: { fontSize: 14, color: ledger.ink, textTransform: 'uppercase' },
  onSolid: { color: ledger.surface },
  note: { fontSize: 13, color: ledger.muted, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  fontBold: { fontFamily: 'InterTight_800ExtraBold' },
  fontSemi: { fontFamily: 'InterTight_600SemiBold' },
  systemBold: { fontWeight: '800' },
  systemSemi: { fontWeight: '600' },
  toggle: { position: 'absolute', top: TOP_INSET + 8, right: 20, flexDirection: 'row', gap: 4 },
  toggleItem: { minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontSize: 14, color: ledger.muted },
  toggleOn: { color: ledger.ink, fontWeight: '800', textDecorationLine: 'underline' },
});
