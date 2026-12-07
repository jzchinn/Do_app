import type { PeopleLists, UserId } from '@/types/matching';

export type DemoUser = { id: UserId; name: string; lists: PeopleLists };

// Synthetic fixtures for the dev-only multi-user simulator. Real users and lists will live in Supabase.
// Interesting cases built in:
// - Alex left Farah off every list, so Farah never sees Alex's plans (even though Farah likes Alex).
// - Ben is only comfortable with Chloe in groups of 3+.
// - Alex is only comfortable with Eli in groups of 4+.
// - Alex has Dana on 3+, so Alex and Dana alone can't match.
export const demoUsers: readonly DemoUser[] = [
  { id: 'alex', name: 'Alex', lists: { ben: 'oneOnOne', chloe: 'oneOnOne', dana: 'threePlus', eli: 'fourPlus' } },
  { id: 'ben', name: 'Ben', lists: { alex: 'oneOnOne', chloe: 'threePlus', dana: 'oneOnOne', eli: 'threePlus', farah: 'oneOnOne' } },
  { id: 'chloe', name: 'Chloe', lists: { alex: 'oneOnOne', ben: 'oneOnOne', dana: 'threePlus', eli: 'oneOnOne', farah: 'threePlus' } },
  { id: 'dana', name: 'Dana', lists: { alex: 'oneOnOne', ben: 'oneOnOne', chloe: 'oneOnOne', eli: 'threePlus', farah: 'oneOnOne' } },
  { id: 'eli', name: 'Eli', lists: { alex: 'threePlus', ben: 'oneOnOne', chloe: 'oneOnOne', dana: 'oneOnOne', farah: 'oneOnOne' } },
  { id: 'farah', name: 'Farah', lists: { alex: 'oneOnOne', ben: 'oneOnOne', chloe: 'oneOnOne', dana: 'oneOnOne', eli: 'oneOnOne' } },
];
