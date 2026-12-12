import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { endSession, getSessionAccount, getUiLanguage, resetEverything, setLanguage, setUiLanguage } from './src/db/database';
import { AppContext, type Route } from './src/navigation';
import { CustomerScreen } from './src/screens/CustomerScreen';
import { EntryFormScreen } from './src/screens/EntryFormScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { RecordScreen } from './src/screens/RecordScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SignInScreen } from './src/screens/SignInScreen';
import { SignupScreen } from './src/screens/SignupScreen';
import { markIntroPlayed, WelcomeScreen } from './src/screens/WelcomeScreen';
import type { Lang, Profile } from './src/types';
import { showError } from './src/ui/components';
import { ledger } from './src/ui/theme';

type State =
  | { phase: 'loading' }
  | { phase: 'guest'; screen: 'welcome' | 'signin' | 'signup' }
  | { phase: 'ready'; profile: Profile };

const WELCOME: State = { phase: 'guest', screen: 'welcome' };

const HOME: Route[] = [{ name: 'home' }];

function renderRoute(route: Route) {
  switch (route.name) {
    case 'home':
      return <HomeScreen />;
    case 'record':
      return <RecordScreen />;
    case 'customer':
      return <CustomerScreen id={route.id} />;
    case 'entry':
      return <EntryFormScreen customerId={route.customerId} entryId={route.entryId} />;
    case 'settings':
      return <SettingsScreen />;
  }
}

export default function App() {
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [stack, setStack] = useState<Route[]>(HOME);

  /** Language of the screens shown before sign-in. */
  const [guestLang, setGuestLang] = useState<Lang>('en');

  useEffect(() => {
    const start = async () => {
      setGuestLang(await getUiLanguage());
      const profile = await getSessionAccount();
      if (!profile) return setState(WELCOME);
      markIntroPlayed(); // a signed-in start has no intro, and neither does signing out later
      setState({ phase: 'ready', profile });
    };
    start().catch((error) => showError('en', error));
  }, []);

  const push = useCallback((route: Route) => setStack((s) => [...s, route]), []);
  const pop = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  const canGoBack =
    (state.phase === 'ready' && stack.length > 1) || (state.phase === 'guest' && state.screen !== 'welcome');
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false; // let Android close the app
      if (state.phase === 'guest') setState(WELCOME);
      else pop();
      return true;
    });
    return () => subscription.remove();
  }, [canGoBack, pop, state.phase]);

  const enter = (profile: Profile) => {
    setStack(HOME);
    setState({ phase: 'ready', profile });
  };

  const resetApp = async () => {
    await resetEverything();
    setStack(HOME);
    setState(WELCOME);
  };

  const signOut = async () => {
    await endSession();
    if (state.phase === 'ready') setGuestLang(state.profile.language);
    setStack(HOME);
    setState(WELCOME);
  };

  const changeGuestLanguage = (language: Lang) => {
    setGuestLang(language);
    setUiLanguage(language).catch((error) => showError(language, error));
  };

  const show = (screen: 'welcome' | 'signin' | 'signup') => setState({ phase: 'guest', screen });

  const changeLanguage = async (language: Lang) => {
    await setLanguage(language);
    setState((s) => (s.phase === 'ready' ? { ...s, profile: { ...s.profile, language } } : s));
  };

  const route = stack[stack.length - 1];

  return (
    <View style={styles.app}>
      <StatusBar style="dark" />
      {state.phase === 'loading' && <ActivityIndicator style={styles.app} size="large" color={ledger.ink} />}
      {state.phase === 'guest' && state.screen === 'welcome' && (
        <WelcomeScreen
          lang={guestLang}
          onLanguage={changeGuestLanguage}
          onSignIn={() => show('signin')}
          onSignUp={() => show('signup')}
        />
      )}
      {state.phase === 'guest' && state.screen === 'signin' && (
        <SignInScreen
          lang={guestLang}
          onBack={() => show('welcome')}
          onCreate={() => show('signup')}
          onDone={enter}
          onErase={resetApp}
        />
      )}
      {state.phase === 'guest' && state.screen === 'signup' && (
        <SignupScreen
          lang={guestLang}
          onLanguage={changeGuestLanguage}
          onBack={() => show('welcome')}
          onSignIn={() => show('signin')}
          onDone={enter}
        />
      )}
      {state.phase === 'ready' && (
        <AppContext.Provider
          value={{
            lang: state.profile.language,
            profile: state.profile,
            push,
            pop,
            changeLanguage,
            signOut,
            resetApp,
          }}
        >
          <View key={`${stack.length}-${route.name}`} style={styles.app}>
            {renderRoute(route)}
          </View>
        </AppContext.Provider>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: ledger.surface },
});
