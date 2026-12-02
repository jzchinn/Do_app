import { SymbolView } from 'expo-symbols';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { images } from '@/constants/images';
import { colors } from '@/theme/colors';

export function MakePlanButton({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel="Make a plan" activeOpacity={0.85} style={styles.planButton} className="h-14 flex-row items-center gap-2 rounded-full bg-forest pl-2 pr-3.5">
      <View className="h-9 w-9 items-center justify-center rounded-full bg-lime">
        <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={20} weight="heavy" tintColor={colors.forest} />
      </View>
      <Text numberOfLines={1} className="font-poppins-bold text-[14px] text-lime">Make a plan</Text>
      <Image source={images.doCheers} tintColor={colors.lime} className="h-6 w-6" resizeMode="contain" accessible={false} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // A soft green glow around the button plus a faint inner highlight, so the main action invites a press.
  planButton: { boxShadow: '0 0 18px 3px rgba(78, 159, 61, 0.55), inset 0 0 10px rgba(216, 233, 168, 0.22)' },
});
