import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT } from '@/components/TabBar';

/** Bottom padding that keeps content clear of the floating tab bar. */
export function useBottomPad(extra = 24): number {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + Math.max(insets.bottom, 10) + extra;
}
