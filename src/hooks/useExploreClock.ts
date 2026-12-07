import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { PlanView } from '@/lib/fake-backend';
import { nextRefreshAt } from '@/lib/explore';

// The current time for Explore. It only moves when the results could change (a plan starts or the day
// rolls over) or when you come back to the screen or the app.
export function useExploreClock(plans: readonly PlanView[] | null) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const delay = nextRefreshAt(plans ?? [], now).getTime() - Date.now();
    const timer = setTimeout(() => setNow(new Date()), Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [plans, now]);

  // Returning from another screen, such as Make a plan.
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  // Returning to the app: timers don't run reliably while it is in the background.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setNow(new Date());
    });
    return () => subscription.remove();
  }, []);

  return now;
}
