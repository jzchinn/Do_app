import { useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { friendListColumns } from '@/components/friend-row';
import { activityCategories } from '@/data/activities';
import { demoUsers } from '@/data/demo-users';
import { useVisiblePlans } from '@/hooks/useVisiblePlans';
import { fakeBackend, type PlanView, type VersionDetails, type VersionView } from '@/lib/fake-backend';
import type { UserId } from '@/types/matching';
import { formatDate, formatSize, formatTime, MAX_GROUP_SIZE, MIN_GROUP_SIZE } from '@/types/plan';

// Dev-only tool: act as any test user to try posting, suggesting, accepting and matching.

const testPlace = { id: 'sim-place', name: 'Corner Bar', address: '1 Main St', latitude: 0, longitude: 0 };
// Numbers test plans across visits to this screen, so titles stay unique.
let planCount = 0;

// Shows the backend's refusals (like "Plan not found") instead of failing silently.
async function run(action: () => Promise<unknown>) {
  try {
    await action();
  } catch (error) {
    Alert.alert('Not allowed', error instanceof Error ? error.message : 'Something went wrong');
  }
}

const nameOf = (id: UserId) => demoUsers.find(user => user.id === id)?.name ?? id;
const describeVersion = ({ date, time, place }: VersionDetails) => `${formatDate(date)} · ${formatTime(time)} · ${place.name}`;
const laterByOneHour = ({ date, time, place }: VersionView): VersionDetails => ({ date, place, time: { hour: Math.min(time.hour + 1, 23), minute: time.minute } });

// The viewer's own lists, so it's clear why someone can or can't see a plan.
function describeLists(viewer: UserId) {
  const lists = demoUsers.find(user => user.id === viewer)?.lists ?? {};
  const others = demoUsers.filter(user => user.id !== viewer);
  const listed = others.filter(user => lists[user.id]).map(user => `${user.name} ${friendListColumns.find(column => column.key === lists[user.id])?.label}`);
  const notListed = others.filter(user => !lists[user.id]).map(user => user.name);
  return [listed.join(' · '), notListed.length ? `Not at all: ${notListed.join(', ')}` : ''].filter(Boolean).join('\n');
}

type ChipProps = { label: string; active?: boolean; onPress: () => void; accessibilityLabel?: string; disabled?: boolean };

function Chip({ label, active = false, onPress, accessibilityLabel, disabled = false }: ChipProps) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected: active, disabled }} disabled={disabled} activeOpacity={0.8} onPress={onPress} className={`sim-chip ${active ? 'sim-chip--active' : ''} ${disabled ? 'opacity-40' : ''}`}>
      <Text className={`sim-chip__label ${active ? 'sim-chip__label--active' : ''}`}>{label}</Text>
    </TouchableOpacity>
  );
}

type StepperProps = { label: string; value: number; onChange: (value: number) => void };

function Stepper({ label, value, onChange }: StepperProps) {
  return (
    <View className="flex-row items-center gap-2">
      <Text className="w-10 font-poppins-medium text-[13px] text-charcoal">{label}</Text>
      <Chip label="−" accessibilityLabel={`Lower ${label}`} disabled={value <= MIN_GROUP_SIZE} onPress={() => onChange(value - 1)} />
      <Text className="w-8 text-center font-poppins-semibold text-[15px] text-charcoal">{formatSize(value)}</Text>
      <Chip label="+" accessibilityLabel={`Raise ${label}`} disabled={value >= MAX_GROUP_SIZE} onPress={() => onChange(value + 1)} />
    </View>
  );
}

function PlanCard({ plan, viewer }: { plan: PlanView; viewer: UserId }) {
  const size = plan.minSize === plan.maxSize ? formatSize(plan.minSize) : `${plan.minSize}–${formatSize(plan.maxSize)}`;

  if (plan.match) {
    const names = plan.match.attendees.map(person => (person.id === viewer ? 'You' : person.name));
    return (
      <View className="sim-card sim-card--matched">
        <Text className="font-poppins-semibold text-[16px] text-charcoal">{plan.title}</Text>
        <Text className="font-poppins-semibold text-[13px] text-grass">Matched</Text>
        <Text className="font-poppins text-[13px] text-charcoal">{describeVersion(plan.match.details)}</Text>
        <Text className="font-poppins text-[13px] text-charcoal">With: {names.join(', ')}</Text>
      </View>
    );
  }

  return (
    <View className="sim-card">
      <View className="flex-row items-center justify-between">
        <Text className="flex-1 font-poppins-semibold text-[16px] text-charcoal">{plan.title}</Text>
        {plan.isMine && <Text className="font-poppins-semibold text-[12px] text-forest">Your plan</Text>}
      </View>
      <Text className="font-poppins text-[12px] text-charcoal/70">Group of {size}</Text>
      {plan.versions.map(version => (
        <View key={version.id} className="sim-version">
          <Text className="font-poppins-medium text-[12px] text-forest">{version.isOriginal ? 'Original' : version.suggestedByMe ? 'Your suggestion' : 'Suggested change'}</Text>
          <Text className="font-poppins text-[13px] text-charcoal">{describeVersion(version)}</Text>
          <View className="flex-row gap-2">
            <Chip
              label={version.acceptedByMe ? 'Accepted ✓' : 'Accept'}
              active={version.acceptedByMe}
              accessibilityLabel={version.acceptedByMe ? 'Withdraw acceptance' : 'Accept this option'}
              onPress={() => run(() => (version.acceptedByMe ? fakeBackend.withdrawAcceptance(viewer, plan.id, version.id) : fakeBackend.acceptVersion(viewer, plan.id, version.id)))}
            />
            <Chip label="Suggest +1 hr" disabled={version.time.hour >= 23} onPress={() => run(() => fakeBackend.suggestVersion(viewer, plan.id, laterByOneHour(version)))} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function SimulatorScreen() {
  const [viewer, setViewer] = useState<UserId>(demoUsers[0].id);
  const [minSize, setMinSize] = useState(3);
  const [maxSize, setMaxSize] = useState(4);
  const plans = useVisiblePlans(viewer);

  function changeMin(value: number) {
    setMinSize(value);
    if (value > maxSize) setMaxSize(value);
  }

  function changeMax(value: number) {
    setMaxSize(value);
    if (value < minSize) setMinSize(value);
  }

  function postTestPlan() {
    planCount += 1;
    const category = activityCategories[(planCount - 1) % activityCategories.length];
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    run(() => fakeBackend.postPlan(viewer, { category, title: `${category} #${planCount}`, date: tomorrow, time: { hour: 19, minute: 0 }, place: testPlace, minSize, maxSize }));
  }

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 20, gap: 20 }} contentInsetAdjustmentBehavior="automatic">
      <Text className="font-poppins text-[12px] leading-[18px] text-charcoal/70">Dev only. Act as any test user. Plans live in memory and clear when the app reloads.</Text>

      <View className="gap-2">
        <Text className="font-poppins-semibold text-[14px] text-charcoal">Viewing as</Text>
        <View className="flex-row flex-wrap gap-2">
          {demoUsers.map(user => (
            <Chip key={user.id} label={user.name} active={user.id === viewer} onPress={() => setViewer(user.id)} />
          ))}
        </View>
        <Text selectable className="font-poppins text-[12px] leading-[18px] text-forest">{describeLists(viewer)}</Text>
      </View>

      <View className="sim-card">
        <Text className="font-poppins-semibold text-[14px] text-charcoal">New test plan as {nameOf(viewer)}</Text>
        <Stepper label="Min" value={minSize} onChange={changeMin} />
        <Stepper label="Max" value={maxSize} onChange={changeMax} />
        <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={postTestPlan} className="auth-submit">
          <Text className="auth-submit__label">Post test plan</Text>
        </TouchableOpacity>
      </View>

      <View className="gap-3">
        <Text className="font-poppins-semibold text-[14px] text-charcoal">What {nameOf(viewer)} can see</Text>
        {plans?.length === 0 && <Text className="font-poppins text-[13px] text-charcoal/70">Nothing yet. Post a plan, or switch people.</Text>}
        {plans?.map(plan => <PlanCard key={plan.id} plan={plan} viewer={viewer} />)}
      </View>

      <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={() => run(fakeBackend.reset)} className="friends-edit self-start">
        <Text className="font-poppins-semibold text-[14px] text-forest">Clear all plans</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
