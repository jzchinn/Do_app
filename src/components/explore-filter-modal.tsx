import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import type { SizeFilter } from '@/lib/explore';

const sizeOptions: { value: SizeFilter; label: string }[] = [
  { value: 'small', label: 'Small group' },
  { value: 'large', label: 'Large group' },
];

type Props = {
  visible: boolean;
  categories: readonly string[];
  selectedCategories: readonly string[];
  size: SizeFilter | null;
  onApply: (categories: readonly string[], size: SizeFilter | null) => void;
  onClose: () => void;
};

// Pick the kinds of plans to show. Changes only count once "Show plans" is tapped.
export function ExploreFilterModal({ visible, categories, selectedCategories, size, onApply, onClose }: Props) {
  const [draftCategories, setDraftCategories] = useState(selectedCategories);
  const [draftSize, setDraftSize] = useState(size);

  const toggleCategory = (category: string) =>
    setDraftCategories(current => (current.includes(category) ? current.filter(item => item !== category) : [...current, category]));
  const clear = () => {
    setDraftCategories([]);
    setDraftSize(null);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close filters" onPress={onClose} className="flex-1 items-center justify-center bg-charcoal/40 px-5">
        {/* Inner Pressable swallows taps so only the dimmed backdrop closes the pop-up. */}
        <Pressable className="max-h-[80%] w-full rounded-3xl bg-background p-5">
          <View className="mb-3 flex-row items-center justify-between">
            <Text accessibilityRole="header" className="font-poppins-semibold text-[17px] text-charcoal">Filter plans</Text>
            <TouchableOpacity accessibilityRole="button" onPress={clear} className="min-h-11 justify-center">
              <Text className="font-poppins-semibold text-[14px] text-forest">Clear</Text>
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text className="mb-2 font-poppins-medium text-[12px] text-forest">Group size</Text>
            <View className="mb-4 flex-row flex-wrap gap-2">
              {sizeOptions.map(option => (
                <FilterChip key={option.value} label={option.label} selected={draftSize === option.value} onPress={() => setDraftSize(draftSize === option.value ? null : option.value)} />
              ))}
            </View>
            <Text className="mb-2 font-poppins-medium text-[12px] text-forest">Type of plan</Text>
            <View className="flex-row flex-wrap gap-2">
              {categories.map(category => (
                <FilterChip key={category} label={category} selected={draftCategories.includes(category)} onPress={() => toggleCategory(category)} />
              ))}
            </View>
          </ScrollView>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={() => { onApply(draftCategories, draftSize); onClose(); }} className="mt-4 h-12 items-center justify-center rounded-full bg-forest">
            <Text className="font-poppins-bold text-[15px] text-lime">Show plans</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected }} activeOpacity={0.8} onPress={onPress} className={`min-h-10 items-center justify-center rounded-full px-4 ${selected ? 'bg-forest' : 'bg-surface'}`}>
      <Text className={`font-poppins-semibold text-[14px] ${selected ? 'text-lime' : 'text-forest'}`}>{label}</Text>
    </TouchableOpacity>
  );
}
