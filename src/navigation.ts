import { createContext, useContext } from 'react';
import type { Lang, Profile } from './types';

export type Route =
  | { name: 'home' }
  | { name: 'record' }
  | { name: 'customer'; id: number }
  | { name: 'entry'; customerId?: number; entryId?: number }
  | { name: 'settings' };

export interface AppContextValue {
  lang: Lang;
  profile: Profile;
  push: (route: Route) => void;
  pop: () => void;
  changeLanguage: (lang: Lang) => Promise<void>;
  signOut: () => Promise<void>;
  resetApp: () => Promise<void>;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext is missing');
  return value;
}
