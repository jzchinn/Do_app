import { Redirect } from 'expo-router';

import { SimulatorScreen } from '@/components/simulator-screen';

// Dev-only: release builds never reach the simulator.
export default function Simulator() {
  if (!__DEV__) return <Redirect href="/home" />;
  return <SimulatorScreen />;
}
