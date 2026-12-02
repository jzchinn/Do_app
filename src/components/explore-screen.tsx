import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomNav } from '@/components/bottom-nav';
import { EventCard } from '@/components/event-card';
import { MakePlanButton } from '@/components/make-plan-button';
import { ExploreFilterModal } from '@/components/explore-filter-modal';
import { images } from '@/constants/images';
import { exploreGroups } from '@/data/activities';
import type { DemoEvent } from '@/data/demo-events';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useVisiblePlans } from '@/hooks/useVisiblePlans';
import { exploreResults, type SizeFilter, type WhenFilter } from '@/lib/explore';
import { useSavedEvents } from '@/store/saved-events';
import { colors } from '@/theme/colors';
import { formatDate, formatSize, formatTime } from '@/types/plan';

const whenFilters: WhenFilter[] = ['Upcoming', 'Today', 'Tomorrow', 'Weekend'];

function describeSize(minSize: number, maxSize: number) {
  return minSize === maxSize ? `${formatSize(maxSize)} people` : `${formatSize(minSize)}–${formatSize(maxSize)} people`;
}

export function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id: viewer } = useCurrentUser();
  const plans = useVisiblePlans(viewer);
  const { savedIds, toggleSave } = useSavedEvents();
  const [when, setWhen] = useState<WhenFilter>('Upcoming');
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState<readonly string[]>([]);
  const [size, setSize] = useState<SizeFilter | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const results = useMemo(
    () => exploreResults(plans ?? [], { when, query, categories, size }, new Date()),
    [plans, when, query, categories, size],
  );
  const activeFilterCount = categories.length + (size ? 1 : 0);

  const toEvent = ({ plan, version }: (typeof results)[number]): DemoEvent => ({
    id: plan.id,
    title: plan.title,
    day: formatDate(version.date),
    time: formatTime(version.time),
    location: version.place.name,
    groupSize: describeSize(plan.minSize, plan.maxSize),
    image: images.loginBgTexture,
    initiallySaved: false,
    status: 'unresolved',
  });

  return (
    <View className="flex-1 bg-background">
      <StatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <View className="mb-5 flex-row items-center justify-between">
          <Text accessibilityRole="header" className="font-poppins-bold text-[32px] leading-[42px] text-charcoal">Explore</Text>
          <MakePlanButton onPress={() => router.push('/drafts')} />
        </View>
        <View className="mb-4 flex-row items-center gap-2">
          <View className="h-12 flex-1 flex-row items-center gap-2 rounded-full bg-surface px-4">
            <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={17} tintColor={colors.forest} />
            <TextInput accessibilityLabel="Search plans" value={query} onChangeText={setQuery} placeholder="Search plans" placeholderTextColor={colors.forest} returnKeyType="search" autoCorrect={false} maxLength={60} style={styles.searchInput} />
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={activeFilterCount > 0 ? `Filter plans, ${activeFilterCount} selected` : 'Filter plans'} activeOpacity={0.8} onPress={() => setFilterOpen(true)} className={`h-12 w-12 items-center justify-center rounded-full ${activeFilterCount > 0 ? 'bg-forest' : 'bg-surface'}`}>
            <SymbolView name={{ ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' }} size={20} weight="semibold" tintColor={activeFilterCount > 0 ? colors.lime : colors.forest} />
          </TouchableOpacity>
          {/* Map view comes later, so the button is shown but not tappable yet. */}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Map view, coming soon" accessibilityState={{ disabled: true }} disabled className="h-12 w-12 items-center justify-center rounded-full bg-surface opacity-60">
            <SymbolView name={{ ios: 'map', android: 'map', web: 'map' }} size={20} tintColor={colors.forest} />
          </TouchableOpacity>
        </View>
        <View className="mb-5 flex-row gap-2" accessibilityRole="tablist">
          {whenFilters.map(item => (
            <TouchableOpacity key={item} accessibilityRole="tab" accessibilityState={{ selected: when === item }} activeOpacity={0.8} onPress={() => setWhen(item)} className={`min-h-11 flex-1 items-center justify-center rounded-full ${when === item ? 'bg-forest' : 'bg-surface'}`}>
              <Text numberOfLines={1} adjustsFontSizeToFit className={`font-poppins-semibold text-[13px] ${when === item ? 'text-lime' : 'text-charcoal'}`}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View key={when}>
          {results.map((result, index) => {
            const event = toEvent(result);
            return (
              <View key={event.id}>
                {(index === 0 || toEvent(results[index - 1]).day !== event.day) && <Text className="mb-3 mt-1 font-poppins-semibold text-[14px] text-forest">{event.day}</Text>}
                <EventCard event={event} suggestChange saved={savedIds.has(event.id)} onToggleSave={() => toggleSave(event.id)} />
              </View>
            );
          })}
          {plans !== null && results.length === 0 && (
            <View className="rounded-3xl bg-surface p-6">
              <Text className="font-poppins-semibold text-[17px] text-forest">Nothing here yet</Text>
              <Text className="mt-2 font-poppins text-[14px] text-charcoal">{query !== '' || activeFilterCount > 0 ? 'No plans match your search or filters. Try clearing them.' : 'No plans for this time right now. Check another day, or make a plan of your own.'}</Text>
            </View>
          )}
        </View>
      </ScrollView>
      {/* Remounted on open so it always starts from the filters currently applied. */}
      {filterOpen && (
        <ExploreFilterModal visible categories={exploreGroups} selectedCategories={categories} size={size} onApply={(nextCategories, nextSize) => { setCategories(nextCategories); setSize(nextSize); }} onClose={() => setFilterOpen(false)} />
      )}
      <BottomNav active="explore" onPressActive={() => { setWhen('Upcoming'); setQuery(''); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20 },
  searchInput: { flex: 1, fontFamily: 'Poppins-Regular', fontSize: 15, color: colors.charcoal, paddingVertical: 0 },
});
