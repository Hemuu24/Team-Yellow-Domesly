const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/**', 'android/**', 'ios/**'] },
  // Keep the existing screen and shared component patterns while surfacing their lint findings.
  {
    files: ['src/screens/{CustomerScreen,HomeScreen}.tsx'],
    rules: { 'react-hooks/set-state-in-effect': 'warn' },
  },
  { files: ['src/screens/SignInScreen.tsx'], rules: { 'react-hooks/purity': 'warn' } },
  {
    files: ['src/screens/WelcomeScreen.tsx', 'src/ui/components.tsx'],
    rules: { 'react-hooks/refs': 'warn' },
  },
]);
