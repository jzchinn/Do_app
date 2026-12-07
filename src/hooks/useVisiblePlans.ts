import { useEffect, useState } from 'react';

import { fakeBackend, type PlanView } from '@/lib/fake-backend';
import type { UserId } from '@/types/matching';

// The plans this person can see, kept up to date as anyone acts. Null while loading.
// Reads from the dev-only fake backend for now; later this will read from Supabase.
export function useVisiblePlans(viewer: UserId) {
  // Tagged with the viewer so, right after switching people, the previous person's plans are never shown.
  const [result, setResult] = useState<{ viewer: UserId; plans: PlanView[] } | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      fakeBackend
        .getVisiblePlans(viewer)
        .then(plans => active && setResult({ viewer, plans }))
        .catch(error => console.warn('Could not load plans', error));
    load();
    const unsubscribe = fakeBackend.subscribe(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [viewer]);

  return result?.viewer === viewer ? result.plans : null;
}
