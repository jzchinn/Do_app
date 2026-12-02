import type { UserId } from '@/types/matching';

// Who the app is acting as. The dev fake backend only knows its six test users, so everyone is
// "Alex" for now. The planned "View as" switcher (docs/dev-mode.md) will change this in one place.
export function useCurrentUser(): { id: UserId } {
  return { id: 'alex' };
}
