import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';

import { ExploreScreen } from '@/components/explore-screen';

export default function Explore() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/login" />;

  return <ExploreScreen />;
}
