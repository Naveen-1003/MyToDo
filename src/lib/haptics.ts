import * as Haptics from 'expo-haptics';

let enabled = true;
export const setHapticsEnabled = (v: boolean) => { enabled = v; };

const safe = (fn: () => Promise<void>) => { if (enabled) fn().catch(() => undefined); };

export const tap = () => safe(() => Haptics.selectionAsync());
export const bump = () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
export const success = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const warn = () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
